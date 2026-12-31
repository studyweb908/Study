import crypto from "crypto";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { supabaseDb, type DbUser } from "@/lib/supabase-server";
import { notifyUserContentCreated, recordUserPresence } from "@/lib/push-server";
import { computeNextFlashcardReview, computeWorkspaceProgress } from "@/lib/workspace-progress";
import { buildStudyQueue, type UnifiedStudyQueue } from "@/lib/spaced-repetition";
import { computeWeakTopics } from "@/lib/weak-topics";
import { searchAcrossWorkspaces } from "@/lib/global-search";
import { sanitizeHighlights } from "@/lib/material-highlights";
import { buildMistakeExplanationSummary } from "@/lib/quiz-retest";
import { normalizeAiMindMapNodes } from "@/lib/mind-map-layout";
import {
  checkQuotaAllowance,
  consumeQuotaCounter,
  getUsageDateKey,
  resolveEffectivePlanState,
  type PlanUsageSummary,
  type QuotaKind,
} from "@/lib/plan-usage";
import { buildLectureNoteMarkdown } from "@/lib/study-desk";
import {
  analyzeMediaMaterialWithAi,
  analyzeYouTubeVideoWithAi,
  callStudyAiJson,
  extractWebUrlWithGemini,
  generateMaterialTitleFromText,
  generateWebSourceGuideWithAi,
  getLastStudyAiError,
  isStudyAiConfigured,
  normalizeAiQuizQuestions,
  transcribeAudioWithAi,
  type StudyAiJsonOptions,
} from "@/lib/server-ai";
import {
  buildVideoKeyframeTimestamps,
  buildYouTubeInnertubePayloads,
  detectUploadedMediaKind,
  extractYouTubeChaptersFromDescription,
  inferAudioMimeType,
  inferVideoMimeType,
  isPdfTextReadable,
  looksLikeAiRefusal,
  parseYouTubeInnertubePlayerJson,
  parseYouTubePlayerPayload,
  parseYouTubeTimestampedTranscript,
  parseYouTubeTranscriptPayload,
  parseYouTubeUrl,
  sanitizeGeneratedMaterialTitle,
  type UploadedMediaKind,
  type YouTubePlayerMetadata,
} from "@/lib/material-analysis";
import {
  extractReadableArticleFromHtml,
  formatNotebookWebSource,
  formatNotebookYouTubeSource,
} from "@/lib/notebook-source";
import {
  classifyRemoteMedia,
  inferImageMimeType,
  validateSafePublicUrl,
} from "@/lib/url-safety";
import { gradeQuizAnswer } from "@/lib/study-validation";
import {
  buildWorkspaceReadmeMarkdown,
  buildWorkspaceStudyGuideMarkdown,
  sanitizeExportFilename,
} from "@/lib/workspace-export";
import {
  SUMMARY_FORMATS,
  type QuizQuestionType,
  type SummaryFormat,
  type WorkspaceAnalysisRecord,
  type WorkspaceCardSummary,
  type WorkspaceColorKey,
  type WorkspaceDashboardOverview,
  type WorkspaceDetailPayload,
  type WorkspaceFlashcardDeck,
  type WorkspaceFlashcardItem,
  type WorkspaceHistoryEntry,
  type WorkspaceIconKey,
  type WorkspaceMaterialHighlight,
  type WorkspaceMindMapNode,
  type WorkspaceMindMapRecord,
  type WorkspaceNoteRecord,
  type WorkspacePlannerTask,
  type WorkspaceQuizAttempt,
  type WorkspaceQuizQuestion,
  type WorkspaceQuizRecord,
  type WorkspaceRecord,
  type WorkspaceResourceSection,
  type WorkspaceSummaryRecord,
  type WorkspaceTaskPriority,
  type WorkspaceTaskStatus,
} from "@/lib/workspace-types";

type DbAdapter = typeof supabaseDb;

type NoteMeta = {
  workspaceId: string;
  isRichNote: boolean;
  pinned: boolean;
  favorite: boolean;
  tags: string[];
  mimeType?: string;
  posterUrl?: string;
  highlights?: WorkspaceMaterialHighlight[];
  updatedAt: string;
};

type QuizMeta = {
  workspaceId: string;
  sourceNoteId?: string;
  sourceSummaryId?: string;
  questions: WorkspaceQuizQuestion[];
  attempts: WorkspaceQuizAttempt[];
  updatedAt: string;
};

type DeckMeta = {
  workspaceId: string;
  sourceNoteId?: string;
  subject: string;
  cards: WorkspaceFlashcardItem[];
  lastReviewedAt?: string;
  updatedAt: string;
};

type TaskMeta = {
  workspaceId: string;
  description: string;
  priority: WorkspaceTaskPriority;
  status: WorkspaceTaskStatus;
  createdAt: string;
  updatedAt: string;
};

type MindMapMeta = {
  workspaceId: string;
  sourceNoteId?: string;
  updatedAt: string;
};

type UserWorkspaceEnvelope = {
  version: number;
  migratedLegacyNotes?: boolean;
  workspaces: WorkspaceRecord[];
  summaries: WorkspaceSummaryRecord[];
  history: WorkspaceHistoryEntry[];
  noteMeta: Record<string, NoteMeta>;
  quizMeta: Record<string, QuizMeta>;
  deckMeta: Record<string, DeckMeta>;
  taskMeta: Record<string, TaskMeta>;
  mindMapMeta: Record<string, MindMapMeta>;
};

const VALID_COLORS = new Set<WorkspaceColorKey>([
  "lavender",
  "rose",
  "peach",
  "mint",
  "stone",
  "ink",
]);
const VALID_ICONS = new Set<WorkspaceIconKey>([
  "book",
  "atom",
  "code",
  "calculator",
  "globe",
  "palette",
  "flask",
  "brain",
  "briefcase",
  "music",
]);
const VALID_PRIORITIES = new Set<WorkspaceTaskPriority>(["Low", "Medium", "High"]);
const VALID_STATUSES = new Set<WorkspaceTaskStatus>(["To Do", "In Progress", "Completed"]);
const VALID_Q_TYPES = new Set<QuizQuestionType>([
  "mcq",
  "true_false",
  "fill_blank",
  "short",
  "match",
  "scenario",
  "conceptual",
]);

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_COVER_IMAGE_CHARS = 600_000; // ~450 KB base64 image

function sanitizeColor(v: unknown): WorkspaceColorKey {
  return typeof v === "string" && VALID_COLORS.has(v as WorkspaceColorKey)
    ? (v as WorkspaceColorKey)
    : "lavender";
}

function sanitizeIcon(v: unknown): WorkspaceIconKey {
  return typeof v === "string" && VALID_ICONS.has(v as WorkspaceIconKey)
    ? (v as WorkspaceIconKey)
    : "book";
}

function sanitizeCoverImage(v: unknown): string {
  if (typeof v !== "string") return "";
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > MAX_COVER_IMAGE_CHARS) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

function sanitizeSummaryFormat(v: unknown): SummaryFormat {
  if (typeof v === "string" && SUMMARY_FORMATS.includes(v as SummaryFormat)) {
    return v as SummaryFormat;
  }
  return "Quick Summary";
}

function mapLegacyTaskStatus(status: string): WorkspaceTaskStatus {
  if (status === "Done" || status === "Completed") return "Completed";
  if (status === "In Progress") return "In Progress";
  return "To Do";
}

function mapToDbTaskStatus(status: WorkspaceTaskStatus): "Pending" | "In Progress" | "Done" {
  if (status === "Completed") return "Done";
  if (status === "In Progress") return "In Progress";
  return "Pending";
}

export function mapFileType(mimetype: string, filename: string): string {
  const lower = filename.toLowerCase();
  const cleanMime = (mimetype || "").split(";")[0].trim().toLowerCase();
  if (cleanMime === "application/pdf" || lower.endsWith(".pdf")) return "PDF";
  if (cleanMime.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(lower)) {
    return "Image";
  }
  if (cleanMime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i.test(lower)) {
    return "Audio";
  }
  if (cleanMime.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(lower)) {
    return "Video";
  }
  if (
    cleanMime.includes("wordprocessing") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md")
  ) {
    return "Document";
  }
  if (cleanMime.includes("presentation") || lower.endsWith(".pptx") || lower.endsWith(".ppt")) {
    return "Presentation";
  }
  return "Document";
}

const MEDIA_CACHE_DIR = path.join(os.tmpdir(), "studyweb-media");
const MEDIA_SIGN_SECRET =
  process.env.JWT_SECRET?.trim() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  "studyweb-media-preview-key-2026";
const MAX_INLINE_DATA_URL_BYTES = 900_000;

export function signMediaAccess(userId: string, noteId: string): string {
  return crypto
    .createHmac("sha256", MEDIA_SIGN_SECRET)
    .update(`${userId}:${noteId}`)
    .digest("hex")
    .slice(0, 32);
}

export function verifyMediaAccess(userId: string, noteId: string, sig: string): boolean {
  if (!userId || !noteId || !sig) return false;
  const expected = signMediaAccess(userId, noteId);
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

function getSafeMediaId(noteId: string): string {
  return noteId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

async function persistUploadedMediaAsset(input: {
  workspaceId: string;
  userId: string;
  noteId: string;
  fileName: string;
  mimeType: string;
  mediaKind: UploadedMediaKind;
  buffer?: Buffer;
  posterDataUrl?: string;
}): Promise<{ fileUrl: string; mimeType: string; posterUrl?: string }> {
  const safeMime = input.mimeType || "application/octet-stream";
  const resultUrlBase = `/api/workspaces/${encodeURIComponent(input.workspaceId)}/notes/${encodeURIComponent(
    input.noteId
  )}/media?uid=${encodeURIComponent(input.userId)}&sig=${encodeURIComponent(
    signMediaAccess(input.userId, input.noteId)
  )}`;

  if (input.buffer && input.buffer.length > 0) {
    try {
      await mkdir(MEDIA_CACHE_DIR, { recursive: true });
      const safeId = getSafeMediaId(input.noteId);
      await writeFile(path.join(MEDIA_CACHE_DIR, `${safeId}.bin`), input.buffer);
      await writeFile(
        path.join(MEDIA_CACHE_DIR, `${safeId}.json`),
        JSON.stringify({
          userId: input.userId,
          workspaceId: input.workspaceId,
          mimeType: safeMime,
          fileName: input.fileName,
        }),
        "utf8"
      );
    } catch {
      // Non-fatal if tmp directory write fails
    }

    const canInline =
      (input.mediaKind === "image" ||
        input.mediaKind === "audio" ||
        input.mediaKind === "pdf" ||
        input.mediaKind === "video") &&
      input.buffer.length <= MAX_INLINE_DATA_URL_BYTES;

    return {
      fileUrl: canInline
        ? `data:${safeMime};base64,${input.buffer.toString("base64")}`
        : resultUrlBase,
      mimeType: safeMime,
      ...(input.posterDataUrl ? { posterUrl: input.posterDataUrl } : {}),
    };
  }

  return {
    fileUrl: "#",
    mimeType: safeMime,
    ...(input.posterDataUrl ? { posterUrl: input.posterDataUrl } : {}),
  };
}

async function deleteDiskMediaAsset(noteId: string): Promise<void> {
  const safeId = getSafeMediaId(noteId);
  await Promise.allSettled([
    rm(path.join(MEDIA_CACHE_DIR, `${safeId}.bin`), { force: true }),
    rm(path.join(MEDIA_CACHE_DIR, `${safeId}.json`), { force: true }),
  ]);
}

export async function serveWorkspaceNoteMedia(
  req: NextRequest,
  workspaceId: string,
  noteId: string,
  db: DbAdapter,
  userId: string
): Promise<NextResponse> {
  const safeId = getSafeMediaId(noteId);
  const binPath = path.join(MEDIA_CACHE_DIR, `${safeId}.bin`);
  const metaPath = path.join(MEDIA_CACHE_DIR, `${safeId}.json`);

  try {
    const [buf, metaRaw] = await Promise.all([
      readFile(binPath),
      readFile(metaPath, "utf8").catch(() => ""),
    ]);
    let mimeType = "application/octet-stream";
    let fileName = "material";
    if (metaRaw) {
      const parsed = JSON.parse(metaRaw) as {
        userId?: string;
        mimeType?: string;
        fileName?: string;
      };
      if (parsed.userId && parsed.userId !== userId) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }
      if (parsed.mimeType) mimeType = parsed.mimeType;
      if (parsed.fileName) fileName = parsed.fileName;
    }

    return buildByteRangeMediaResponse(req, buf, mimeType, fileName);
  } catch {
    // Fallback: check if note's fileUrl has an inline data URL stored in DB
    const note = await db.getNote(noteId, userId);
    if (!note) {
      return NextResponse.json({ message: "Media not found" }, { status: 404 });
    }
    const rawUrl = note.fileUrl || "";
    const match = rawUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (match) {
      const buf = Buffer.from(match[2], "base64");
      return buildByteRangeMediaResponse(req, buf, match[1], note.title || "material");
    }
    return NextResponse.json({ message: "Preview media file is no longer cached." }, { status: 404 });
  }
}

function buildByteRangeMediaResponse(
  req: NextRequest,
  buf: Buffer,
  mimeType: string,
  fileName: string
): NextResponse {
  const total = buf.length;
  const rangeHeader = req.headers.get("range");
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "material";

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/i);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const chunk = buf.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            "Content-Type": mimeType,
            "Content-Length": String(chunk.length),
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, max-age=86400",
            "Content-Disposition": `inline; filename="${safeName}"`,
          },
        });
      }
    }
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=86400",
      "Content-Disposition": `inline; filename="${safeName}"`,
    },
  });
}

const execFileAsync = promisify(execFile);

function stripXmlTags(xml: string): string {
  return xml
    .replace(/<w:p[^>]*>/gi, "\n")
    .replace(/<a:p[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractEmbeddedPdfJpegs(buffer: Buffer, maxImages = 4): Buffer[] {
  const images: Buffer[] = [];
  let offset = 0;
  while (offset < buffer.length - 4 && images.length < maxImages) {
    const start = buffer.indexOf(Buffer.from([0xff, 0xd8, 0xff]), offset);
    if (start < 0) break;
    const end = buffer.indexOf(Buffer.from([0xff, 0xd9]), start + 3);
    if (end < 0) {
      offset = start + 3;
      continue;
    }
    const slice = buffer.subarray(start, end + 2);
    if (slice.length >= 2500 && slice.length <= 6 * 1024 * 1024) {
      images.push(Buffer.from(slice));
    }
    offset = end + 2;
  }
  return images;
}

function formatSecondsLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

async function extractVideoKeyframes(
  buffer: Buffer,
  fileName: string
): Promise<{
  frames: { buffer: Buffer; mimeType: string; timestampLabel: string }[];
  durationSeconds: number;
}> {
  const safeExt =
    path.extname(fileName || "").replace(/[^.a-z0-9]/gi, "").slice(0, 8) || ".mp4";
  const workDir = await mkdtemp(path.join(os.tmpdir(), "studyweb-vid-"));
  const inputPath = path.join(workDir, `input${safeExt}`);

  try {
    await writeFile(inputPath, buffer);

    let durationSeconds = 10;
    try {
      const { stdout } = await execFileAsync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration",
          "-of",
          "default=noprint_wrappers=1:nokey=1",
          inputPath,
        ],
        { timeout: 10_000 }
      );
      const parsedDuration = Number.parseFloat((stdout || "").trim());
      if (Number.isFinite(parsedDuration) && parsedDuration > 0) {
        durationSeconds = parsedDuration;
      }
    } catch {
      // Proceed with default duration timestamps if ffprobe metadata is missing
    }

    const timestamps = buildVideoKeyframeTimestamps(durationSeconds, 6);
    const frames: { buffer: Buffer; mimeType: string; timestampLabel: string }[] = [];

    for (let i = 0; i < timestamps.length; i += 1) {
      const ts = timestamps[i];
      const outPath = path.join(workDir, `frame_${i}.jpg`);
      try {
        await execFileAsync(
          "ffmpeg",
          [
            "-hide_banner",
            "-loglevel",
            "error",
            "-ss",
            String(ts),
            "-i",
            inputPath,
            "-frames:v",
            "1",
            "-vf",
            "scale='min(960,iw)':-2",
            "-q:v",
            "4",
            "-y",
            outPath,
          ],
          { timeout: 12_000 }
        );
        const frameBuf = await readFile(outPath);
        if (frameBuf.length > 0) {
          frames.push({
            buffer: frameBuf,
            mimeType: "image/jpeg",
            timestampLabel: formatSecondsLabel(ts),
          });
        }
      } catch {
        // Ignore single-frame seek misses and continue remaining keyframes
      }
    }

    if (frames.length === 0) {
      const fallbackPath = path.join(workDir, "frame_fallback.jpg");
      try {
        await execFileAsync(
          "ffmpeg",
          [
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            inputPath,
            "-frames:v",
            "1",
            "-vf",
            "scale='min(960,iw)':-2",
            "-q:v",
            "4",
            "-y",
            fallbackPath,
          ],
          { timeout: 12_000 }
        );
        const frameBuf = await readFile(fallbackPath);
        if (frameBuf.length > 0) {
          frames.push({
            buffer: frameBuf,
            mimeType: "image/jpeg",
            timestampLabel: "0:00",
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    return { frames, durationSeconds };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

export type ExtractedUploadAnalysis = {
  text: string;
  pageCount: number;
  suggestedTitle: string;
  mediaKind: UploadedMediaKind;
  mediaTags: string[];
  mimeType: string;
  posterDataUrl?: string;
  mediaBuffer?: Buffer;
};

/**
 * Extracts and analyzes uploaded text/markdown, DOCX, PPTX, PDF (text + scanned),
 * image, audio, and video study materials with genuine AI analysis & auto-naming.
 */
export async function extractAndAnalyzeUpload(file: File): Promise<ExtractedUploadAnalysis> {
  const mediaKind = detectUploadedMediaKind(file.type, file.name);
  const fallbackBaseTitle = sanitizeGeneratedMaterialTitle(undefined, file.name);

  if (mediaKind === "text") {
    const raw = (await file.text()).trim();
    if (!raw) {
      throw new WorkspaceAiError(
        400,
        `Uploaded text file "${file.name}" is empty. Please upload a file with readable study notes.`
      );
    }
    const text = raw.slice(0, 60_000);
    const suggestedTitle = await generateMaterialTitleFromText(text, fallbackBaseTitle);
    return {
      text,
      pageCount: Math.max(1, Math.ceil(raw.length / 2200)),
      suggestedTitle,
      mediaKind,
      mediaTags: ["Document"],
      mimeType: file.type || "text/plain",
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const estimatedPages = Math.max(1, Math.ceil(buffer.length / 4500));

  if (mediaKind === "docx") {
    try {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(buffer);
      const docXml = zip.file("word/document.xml");
      if (docXml) {
        const cleaned = stripXmlTags(await docXml.async("text")).slice(0, 50_000);
        if (cleaned.length >= 20) {
          const suggestedTitle = await generateMaterialTitleFromText(cleaned, fallbackBaseTitle);
          return {
            text: cleaned,
            pageCount: Math.max(1, Math.ceil(cleaned.length / 2200)),
            suggestedTitle,
            mediaKind,
            mediaTags: ["Document"],
            mimeType:
              file.type ||
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          };
        }
      }
    } catch {
      // Fall through to readable-content error if malformed DOCX
    }
    throw new WorkspaceAiError(
      422,
      `Could not extract readable text from Word document "${file.name}". Please ensure it is a valid .docx file containing text.`
    );
  }

  if (mediaKind === "pptx") {
    try {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(buffer);
      const slideNames = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/\d+/)?.[0] || "0", 10);
          const numB = parseInt(b.match(/\d+/)?.[0] || "0", 10);
          return numA - numB;
        });
      const slides: string[] = [];
      for (const slideName of slideNames.slice(0, 80)) {
        const xml = await zip.file(slideName)!.async("text");
        const slideText = stripXmlTags(xml);
        if (slideText) slides.push(slideText);
      }
      const joined = slides.join("\n\n---\n\n").slice(0, 50_000);
      if (joined.length >= 20) {
        const suggestedTitle = await generateMaterialTitleFromText(joined, fallbackBaseTitle);
        return {
          text: joined,
          pageCount: Math.max(1, slideNames.length),
          suggestedTitle,
          mediaKind,
          mediaTags: ["Presentation"],
          mimeType:
            file.type ||
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        };
      }
    } catch {
      // Fall through
    }
    throw new WorkspaceAiError(
      422,
      `Could not extract readable slide text from "${file.name}". Please ensure it is a valid .pptx file.`
    );
  }

  if (mediaKind === "pdf") {
    let totalPages = estimatedPages;
    let unpdfText = "";
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdfProxy = await getDocumentProxy(new Uint8Array(buffer));
      try {
        const extracted = await extractText(pdfProxy, { mergePages: true });
        if (typeof extracted.totalPages === "number" && extracted.totalPages > 0) {
          totalPages = extracted.totalPages;
        }
        if (typeof extracted.text === "string") {
          unpdfText = extracted.text.replace(/\s+\n/g, "\n").trim();
        }
      } finally {
        await pdfProxy.loadingTask?.destroy?.().catch(() => {});
      }
    } catch {
      // Fall back to multimodal PDF/image extraction below
    }

    if (isPdfTextReadable(unpdfText)) {
      const text = unpdfText.slice(0, 50_000);
      const suggestedTitle = await generateMaterialTitleFromText(text, fallbackBaseTitle);
      return {
        text,
        pageCount: totalPages,
        suggestedTitle,
        mediaKind,
        mediaTags: ["PDF"],
        mimeType: "application/pdf",
        mediaBuffer: buffer,
      };
    }

    const aiPdf = await analyzeMediaMaterialWithAi({
      buffer,
      mimeType: "application/pdf",
      fileName: file.name,
      mediaKind: "pdf",
    });
    if (aiPdf) {
      return {
        text: aiPdf.content,
        pageCount: totalPages,
        suggestedTitle: aiPdf.suggestedTitle,
        mediaKind,
        mediaTags: ["PDF"],
        mimeType: "application/pdf",
        mediaBuffer: buffer,
      };
    }

    // Fallback for scanned PDFs containing embedded JPEG page scans when direct PDF MIME is unavailable
    const embeddedJpegs = extractEmbeddedPdfJpegs(buffer, 3);
    if (embeddedJpegs.length > 0) {
      const scanResult = await analyzeMediaMaterialWithAi({
        mimeType: "video/mp4",
        fileName: file.name,
        mediaKind: "video",
        frameImages: embeddedJpegs.map((buf, idx) => ({
          buffer: buf,
          mimeType: "image/jpeg",
          timestampLabel: `Page scan ${idx + 1}`,
        })),
      });
      if (scanResult) {
        return {
          text: scanResult.content,
          pageCount: Math.max(totalPages, embeddedJpegs.length),
          suggestedTitle: scanResult.suggestedTitle,
          mediaKind,
          mediaTags: ["PDF"],
          mimeType: "application/pdf",
          mediaBuffer: buffer,
        };
      }
    }

    const detail = getLastStudyAiError();
    throw new WorkspaceAiError(
      502,
      detail
        ? `Could not extract readable content from PDF "${file.name}" (${detail}). Please retry.`
        : `Could not extract readable content from PDF "${file.name}". Please upload a text-selectable PDF or clear page images.`
    );
  }

  if (mediaKind === "image") {
    const mime = inferImageMimeType(file.type, file.name);
    const analyzed = await analyzeMediaMaterialWithAi({
      buffer,
      mimeType: mime,
      fileName: file.name,
      mediaKind: "image",
    });
    if (analyzed) {
      return {
        text: analyzed.content,
        pageCount: 1,
        suggestedTitle: analyzed.suggestedTitle,
        mediaKind,
        mediaTags: ["Image"],
        mimeType: mime,
        mediaBuffer: buffer,
      };
    }
    const detail = getLastStudyAiError();
    throw new WorkspaceAiError(
      502,
      detail
        ? `Could not visually analyze image "${file.name}" (${detail}). Please retry.`
        : `Could not visually analyze image "${file.name}". Please retry with a clear PNG, JPG, or WEBP image.`
    );
  }

  if (mediaKind === "audio") {
    const mime = inferAudioMimeType(file.type, file.name);
    let transcript = "";
    if (isStudyAiConfigured()) {
      try {
        transcript = (
          await transcribeAudioWithAi({
            buffer,
            mimeType: mime,
            fileName: file.name,
          })
        ).trim();
      } catch {
        transcript = "";
      }
    }

    if (transcript.length >= 10) {
      const suggestedTitle = await generateMaterialTitleFromText(transcript, fallbackBaseTitle);
      return {
        text: `## Audio Transcript\n\n${transcript.slice(0, 50_000)}`,
        pageCount: 1,
        suggestedTitle,
        mediaKind,
        mediaTags: ["Audio"],
        mimeType: mime,
        mediaBuffer: buffer,
      };
    }

    return {
      text: `Audio material "${fallbackBaseTitle}" uploaded (${file.name}).\n\nUse the built-in audio player above to listen and capture key takeaways or highlights.`,
      pageCount: 1,
      suggestedTitle: fallbackBaseTitle,
      mediaKind,
      mediaTags: ["Audio"],
      mimeType: mime,
      mediaBuffer: buffer,
    };
  }

  if (mediaKind === "video") {
    const mime = inferVideoMimeType(file.type, file.name);
    const { frames } = await extractVideoKeyframes(buffer, file.name);
    const firstFrame = frames[0];
    const posterDataUrl =
      firstFrame && firstFrame.buffer.length <= 220_000
        ? `data:${firstFrame.mimeType};base64,${firstFrame.buffer.toString("base64")}`
        : undefined;
    const analyzed = await analyzeMediaMaterialWithAi({
      buffer,
      mimeType: mime,
      fileName: file.name,
      mediaKind: "video",
      frameImages: frames.length > 0 ? frames : undefined,
    });
    if (analyzed) {
      return {
        text: analyzed.content,
        pageCount: Math.max(1, frames.length),
        suggestedTitle: analyzed.suggestedTitle,
        mediaKind,
        mediaTags: ["Video"],
        mimeType: mime,
        posterDataUrl,
        mediaBuffer: buffer,
      };
    }
    const detail = getLastStudyAiError();
    throw new WorkspaceAiError(
      502,
      detail
        ? `Could not analyze video "${file.name}" (${detail}). Please retry.`
        : `Could not analyze video "${file.name}". Please upload a short MP4/WebM/MOV clip or paste its YouTube link.`
    );
  }

  throw new WorkspaceAiError(
    400,
    `Unsupported file format for "${file.name}". Upload an image (PNG/JPG/WEBP), video (MP4/WEBM/MOV), audio (MP3/WAV/M4A/OGG), PDF, DOCX, PPTX, TXT, or Markdown file.`
  );
}

export async function extractUploadedText(
  file: File
): Promise<{ text: string; pageCount: number; suggestedTitle: string }> {
  const { text, pageCount, suggestedTitle } = await extractAndAnalyzeUpload(file);
  return { text, pageCount, suggestedTitle };
}

function emptyEnvelope(): UserWorkspaceEnvelope {
  return {
    version: 1,
    migratedLegacyNotes: false,
    workspaces: [],
    summaries: [],
    history: [],
    noteMeta: {},
    quizMeta: {},
    deckMeta: {},
    taskMeta: {},
    mindMapMeta: {},
  };
}

function readEnvelopeFromUser(user: DbUser): UserWorkspaceEnvelope {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._workspaceStore as Partial<UserWorkspaceEnvelope> | undefined;
  if (!raw || typeof raw !== "object") return emptyEnvelope();
  return {
    version: 1,
    migratedLegacyNotes: Boolean(raw.migratedLegacyNotes),
    workspaces: Array.isArray(raw.workspaces) ? raw.workspaces : [],
    summaries: Array.isArray(raw.summaries) ? raw.summaries : [],
    history: Array.isArray(raw.history) ? raw.history : [],
    noteMeta: raw.noteMeta && typeof raw.noteMeta === "object" ? { ...raw.noteMeta } : {},
    quizMeta: raw.quizMeta && typeof raw.quizMeta === "object" ? { ...raw.quizMeta } : {},
    deckMeta: raw.deckMeta && typeof raw.deckMeta === "object" ? { ...raw.deckMeta } : {},
    taskMeta: raw.taskMeta && typeof raw.taskMeta === "object" ? { ...raw.taskMeta } : {},
    mindMapMeta:
      raw.mindMapMeta && typeof raw.mindMapMeta === "object" ? { ...raw.mindMapMeta } : {},
  };
}

async function safeAddActivity(
  db: DbAdapter,
  userId: string,
  action: string,
  subject: string
): Promise<void> {
  try {
    await db.addActivity(userId, action, subject);
    void recordUserPresence(db, { id: userId } as DbUser, { activity: true });
  } catch (err) {
    console.warn(
      "[StudyWeb workspace activity log skipped]",
      err instanceof Error ? err.message : String(err)
    );
  }
}

async function saveEnvelope(
  db: DbAdapter,
  user: DbUser,
  envelope: UserWorkspaceEnvelope
): Promise<void> {
  if (envelope.history.length > 200) {
    envelope.history = envelope.history.slice(0, 200);
  }
  const latestUser = (await db.findUserById(user.id)) || user;
  const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const nextPrefs = {
    ...currentPrefs,
    _workspaceStore: envelope,
  };
  const updated = await db.updateUser(user.id, {
    preferences: nextPrefs as DbUser["preferences"],
  });
  if (!updated) {
    throw new Error("Could not persist workspace changes for your account.");
  }
  user.preferences = nextPrefs as DbUser["preferences"];
}

function pushHistory(
  envelope: UserWorkspaceEnvelope,
  entry: Omit<WorkspaceHistoryEntry, "id" | "createdAt">
): WorkspaceHistoryEntry {
  const item: WorkspaceHistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  envelope.history = [item, ...envelope.history].slice(0, 200);
  const ws = envelope.workspaces.find((w) => w.id === entry.workspaceId);
  if (ws) {
    ws.updatedAt = item.createdAt;
  }
  return item;
}

/**
 * Ensures any pre-existing "My Notes" or study items that are not yet attached
 * to a workspace are migrated non-destructively into a default workspace.
 */
async function loadAndSyncEnvelope(
  db: DbAdapter,
  user: DbUser
): Promise<{
  envelope: UserWorkspaceEnvelope;
  notes: Awaited<ReturnType<DbAdapter["listNotes"]>>;
  quizzes: Awaited<ReturnType<DbAdapter["listQuizzes"]>>;
  decks: Awaited<ReturnType<DbAdapter["listFlashcardSets"]>>;
  tasks: Awaited<ReturnType<DbAdapter["listPlannerTasks"]>>;
  mindMaps: Awaited<ReturnType<DbAdapter["listMindMaps"]>>;
}> {
  const [freshUser, notes, quizzes, decks, tasks, mindMaps] = await Promise.all([
    db.findUserById(user.id),
    db.listNotes(user.id),
    db.listQuizzes(user.id),
    db.listFlashcardSets(user.id),
    db.listPlannerTasks(user.id),
    db.listMindMaps(user.id),
  ]);

  const activeUser = freshUser || user;
  const envelope = readEnvelopeFromUser(activeUser);

  return { envelope, notes, quizzes, decks, tasks, mindMaps };
}

function hydrateWorkspaceData(
  workspace: WorkspaceRecord,
  data: {
    envelope: UserWorkspaceEnvelope;
    notes: Awaited<ReturnType<DbAdapter["listNotes"]>>;
    quizzes: Awaited<ReturnType<DbAdapter["listQuizzes"]>>;
    decks: Awaited<ReturnType<DbAdapter["listFlashcardSets"]>>;
    tasks: Awaited<ReturnType<DbAdapter["listPlannerTasks"]>>;
    mindMaps: Awaited<ReturnType<DbAdapter["listMindMaps"]>>;
  }
): WorkspaceDetailPayload {
  const { envelope } = data;
  const wsId = workspace.id;

  const notes: WorkspaceNoteRecord[] = data.notes
    .filter((n) => envelope.noteMeta[n._id]?.workspaceId === wsId)
    .map((n) => {
      const meta = envelope.noteMeta[n._id];
      return {
        id: n._id,
        workspaceId: wsId,
        title: n.title,
        content: n.extractedText || "",
        fileType: n.fileType,
        fileUrl: n.fileUrl,
        pageCount: n.pageCount,
        isRichNote: Boolean(meta?.isRichNote),
        pinned: Boolean(meta?.pinned),
        favorite: Boolean(meta?.favorite),
        tags: Array.isArray(meta?.tags) ? meta.tags : [],
        ...(meta?.mimeType ? { mimeType: meta.mimeType } : {}),
        ...(meta?.posterUrl ? { posterUrl: meta.posterUrl } : {}),
        highlights: Array.isArray(meta?.highlights) ? meta.highlights : [],
        createdAt: n.createdAt,
        updatedAt: meta?.updatedAt || n.createdAt,
      };
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const summaries: WorkspaceSummaryRecord[] = envelope.summaries
    .filter((s) => s.workspaceId === wsId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const quizzes: WorkspaceQuizRecord[] = data.quizzes
    .filter((q) => envelope.quizMeta[q._id]?.workspaceId === wsId)
    .map((q) => {
      const meta = envelope.quizMeta[q._id];
      const questions: WorkspaceQuizQuestion[] =
        meta?.questions?.length > 0
          ? meta.questions
          : q.questions.map((item, idx) => ({
              id: `${q._id}-q-${idx}`,
              type: VALID_Q_TYPES.has(item.type as QuizQuestionType)
                ? (item.type as QuizQuestionType)
                : "mcq",
              prompt: item.prompt,
              options: item.options,
              answer: item.answer,
            }));
      return {
        id: q._id,
        workspaceId: wsId,
        sourceNoteId: meta?.sourceNoteId || q.noteId,
        sourceSummaryId: meta?.sourceSummaryId,
        title: q.title,
        difficulty: (
          q.difficulty === "Easy" || q.difficulty === "Hard" ? q.difficulty : "Medium"
        ) as WorkspaceQuizRecord["difficulty"],
        questions,
        attempts: meta?.attempts || [],
        createdAt: q.createdAt,
        updatedAt: meta?.updatedAt || q.createdAt,
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const flashcardDecks: WorkspaceFlashcardDeck[] = data.decks
    .filter((d) => envelope.deckMeta[d._id]?.workspaceId === wsId)
    .map((d) => {
      const meta = envelope.deckMeta[d._id];
      const cards: WorkspaceFlashcardItem[] =
        meta?.cards?.length >= 0 && Array.isArray(meta?.cards)
          ? meta.cards
          : d.cards.map((c, idx) => ({
              id: `${d._id}-c-${idx}`,
              question: c.question,
              answer: c.answer,
              difficulty:
                c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
              status: "new",
              repetitions: 0,
              intervalDays: 0,
            }));
      return {
        id: d._id,
        workspaceId: wsId,
        sourceNoteId: meta?.sourceNoteId || d.noteId,
        name: d.name,
        subject: meta?.subject || workspace.subject || "",
        cards,
        lastReviewedAt: meta?.lastReviewedAt,
        createdAt: d.createdAt,
        updatedAt: meta?.updatedAt || d.createdAt,
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const plannerTasks: WorkspacePlannerTask[] = data.tasks
    .filter((t) => envelope.taskMeta[t._id]?.workspaceId === wsId)
    .map((t) => {
      const meta = envelope.taskMeta[t._id];
      return {
        id: t._id,
        workspaceId: wsId,
        title: t.title,
        description: meta?.description || "",
        status: meta?.status || mapLegacyTaskStatus(t.status),
        priority: meta?.priority || "Medium",
        dueDate: t.dueDate || new Date().toISOString(),
        scheduledTime: t.scheduledTime || "09:00 AM",
        createdAt: meta?.createdAt || t.dueDate || new Date().toISOString(),
        updatedAt: meta?.updatedAt || new Date().toISOString(),
      };
    })
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  const mindMaps: WorkspaceMindMapRecord[] = data.mindMaps
    .filter((m) => envelope.mindMapMeta[m._id]?.workspaceId === wsId)
    .map((m) => {
      const meta = envelope.mindMapMeta[m._id];
      return {
        id: m._id,
        workspaceId: wsId,
        sourceNoteId: meta?.sourceNoteId || m.noteId,
        title: m.title,
        nodes: m.nodes,
        createdAt: m.createdAt || new Date().toISOString(),
        updatedAt: meta?.updatedAt || m.updatedAt || new Date().toISOString(),
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const history = envelope.history
    .filter((h) => h.workspaceId === wsId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const progress = computeWorkspaceProgress({
    notes,
    summaries,
    quizzes,
    flashcardDecks,
    plannerTasks,
    mindMaps,
    history,
  });

  return {
    workspace,
    notes,
    summaries,
    quizzes,
    flashcardDecks,
    plannerTasks,
    mindMaps,
    history,
    progress,
  };
}

function toCardSummary(detail: WorkspaceDetailPayload): WorkspaceCardSummary {
  const latest = detail.history[0] ?? null;
  const totalFlashcards = detail.flashcardDecks.reduce((sum, d) => sum + d.cards.length, 0);
  return {
    ...detail.workspace,
    counts: {
      notes: detail.notes.filter((n) => n.isRichNote).length,
      materials: detail.notes.filter((n) => !n.isRichNote).length,
      summaries: detail.summaries.length,
      quizzes: detail.quizzes.length,
      flashcardDecks: detail.flashcardDecks.length,
      flashcards: totalFlashcards,
      plannerTasks: detail.plannerTasks.length,
      completedTasks: detail.plannerTasks.filter((t) => t.status === "Completed").length,
      mindMaps: detail.mindMaps.length,
    },
    progress: detail.progress.overallProgress,
    lastActivity: latest
      ? { action: latest.action, title: latest.title, createdAt: latest.createdAt }
      : null,
  };
}

// ---- Unified Workspace AI Helper (Gemini primary, OpenRouter fallback, never returns dummy data) ----

async function callWorkspaceAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 2400,
  options: StudyAiJsonOptions = {}
): Promise<T> {
  const hasProvider = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.OPENROUTER_API_KEY?.trim()
  );
  if (!hasProvider) {
    throw new WorkspaceAiError(
      503,
      "AI generation requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server."
    );
  }

  const result = await callStudyAiJson<T>(
    `${systemPrompt}\n\nIMPORTANT: Return ONLY valid JSON with no markdown fences and no surrounding commentary.`,
    userPrompt.slice(0, 18_000),
    maxTokens,
    options
  );

  if (!result) {
    throw new WorkspaceAiError(
      502,
      "The AI service could not generate structured study content right now. Please retry."
    );
  }

  return result;
}

export class WorkspaceAiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function runWorkspaceAnalysis(
  workspace: WorkspaceRecord,
  detail: WorkspaceDetailPayload,
  envelope: UserWorkspaceEnvelope,
  db: DbAdapter,
  user: DbUser
): Promise<WorkspaceAnalysisRecord> {
  const sourceBlocks = detail.notes
    .filter((n) => n.content.trim().length > 0)
    .slice(0, 8)
    .map((n) => `Material "${n.title}" (${n.fileType}):\n${n.content.slice(0, 3200)}`);

  if (sourceBlocks.length === 0) {
    throw new WorkspaceAiError(
      400,
      "Upload a file, save a link, or paste study notes first so StudyWeb can analyze your workspace."
    );
  }

  const ai = await callWorkspaceAiJson<{
    overview?: string;
    keyTopics?: string[];
    recommendedFocus?: string[];
  }>(
    `You are StudyWeb's academic material analyzer. Read the student's workspace notes/materials and produce a structured analysis that prepares the workspace for generating summaries, quizzes, flashcards, and mind maps.
Return JSON:
{
  "overview": "2-3 clear sentences synthesizing what the study materials cover.",
  "keyTopics": ["4 to 7 concise core concepts or themes found in the material"],
  "recommendedFocus": ["3 to 4 actionable study focus areas or high-yield exam takeaways"]
}`,
    `Workspace: ${workspace.name}${workspace.subject ? ` (${workspace.subject})` : ""}\n\n${sourceBlocks.join("\n\n---\n\n")}`,
    1200
  );

  const overview =
    typeof ai.overview === "string" && ai.overview.trim().length >= 15
      ? ai.overview.trim().slice(0, 800)
      : `Analyzed ${detail.notes.length} study material(s) in ${workspace.name}.`;
  const keyTopics = Array.isArray(ai.keyTopics)
    ? ai.keyTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
    : [];
  const recommendedFocus = Array.isArray(ai.recommendedFocus)
    ? ai.recommendedFocus.map((f) => String(f).trim()).filter(Boolean).slice(0, 6)
    : [];

  const analysis: WorkspaceAnalysisRecord = {
    overview,
    keyTopics,
    recommendedFocus,
    materialCount: detail.notes.length,
    analyzedAt: new Date().toISOString(),
  };

  workspace.analysis = analysis;
  workspace.updatedAt = analysis.analyzedAt;
  pushHistory(envelope, {
    workspaceId: workspace.id,
    activityType: "workspace_analyzed",
    title: `${detail.notes.length} material${detail.notes.length === 1 ? "" : "s"} analyzed`,
    action: "Workspace analyzed",
    resourceType: "overview",
  });
  await saveEnvelope(db, user, envelope);
  await safeAddActivity(db, user.id, "Analyzed workspace", workspace.name);
  return analysis;
}

async function ensureWorkspaceAnalysis(
  workspace: WorkspaceRecord,
  detail: WorkspaceDetailPayload,
  envelope: UserWorkspaceEnvelope,
  db: DbAdapter,
  user: DbUser
): Promise<WorkspaceAnalysisRecord | null> {
  if (detail.notes.length === 0) return workspace.analysis ?? null;
  const existing = workspace.analysis;
  if (existing && existing.materialCount === detail.notes.length && existing.keyTopics.length > 0) {
    return existing;
  }
  try {
    return await runWorkspaceAnalysis(workspace, detail, envelope, db, user);
  } catch (err) {
    console.warn(
      "[Workspace auto-analysis skipped]",
      err instanceof Error ? err.message : String(err)
    );
    return existing ?? null;
  }
}

async function autoSummarizeAndAnalyzeMaterial(
  workspace: WorkspaceRecord,
  note: WorkspaceNoteRecord,
  envelope: UserWorkspaceEnvelope,
  db: DbAdapter,
  user: DbUser
): Promise<{
  analysis: WorkspaceAnalysisRecord | null;
  summary: WorkspaceSummaryRecord | null;
}> {
  if (!isStudyAiConfigured() || note.content.trim().length < 25) {
    return { analysis: workspace.analysis ?? null, summary: null };
  }

  let summary: WorkspaceSummaryRecord | null = null;
  let analysis: WorkspaceAnalysisRecord | null = workspace.analysis ?? null;

  try {
    const ai = await callWorkspaceAiJson<{
      title?: string;
      content?: string;
      keyPoints?: string[];
      definitions?: { term: string; meaning: string }[];
      examTips?: string[];
    }>(
      `You are StudyWeb's academic summarizer. Create a clear, accurate "Quick Summary" grounded STRICTLY in the uploaded material below.
NEVER invent or substitute facts from unrelated topics.
Return JSON with keys:
- "title": concise meaningful title (string)
- "content": well-structured Markdown summary of the exact material (short overview, headings, crisp bullets)
- "keyPoints": array of 4-6 crisp takeaways from this material (string[])
- "definitions": array of 2-5 key terms found in this material ({"term": string, "meaning": string}[])
- "examTips": array of 2-3 study/revision tips tied directly to this material (string[])`,
      `Workspace: ${workspace.name}\nMaterial Title: "${note.title}" (${note.fileType})\n\nMaterial Content:\n${note.content.slice(0, 14000)}`,
      1800,
      { thinkingLevel: "low" }
    );

    if (ai.content && typeof ai.content === "string" && ai.content.trim().length >= 20) {
      const now = new Date().toISOString();
      summary = {
        id: crypto.randomUUID(),
        workspaceId: workspace.id,
        sourceNoteId: note.id,
        sourceTitle: note.title,
        title: (ai.title?.trim() || `${note.title} — AI Summary`).slice(0, 160),
        format: "Quick Summary",
        content: ai.content.trim(),
        keyPoints: Array.isArray(ai.keyPoints)
          ? ai.keyPoints.map(String).filter(Boolean).slice(0, 8)
          : [],
        definitions: Array.isArray(ai.definitions)
          ? ai.definitions
              .filter((d) => d && typeof d.term === "string" && typeof d.meaning === "string")
              .slice(0, 8)
          : [],
        examTips: Array.isArray(ai.examTips)
          ? ai.examTips.map(String).filter(Boolean).slice(0, 6)
          : [],
        createdAt: now,
        updatedAt: now,
      };
      envelope.summaries.unshift(summary);
      pushHistory(envelope, {
        workspaceId: workspace.id,
        activityType: "summary_generated",
        title: summary.title,
        action: "Auto-summary created from material",
        resourceType: "summaries",
        resourceId: summary.id,
      });
      await saveEnvelope(db, user, envelope);
    }
  } catch (err) {
    console.warn(
      "[Workspace auto-summary skipped]",
      err instanceof Error ? err.message : String(err)
    );
  }

  try {
    const refreshed = await loadAndSyncEnvelope(db, user);
    const freshWorkspace =
      refreshed.envelope.workspaces.find((w) => w.id === workspace.id) || workspace;
    const detail = hydrateWorkspaceData(freshWorkspace, refreshed);
    analysis = await runWorkspaceAnalysis(
      freshWorkspace,
      detail,
      refreshed.envelope,
      db,
      user
    );
  } catch (err) {
    console.warn(
      "[Workspace post-upload analysis skipped]",
      err instanceof Error ? err.message : String(err)
    );
  }

  return { analysis, summary };
}

function extractMetaImageFromHtml(html: string, baseUrl: URL): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) {
      try {
        const resolved = new URL(m[1].trim(), baseUrl).toString();
        if (validateSafePublicUrl(resolved).ok) {
          return resolved;
        }
      } catch {
        // ignore invalid image URL
      }
    }
  }
  return null;
}

function deriveTitleFromUrl(url: URL): string {
  const lastSeg = decodeURIComponent(
    url.pathname.split("/").filter(Boolean).pop() || url.hostname
  )
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();
  return (lastSeg || url.hostname).slice(0, 140);
}

async function readJsonBody<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export function gradeWorkspaceQuestion(q: WorkspaceQuizQuestion, rawAnswer: string) {
  return gradeQuizAnswer(q, rawAnswer);
}

function resolveWorkspaceSourceContext(
  detail: WorkspaceDetailPayload,
  input: {
    noteIds?: string[];
    summaryId?: string;
    customText?: string;
    chatContext?: string;
    chatThreadTitle?: string;
    focusTopic?: string;
  }
): { sourceText: string; sourceTitle: string; sourceNoteId?: string; sourceSummaryId?: string } {
  const parts: string[] = [];
  let sourceTitle = detail.workspace.topic || detail.workspace.name;
  let sourceNoteId: string | undefined;
  let sourceSummaryId: string | undefined;

  if (detail.workspace.analysis?.overview) {
    const a = detail.workspace.analysis;
    parts.push(
      `Workspace Material Analysis:\n${a.overview}${
        a.keyTopics.length ? `\nKey Topics: ${a.keyTopics.join(", ")}` : ""
      }`
    );
  }

  if (input.focusTopic?.trim()) {
    const cleanFocus = input.focusTopic.trim().slice(0, 140);
    sourceTitle = cleanFocus;
    parts.push(`Requested Focus Topic:\n${cleanFocus}`);
  }

  if (input.summaryId) {
    const summary = detail.summaries.find((s) => s.id === input.summaryId);
    if (summary) {
      sourceTitle = summary.title;
      sourceSummaryId = summary.id;
      parts.push(`Summary (${summary.title}):\n${summary.content}`);
    }
  }

  if (Array.isArray(input.noteIds) && input.noteIds.length > 0) {
    const selected = detail.notes.filter(
      (n) => input.noteIds!.includes(n.id) && !looksLikeAiRefusal(n.content)
    );
    if (selected.length > 0) {
      sourceNoteId = selected[0].id;
      sourceTitle = selected.length === 1 ? selected[0].title : `${detail.workspace.name} Materials`;
      for (const n of selected) {
        const highlightLines =
          n.highlights && n.highlights.length > 0
            ? `\nKey Highlights:\n${n.highlights
                .slice(0, 6)
                .map((h) => `- ${h.quote}${h.note ? ` (${h.note})` : ""}`)
                .join("\n")}`
            : "";
        parts.push(`Material "${n.title}":\n${n.content}${highlightLines}`);
      }
    }
  }

  if (input.customText?.trim()) {
    parts.push(`Selected Study Text:\n${input.customText.trim()}`);
  }

  if (input.chatContext?.trim()) {
    const label = input.chatThreadTitle?.trim() || "Previous AI Tutor Chat";
    parts.push(`Previous AI Tutor Conversation ("${label}"):\n${input.chatContext.trim().slice(0, 3500)}`);
  }

  // If user didn't filter to a single source, gather workspace notes + highlights + summaries
  const hasDirectContent =
    Boolean(input.summaryId) ||
    (Array.isArray(input.noteIds) && input.noteIds.length > 0) ||
    Boolean(input.customText?.trim());
  if (!hasDirectContent) {
    for (const n of detail.notes.slice(0, 8)) {
      if (n.content.trim() && !looksLikeAiRefusal(n.content)) {
        const highlightLines =
          n.highlights && n.highlights.length > 0
            ? `\nHighlights:\n${n.highlights
                .slice(0, 6)
                .map((h) => `- ${h.quote}${h.note ? ` (${h.note})` : ""}`)
                .join("\n")}`
            : "";
        parts.push(`Note "${n.title}":\n${n.content.slice(0, 3200)}${highlightLines}`);
      }
    }
    for (const s of detail.summaries.slice(0, 4)) {
      if (s.content.trim()) {
        parts.push(`Summary "${s.title}":\n${s.content.slice(0, 2000)}`);
      }
    }
  }

  const contextHeader = [
    `Workspace: ${detail.workspace.name}`,
    detail.workspace.subject ? `Subject: ${detail.workspace.subject}` : "",
    detail.workspace.topic ? `Topic: ${detail.workspace.topic}` : "",
    detail.workspace.description ? `Description: ${detail.workspace.description}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const combined = parts.length > 0 ? `${contextHeader}\n\n${parts.join("\n\n---\n\n")}` : contextHeader;

  return {
    sourceText: combined,
    sourceTitle,
    sourceNoteId,
    sourceSummaryId,
  };
}

/**
 * Handles all `/api/workspaces/*` endpoints with strict per-user ownership & workspace isolation.
 */
export async function handleWorkspaceRequest(
  req: NextRequest,
  segments: string[],
  db: DbAdapter,
  user: DbUser
): Promise<NextResponse> {
  try {
    const method = req.method;
    // segments = ["workspaces", workspaceId?, section?, itemId?, action?]
    const [, wsId, section, itemId, action] = segments;

    const loaded = await loadAndSyncEnvelope(db, user);
    const { envelope } = loaded;

    // ------------------------------------------------------------------
    // GET /api/workspaces — Dashboard overview + filtered workspace cards
    // ------------------------------------------------------------------
    if (!wsId && method === "GET") {
      const search = (req.nextUrl.searchParams.get("search") || "").trim().toLowerCase();
      const archivedParam = req.nextUrl.searchParams.get("archived") || "active";
      const subjectFilter = (req.nextUrl.searchParams.get("subject") || "").trim().toLowerCase();
      const sort = req.nextUrl.searchParams.get("sort") || "modified";

      const allDetails = envelope.workspaces.map((w) => hydrateWorkspaceData(w, loaded));
      const allCards = allDetails.map(toCardSummary);

      const activeCards = allCards.filter((c) => !c.archived);
      const archivedCards = allCards.filter((c) => c.archived);

      const totalNotes = activeCards.reduce((s, c) => s + c.counts.notes, 0);
      const totalMaterials = activeCards.reduce((s, c) => s + c.counts.materials, 0);
      const totalSummaries = activeCards.reduce((s, c) => s + c.counts.summaries, 0);
      const totalQuizzes = activeCards.reduce((s, c) => s + c.counts.quizzes, 0);
      const totalFlashcards = activeCards.reduce((s, c) => s + c.counts.flashcards, 0);

      const progressCandidates = activeCards.filter((c) => c.progress > 0);
      const overallProgress =
        activeCards.length > 0 && progressCandidates.length > 0
          ? Math.round(activeCards.reduce((s, c) => s + c.progress, 0) / activeCards.length)
          : 0;

      const recentlyAccessed = [...activeCards]
        .sort(
          (a, b) =>
            new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime()
        )
        .slice(0, 4);

      const overview: WorkspaceDashboardOverview = {
        totalWorkspaces: activeCards.length,
        archivedWorkspaces: archivedCards.length,
        totalMaterials,
        totalNotes: totalNotes + totalMaterials,
        totalSummaries,
        totalQuizzes,
        totalFlashcards,
        overallProgress,
        recentlyAccessed,
      };

      let filtered =
        archivedParam === "archived"
          ? archivedCards
          : archivedParam === "all"
            ? allCards
            : activeCards;

      if (subjectFilter) {
        filtered = filtered.filter((w) => w.subject.toLowerCase() === subjectFilter);
      }

      if (search) {
        filtered = filtered.filter((w) => {
          const detail = allDetails.find((d) => d.workspace.id === w.id);
          const noteHit =
            detail?.notes.some(
              (n) =>
                n.title.toLowerCase().includes(search) ||
                n.tags.some((t) => t.toLowerCase().includes(search))
            ) ?? false;
          const summaryHit =
            detail?.summaries.some((s) => s.title.toLowerCase().includes(search)) ?? false;
          return (
            w.name.toLowerCase().includes(search) ||
            w.subject.toLowerCase().includes(search) ||
            w.topic.toLowerCase().includes(search) ||
            w.description.toLowerCase().includes(search) ||
            noteHit ||
            summaryHit
          );
        });
      }

      filtered = [...filtered].sort((a, b) => {
        if (sort === "created") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sort === "alpha") {
          return a.name.localeCompare(b.name);
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });

      const subjects = [
        ...new Set(activeCards.map((w) => w.subject.trim()).filter(Boolean)),
      ].sort();

      return NextResponse.json({
        success: true,
        overview,
        workspaces: filtered,
        subjects,
      });
    }

    // GET /api/workspaces/search?q=... — Cross-workspace global search across files, highlights, cards, summaries, quizzes
    if (wsId === "search" && !section && method === "GET") {
      const q = (req.nextUrl.searchParams.get("q") || "").trim();
      if (q.length < 2) {
        return NextResponse.json({ success: true, query: q, total: 0, results: [] });
      }
      const allDetails = envelope.workspaces.map((w) => hydrateWorkspaceData(w, loaded));
      const results = searchAcrossWorkspaces(allDetails, q, { limit: 35 });
      return NextResponse.json({
        success: true,
        query: q,
        total: results.length,
        results,
      });
    }

    // POST /api/workspaces/import — Import workspace from ZIP archive
    if (wsId === "import" && !section && method === "POST") {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { success: false, message: "Please select a valid workspace .zip file." },
          { status: 400 }
        );
      }
      try {
        const buf = Buffer.from(await file.arrayBuffer());
        const { default: JSZip } = await import("jszip");
        const zip = await JSZip.loadAsync(buf);

        const wsFile = zip.file("workspace.json");
        if (!wsFile) {
          return NextResponse.json(
            { success: false, message: "Invalid workspace zip archive (missing workspace.json)." },
            { status: 400 }
          );
        }
        const wsJson = JSON.parse(await wsFile.async("text")) as Partial<WorkspaceRecord>;
        const now = new Date().toISOString();
        const newWs: WorkspaceRecord = {
          id: crypto.randomUUID(),
          userId: user.id,
          name: (wsJson.name || "Imported Workspace").slice(0, 120),
          subject: (wsJson.subject || "Imported Study").slice(0, 80),
          topic: (wsJson.topic || "").slice(0, 100),
          description: (wsJson.description || "Imported from zip archive.").slice(0, 500),
          icon: sanitizeIcon(wsJson.icon),
          color: sanitizeColor(wsJson.color),
          coverImage: sanitizeCoverImage(wsJson.coverImage),
          archived: false,
          lastAccessedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        envelope.workspaces.unshift(newWs);

        const notesFile = zip.file("notes.json");
        if (notesFile) {
          const notesArr = JSON.parse(await notesFile.async("text")) as WorkspaceNoteRecord[];
          if (Array.isArray(notesArr)) {
            for (const n of notesArr) {
              const created = await db.createNote({
                userId: user.id,
                title: n.title,
                fileType: n.fileType || "Document",
                fileUrl: n.fileUrl || "#",
                pageCount: n.pageCount || 1,
                extractedText: n.content || "",
              });
              envelope.noteMeta[created._id] = {
                workspaceId: newWs.id,
                isRichNote: Boolean(n.isRichNote),
                pinned: Boolean(n.pinned),
                favorite: Boolean(n.favorite),
                tags: Array.isArray(n.tags) ? n.tags : [n.fileType],
                updatedAt: now,
              };
            }
          }
        }

        const sumFile = zip.file("summaries.json");
        if (sumFile) {
          const sumArr = JSON.parse(await sumFile.async("text")) as WorkspaceSummaryRecord[];
          if (Array.isArray(sumArr)) {
            for (const s of sumArr) {
              envelope.summaries.unshift({
                ...s,
                id: crypto.randomUUID(),
                workspaceId: newWs.id,
                createdAt: now,
                updatedAt: now,
              });
            }
          }
        }

        const quizFile = zip.file("quizzes.json");
        if (quizFile) {
          const quizArr = JSON.parse(await quizFile.async("text")) as WorkspaceQuizRecord[];
          if (Array.isArray(quizArr)) {
            for (const q of quizArr) {
              const created = await db.createQuiz({
                userId: user.id,
                title: q.title,
                difficulty: q.difficulty || "Medium",
                questions: q.questions.map((item) => ({
                  type: item.type,
                  prompt: item.prompt,
                  options: item.options,
                  answer: item.answer,
                  ...(item.explanation ? { explanation: item.explanation } : {}),
                  ...(Array.isArray(item.matchPairs) && item.matchPairs.length > 0
                    ? { matchPairs: item.matchPairs }
                    : {}),
                })),
              });
              const importedAttempts = Array.isArray(q.attempts) ? q.attempts : [];
              if (importedAttempts.length > 0) {
                await db.updateQuiz(created._id, user.id, {
                  attempts: importedAttempts,
                });
              }
              envelope.quizMeta[created._id] = {
                workspaceId: newWs.id,
                questions: q.questions.map((item) => ({ ...item, id: crypto.randomUUID() })),
                attempts: importedAttempts,
                updatedAt: now,
              };
            }
          }
        }

        const deckFile = zip.file("flashcards.json");
        if (deckFile) {
          const deckArr = JSON.parse(await deckFile.async("text")) as WorkspaceFlashcardDeck[];
          if (Array.isArray(deckArr)) {
            for (const d of deckArr) {
              const created = await db.createFlashcardSet({
                userId: user.id,
                name: d.name,
                cards: d.cards.map((c) => ({
                  question: c.question,
                  answer: c.answer,
                  difficulty: c.difficulty || "medium",
                })),
              });
              envelope.deckMeta[created._id] = {
                workspaceId: newWs.id,
                subject: d.subject || newWs.subject,
                cards: d.cards.map((c) => ({ ...c, id: crypto.randomUUID() })),
                updatedAt: now,
              };
            }
          }
        }

        const mapFile = zip.file("mind-maps.json");
        if (mapFile) {
          const mapArr = JSON.parse(await mapFile.async("text")) as WorkspaceMindMapRecord[];
          if (Array.isArray(mapArr)) {
            for (const m of mapArr) {
              const created = await db.createMindMap({
                userId: user.id,
                title: m.title,
                nodes: m.nodes,
              });
              envelope.mindMapMeta[created._id] = {
                workspaceId: newWs.id,
                updatedAt: now,
              };
            }
          }
        }

        const taskFile = zip.file("planner.json");
        if (taskFile) {
          const taskArr = JSON.parse(await taskFile.async("text")) as WorkspacePlannerTask[];
          if (Array.isArray(taskArr)) {
            for (const t of taskArr) {
              const created = await db.createPlannerTask({
                userId: user.id,
                title: t.title,
                status: t.status === "Completed" ? "Done" : "Pending",
                scheduledTime: t.scheduledTime || "09:00 AM",
                dueDate: t.dueDate || now,
              });
              envelope.taskMeta[created._id] = {
                workspaceId: newWs.id,
                description: t.description || "",
                priority: t.priority || "Medium",
                status: t.status || "To Do",
                createdAt: now,
                updatedAt: now,
              };
            }
          }
        }

        pushHistory(envelope, {
          workspaceId: newWs.id,
          activityType: "workspace_imported",
          title: newWs.name,
          action: "Workspace imported from ZIP",
          resourceType: "overview",
        });

        await saveEnvelope(db, user, envelope);
        await db.addActivity(user.id, "Imported workspace", newWs.name);
        return NextResponse.json({ success: true, workspace: newWs }, { status: 201 });
      } catch (err) {
        return NextResponse.json(
          { success: false, message: err instanceof Error ? err.message : "Failed to import zip file." },
          { status: 400 }
        );
      }
    }

    // ------------------------------------------------------------------
    // POST /api/workspaces — Create New Workspace (Scratch OR Learning Material)
    // ------------------------------------------------------------------
    if (!wsId && method === "POST") {
      const contentType = req.headers.get("content-type") || "";
      let name = "";
      let subject = "";
      let topic = "";
      let description = "";
      let icon: WorkspaceIconKey = "book";
      let color: WorkspaceColorKey = "lavender";
      let coverImage = "";
      let materialFile: File | null = null;
      let materialText = "";
      let existingNoteIds: string[] = [];

      if (contentType.includes("multipart/form-data")) {
        const form = await req.formData();
        name = String(form.get("name") || "").trim();
        subject = String(form.get("subject") || "").trim();
        topic = String(form.get("topic") || "").trim();
        description = String(form.get("description") || "").trim();
        icon = sanitizeIcon(form.get("icon"));
        color = sanitizeColor(form.get("color"));
        coverImage = sanitizeCoverImage(form.get("coverImage"));
        materialText = String(form.get("materialText") || "").trim();
        const fileEntry = form.get("file");
        if (fileEntry instanceof File && fileEntry.size > 0) {
          if (fileEntry.size > MAX_UPLOAD_BYTES) {
            return NextResponse.json(
              { success: false, message: "Uploaded material exceeds the 15 MB limit." },
              { status: 400 }
            );
          }
          materialFile = fileEntry;
        }
        const rawNoteIds = form.get("existingNoteIds");
        if (typeof rawNoteIds === "string" && rawNoteIds.trim()) {
          try {
            const parsed = JSON.parse(rawNoteIds);
            if (Array.isArray(parsed)) {
              existingNoteIds = parsed.map(String);
            }
          } catch {
            // ignore invalid json
          }
        }
      } else {
        const body = await readJsonBody<{
          name?: string;
          subject?: string;
          topic?: string;
          description?: string;
          icon?: string;
          color?: string;
          coverImage?: string;
          materialText?: string;
          existingNoteIds?: string[];
        }>(req);
        name = (body.name || "").trim();
        subject = (body.subject || "").trim();
        topic = (body.topic || "").trim();
        description = (body.description || "").trim();
        icon = sanitizeIcon(body.icon);
        color = sanitizeColor(body.color);
        coverImage = sanitizeCoverImage(body.coverImage);
        materialText = (body.materialText || "").trim();
        if (Array.isArray(body.existingNoteIds)) {
          existingNoteIds = body.existingNoteIds.map(String);
        }
      }

      if (!name) {
        return NextResponse.json(
          { success: false, message: "Workspace name is required." },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      const workspace: WorkspaceRecord = {
        id: crypto.randomUUID(),
        userId: user.id,
        name: name.slice(0, 120),
        subject: subject.slice(0, 80),
        topic: topic.slice(0, 100),
        description: description.slice(0, 500),
        icon,
        color,
        coverImage,
        archived: false,
        lastAccessedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      envelope.workspaces.unshift(workspace);

      const createdWorkspaceNotes: WorkspaceNoteRecord[] = [];

      // Option B: Attach uploaded learning material
      if (materialFile) {
        const parsed = await extractAndAnalyzeUpload(materialFile);
        const noteTitle = parsed.suggestedTitle || materialFile.name.replace(/\.[^.]+$/, "") || `${name} Material`;
        const created = await db.createNote({
          userId: user.id,
          title: noteTitle,
          fileType: mapFileType(materialFile.type, materialFile.name),
          fileUrl: "#",
          pageCount: parsed.pageCount,
          extractedText: parsed.text,
        });
        const storedMedia = await persistUploadedMediaAsset({
          workspaceId: workspace.id,
          userId: user.id,
          noteId: created._id,
          fileName: materialFile.name,
          mimeType: parsed.mimeType,
          mediaKind: parsed.mediaKind,
          buffer: parsed.mediaBuffer,
          posterDataUrl: parsed.posterDataUrl,
        });
        if (storedMedia.fileUrl !== "#") {
          await db.updateNote(created._id, user.id, { fileUrl: storedMedia.fileUrl }).catch(() => {});
        }
        envelope.noteMeta[created._id] = {
          workspaceId: workspace.id,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: parsed.mediaTags,
          mimeType: storedMedia.mimeType,
          ...(storedMedia.posterUrl ? { posterUrl: storedMedia.posterUrl } : {}),
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "material_uploaded",
          title: created.title,
          action:
            parsed.mediaKind === "video"
              ? "Video analyzed & uploaded"
              : parsed.mediaKind === "audio"
                ? "Audio analyzed & uploaded"
                : parsed.mediaKind === "image"
                  ? "Image analyzed & uploaded"
                  : "Material uploaded",
          resourceType: "notes",
          resourceId: created._id,
        });
        createdWorkspaceNotes.push({
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          content: created.extractedText || "",
          fileType: created.fileType,
          fileUrl: storedMedia.fileUrl,
          pageCount: created.pageCount,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: parsed.mediaTags,
          mimeType: storedMedia.mimeType,
          ...(storedMedia.posterUrl ? { posterUrl: storedMedia.posterUrl } : {}),
          createdAt: created.createdAt,
          updatedAt: now,
        });
      }

      // Option B: Create initial note from pasted study text
      if (materialText) {
        const generatedTitle =
          topic
            ? `${topic} — Study Notes`
            : await generateMaterialTitleFromText(materialText, `${name} — Study Notes`);
        const created = await db.createNote({
          userId: user.id,
          title: generatedTitle,
          fileType: "Document",
          fileUrl: "#",
          pageCount: Math.max(1, Math.ceil(materialText.length / 2000)),
          extractedText: materialText.slice(0, 60_000),
        });
        const pasteTags = subject ? [subject] : [];
        envelope.noteMeta[created._id] = {
          workspaceId: workspace.id,
          isRichNote: true,
          pinned: true,
          favorite: false,
          tags: pasteTags,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "note_created",
          title: created.title,
          action: "Note created",
          resourceType: "notes",
          resourceId: created._id,
        });
        createdWorkspaceNotes.push({
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          content: created.extractedText || "",
          fileType: created.fileType,
          fileUrl: created.fileUrl,
          pageCount: created.pageCount,
          isRichNote: true,
          pinned: true,
          favorite: false,
          tags: pasteTags,
          createdAt: created.createdAt,
          updatedAt: now,
        });
      }

      // Option B: Import copies of existing user-owned notes/materials
      if (existingNoteIds.length > 0) {
        for (const nid of existingNoteIds.slice(0, 10)) {
          const source = loaded.notes.find((n) => n._id === nid && n.userId === user.id);
          if (!source) continue;
          const copied = await db.createNote({
            userId: user.id,
            title: source.title,
            fileType: source.fileType,
            fileUrl: source.fileUrl,
            pageCount: source.pageCount,
            extractedText: source.extractedText || "",
          });
          const srcMeta = envelope.noteMeta[source._id];
          envelope.noteMeta[copied._id] = {
            workspaceId: workspace.id,
            isRichNote: Boolean(srcMeta?.isRichNote),
            pinned: false,
            favorite: false,
            tags: srcMeta?.tags ? [...srcMeta.tags] : [source.fileType],
            updatedAt: now,
          };
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "material_uploaded",
            title: copied.title,
            action: "Imported learning material",
            resourceType: "notes",
            resourceId: copied._id,
          });
        }
      }

      await saveEnvelope(db, user, envelope);
      await safeAddActivity(db, user.id, "Created workspace", workspace.name);
      void notifyUserContentCreated(db, user, {
        kind: "workspace",
        title: workspace.name,
        workspaceId: workspace.id,
        resourceId: workspace.id,
      });

      if (createdWorkspaceNotes.length > 0) {
        await autoSummarizeAndAnalyzeMaterial(
          workspace,
          createdWorkspaceNotes[0],
          envelope,
          db,
          user
        );
      }

      return NextResponse.json({ success: true, workspace }, { status: 201 });
    }

    // ------------------------------------------------------------------
    // Workspace-scoped routes: verify workspace ownership strictly
    // ------------------------------------------------------------------
    const workspace = envelope.workspaces.find(
      (w) => w.id === wsId && w.userId === user.id
    );
    if (!workspace) {
      return NextResponse.json(
        { success: false, message: "Workspace not found." },
        { status: 404 }
      );
    }

    // GET /api/workspaces/:id — Full workspace detail (non-blocking lastAccessedAt update)
    if (!section && method === "GET") {
      const lastAccessedMs = workspace.lastAccessedAt
        ? new Date(workspace.lastAccessedAt).getTime()
        : 0;
      const nowMs = Date.now();
      if (!Number.isFinite(lastAccessedMs) || nowMs - lastAccessedMs > 5 * 60 * 1000) {
        workspace.lastAccessedAt = new Date(nowMs).toISOString();
        void saveEnvelope(db, user, envelope).catch(() => {});
      }
      const detail = hydrateWorkspaceData(workspace, loaded);
      return NextResponse.json({ success: true, ...detail });
    }

    // PATCH /api/workspaces/:id — Rename / Edit details / Archive / Unarchive
    if (!section && method === "PATCH") {
      const body = await readJsonBody<{
        name?: string;
        subject?: string;
        topic?: string;
        description?: string;
        icon?: string;
        color?: string;
        coverImage?: string;
        archived?: boolean;
      }>(req);

      if (body.name !== undefined) {
        const trimmed = body.name.trim();
        if (!trimmed) {
          return NextResponse.json(
            { success: false, message: "Workspace name cannot be empty." },
            { status: 400 }
          );
        }
        workspace.name = trimmed.slice(0, 120);
      }
      if (body.subject !== undefined) workspace.subject = body.subject.trim().slice(0, 80);
      if (body.topic !== undefined) workspace.topic = body.topic.trim().slice(0, 100);
      if (body.description !== undefined) {
        workspace.description = body.description.trim().slice(0, 500);
      }
      if (body.icon !== undefined) workspace.icon = sanitizeIcon(body.icon);
      if (body.color !== undefined) workspace.color = sanitizeColor(body.color);
      if (body.coverImage !== undefined) {
        workspace.coverImage = sanitizeCoverImage(body.coverImage);
      }
      if (typeof body.archived === "boolean") workspace.archived = body.archived;
      workspace.updatedAt = new Date().toISOString();

      await saveEnvelope(db, user, envelope);
      const detail = hydrateWorkspaceData(workspace, loaded);
      return NextResponse.json({ success: true, workspace, card: toCardSummary(detail) });
    }

    // DELETE /api/workspaces/:id — Safely delete workspace + ONLY its own resources
    if (!section && method === "DELETE") {
      const detail = hydrateWorkspaceData(workspace, loaded);

      // Use allSettled so an already-deleted or failing child record never blocks deleting the workspace
      await Promise.allSettled([
        ...detail.notes.map((n) => db.deleteNote(n.id, user.id)),
        ...detail.quizzes.map((q) => db.deleteQuiz(q.id, user.id)),
        ...detail.flashcardDecks.map((d) => db.deleteFlashcardSet(d.id, user.id)),
        ...detail.plannerTasks.map((t) => db.deletePlannerTask(t.id, user.id)),
        ...detail.mindMaps.map((m) => db.deleteMindMap(m.id, user.id)),
      ]);

      for (const n of detail.notes) delete envelope.noteMeta[n.id];
      for (const q of detail.quizzes) delete envelope.quizMeta[q.id];
      for (const d of detail.flashcardDecks) delete envelope.deckMeta[d.id];
      for (const t of detail.plannerTasks) delete envelope.taskMeta[t.id];
      for (const m of detail.mindMaps) delete envelope.mindMapMeta[m.id];

      envelope.summaries = envelope.summaries.filter((s) => s.workspaceId !== workspace.id);
      envelope.history = envelope.history.filter((h) => h.workspaceId !== workspace.id);
      envelope.workspaces = envelope.workspaces.filter((w) => w.id !== workspace.id);

      await saveEnvelope(db, user, envelope);
      await safeAddActivity(db, user.id, "Deleted workspace", workspace.name);
      return NextResponse.json({ success: true });
    }

    // POST /api/workspaces/:id/analyze — Analyze workspace materials before generating study assets
    if (section === "analyze" && method === "POST") {
      const detail = hydrateWorkspaceData(workspace, loaded);
      const analysis = await runWorkspaceAnalysis(workspace, detail, envelope, db, user);
      return NextResponse.json({ success: true, analysis, workspace });
    }

    // POST /api/workspaces/:id/study-pack — One-click Summary + Quiz + Flashcards grounded in a specific material
    if (section === "study-pack" && method === "POST") {
      const body = await readJsonBody<{
        noteId?: string;
        format?: SummaryFormat;
        difficulty?: "Easy" | "Medium" | "Hard";
        questionCount?: number;
        cardCount?: number;
      }>(req);

      const detail = hydrateWorkspaceData(workspace, loaded);
      let targetNoteIds: string[] | undefined;
      if (body.noteId) {
        const matchedNote = detail.notes.find((n) => n.id === body.noteId);
        if (!matchedNote) {
          return NextResponse.json(
            { success: false, message: "Material not found in this workspace." },
            { status: 404 }
          );
        }
        targetNoteIds = [matchedNote.id];
      }

      const { sourceText, sourceTitle, sourceNoteId } = resolveWorkspaceSourceContext(detail, {
        noteIds: targetNoteIds,
      });

      if (sourceText.trim().length < 20) {
        return NextResponse.json(
          {
            success: false,
            message: "This material needs at least 20 characters of readable study content to build a Study Pack.",
          },
          { status: 400 }
        );
      }

      const format = sanitizeSummaryFormat(body.format);
      const quotaBlocked = enforceQuotaCheck(user, "ai");
      if (quotaBlocked) return quotaBlocked;
      const difficulty =
        body.difficulty === "Easy" || body.difficulty === "Hard" ? body.difficulty : "Medium";
      const questionCount = Math.max(3, Math.min(8, Number(body.questionCount) || 5));
      const cardCount = Math.max(4, Math.min(12, Number(body.cardCount) || 6));

      const [summarySettled, quizSettled, cardsSettled] = await Promise.allSettled([
        callWorkspaceAiJson<{
          title?: string;
          content?: string;
          keyPoints?: string[];
          definitions?: { term: string; meaning: string }[];
          examTips?: string[];
        }>(
          `You are StudyWeb's academic summarizer. Generate a high-quality "${format}" grounded strictly in the student's provided workspace content.
Return JSON with keys:
- "title": concise meaningful title (string)
- "content": well-structured Markdown matching the "${format}" format (headings, concise bullets, explanations)
- "keyPoints": array of 4-6 crisp takeaways (string[])
- "definitions": array of 2-5 key terms ({"term": string, "meaning": string}[])
- "examTips": array of 2-3 actionable exam revision tips (string[])`,
          `Format requested: ${format}\n\nStudent Study Material:\n${sourceText}`
        ),
        callWorkspaceAiJson<{
          title?: string;
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            matchPairs?: { left: string; right: string }[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's expert university-level assessment designer. Write ${questionCount} deeply grounded, original ${difficulty}-level quiz questions from the provided study material.
Allowed question types: mcq, true_false, fill_blank, short, conceptual.
- For "mcq", write 4 distinct options and set "answer" to the exact verbatim correct option.
- For "true_false", set "options" to ["True", "False"] and "answer" to "True" or "False".
- Include a concise "explanation" on every question.
Return JSON: {"title": string, "questions": [{"type", "prompt", "options"?, "matchPairs"?, "answer", "explanation"}]}`,
          `Material:\n${sourceText}`,
          2800,
          { thinkingLevel: "medium" }
        ),
        callWorkspaceAiJson<{
          name?: string;
          cards?: { question?: string; answer?: string; difficulty?: string }[];
        }>(
          `You are StudyWeb's spaced-repetition flashcard author. Generate ${cardCount} concise, high-retention active recall flashcards strictly grounded in the provided study material.
Return JSON: {"name": string, "cards": [{"question": string, "answer": string, "difficulty": "easy" | "medium" | "hard"}]}`,
          `Material:\n${sourceText}`
        ),
      ]);

      const partialErrors: string[] = [];
      let firstErrorStatus = 502;
      const now = new Date().toISOString();

      let summary: WorkspaceSummaryRecord | null = null;
      if (summarySettled.status === "fulfilled") {
        const ai = summarySettled.value;
        if (ai.content && typeof ai.content === "string" && ai.content.trim().length >= 20) {
          summary = {
            id: crypto.randomUUID(),
            workspaceId: workspace.id,
            sourceNoteId,
            sourceTitle,
            title: (ai.title?.trim() || `${sourceTitle} — ${format}`).slice(0, 160),
            format,
            content: ai.content.trim(),
            keyPoints: Array.isArray(ai.keyPoints)
              ? ai.keyPoints.map(String).filter(Boolean).slice(0, 8)
              : [],
            definitions: Array.isArray(ai.definitions)
              ? ai.definitions
                  .filter((d) => d && typeof d.term === "string" && typeof d.meaning === "string")
                  .slice(0, 8)
              : [],
            examTips: Array.isArray(ai.examTips)
              ? ai.examTips.map(String).filter(Boolean).slice(0, 6)
              : [],
            createdAt: now,
            updatedAt: now,
          };
          envelope.summaries.unshift(summary);
        } else {
          partialErrors.push("Summary generation returned incomplete output.");
        }
      } else {
        const reason = summarySettled.reason;
        if (reason instanceof WorkspaceAiError) firstErrorStatus = reason.status;
        partialErrors.push(
          reason instanceof Error ? reason.message : "Summary generation failed."
        );
      }

      let quiz: WorkspaceQuizRecord | null = null;
      if (quizSettled.status === "fulfilled") {
        const validQuestions = normalizeAiQuizQuestions(quizSettled.value.questions, questionCount, [
          "mcq",
          "true_false",
          "fill_blank",
          "short",
          "conceptual",
        ]);
        if (validQuestions.length > 0) {
          const quizTitle = (
            quizSettled.value.title?.trim() || `${sourceTitle} — Practice Quiz`
          ).slice(0, 160);
          const createdQuiz = await db.createQuiz({
            userId: user.id,
            noteId: sourceNoteId,
            title: quizTitle,
            difficulty,
            questions: validQuestions.map((q) => ({
              type: q.type,
              prompt: q.prompt,
              options: q.options,
              matchPairs: q.matchPairs,
              answer: q.answer,
              explanation: q.explanation,
            })),
          });
          envelope.quizMeta[createdQuiz._id] = {
            workspaceId: workspace.id,
            sourceNoteId,
            questions: validQuestions,
            attempts: [],
            updatedAt: now,
          };
          quiz = {
            id: createdQuiz._id,
            workspaceId: workspace.id,
            sourceNoteId,
            title: createdQuiz.title,
            difficulty,
            questions: validQuestions,
            attempts: [],
            createdAt: createdQuiz.createdAt,
            updatedAt: now,
          };
        } else {
          partialErrors.push("Quiz generation did not produce valid questions.");
        }
      } else {
        const reason = quizSettled.reason;
        if (reason instanceof WorkspaceAiError) firstErrorStatus = reason.status;
        partialErrors.push(reason instanceof Error ? reason.message : "Quiz generation failed.");
      }

      let deck: WorkspaceFlashcardDeck | null = null;
      if (cardsSettled.status === "fulfilled") {
        const cards: WorkspaceFlashcardItem[] = (
          Array.isArray(cardsSettled.value.cards) ? cardsSettled.value.cards : []
        )
          .filter((c) => c && c.question?.trim() && c.answer?.trim())
          .map((c) => ({
            id: crypto.randomUUID(),
            question: c.question!.trim(),
            answer: c.answer!.trim(),
            difficulty:
              c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
            status: "new",
            repetitions: 0,
            intervalDays: 0,
          }));
        if (cards.length > 0) {
          const deckName = (cardsSettled.value.name?.trim() || `${sourceTitle} — Flashcards`).slice(
            0,
            160
          );
          const createdDeck = await db.createFlashcardSet({
            userId: user.id,
            noteId: sourceNoteId,
            name: deckName,
            cards: cards.map((c) => ({
              question: c.question,
              answer: c.answer,
              difficulty: c.difficulty,
            })),
          });
          envelope.deckMeta[createdDeck._id] = {
            workspaceId: workspace.id,
            sourceNoteId,
            subject: workspace.subject || workspace.topic || "",
            cards,
            updatedAt: now,
          };
          deck = {
            id: createdDeck._id,
            workspaceId: workspace.id,
            sourceNoteId,
            name: createdDeck.name,
            subject: workspace.subject || workspace.topic || "",
            cards,
            createdAt: createdDeck.createdAt,
            updatedAt: now,
          };
        } else {
          partialErrors.push("Flashcard generation did not produce valid cards.");
        }
      } else {
        const reason = cardsSettled.reason;
        if (reason instanceof WorkspaceAiError) firstErrorStatus = reason.status;
        partialErrors.push(
          reason instanceof Error ? reason.message : "Flashcard generation failed."
        );
      }

      if (!summary && !quiz && !deck) {
        return NextResponse.json(
          {
            success: false,
            message:
              partialErrors[0] ||
              "Could not generate Study Pack right now. Please retry.",
          },
          { status: firstErrorStatus }
        );
      }

      pushHistory(envelope, {
        workspaceId: workspace.id,
        activityType: "summary_generated",
        title: `${sourceTitle} Study Pack`,
        action: "Study pack generated",
        resourceType: summary ? "summaries" : quiz ? "quizzes" : "flashcards",
        resourceId: summary?.id || quiz?.id || deck?.id,
      });
      await saveEnvelope(db, user, envelope);
      await recordQuotaUsage(db, user, "ai");
      await safeAddActivity(
        db,
        user.id,
        "Generated study pack",
        `${workspace.name}: ${sourceTitle}`
      );
      void notifyUserContentCreated(db, user, {
        kind: "study_pack",
        title: sourceTitle,
        workspaceName: workspace.name,
        workspaceId: workspace.id,
        resourceId: summary?.id || quiz?.id || deck?.id,
      });

      return NextResponse.json(
        {
          success: true,
          noteId: sourceNoteId,
          noteTitle: sourceTitle,
          summary,
          quiz,
          deck,
          partialErrors: partialErrors.length > 0 ? partialErrors : undefined,
        },
        { status: 201 }
      );
    }

    // GET /api/workspaces/:id/export — Export complete study pack ZIP archive
    if (section === "export" && method === "GET") {
      const detail = hydrateWorkspaceData(workspace, loaded);
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("README.md", buildWorkspaceReadmeMarkdown(detail));
      zip.file("STUDY_GUIDE.md", buildWorkspaceStudyGuideMarkdown(detail));
      zip.file("workspace.json", JSON.stringify(detail.workspace, null, 2));
      if (detail.workspace.analysis) {
        zip.file("analysis.json", JSON.stringify(detail.workspace.analysis, null, 2));
      }
      zip.file("notes.json", JSON.stringify(detail.notes, null, 2));
      zip.file("summaries.json", JSON.stringify(detail.summaries, null, 2));
      zip.file("quizzes.json", JSON.stringify(detail.quizzes, null, 2));
      zip.file("flashcards.json", JSON.stringify(detail.flashcardDecks, null, 2));
      zip.file("mind-maps.json", JSON.stringify(detail.mindMaps, null, 2));
      zip.file("planner.json", JSON.stringify(detail.plannerTasks, null, 2));

      const zipBuf = await zip.generateAsync({ type: "nodebuffer" });
      const filename = sanitizeExportFilename(workspace.name, "zip");
      return new NextResponse(new Uint8Array(zipBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    // POST /api/workspaces/:id/duplicate — Deep-copy workspace and its learning resources
    if (section === "duplicate" && method === "POST") {
      const detail = hydrateWorkspaceData(workspace, loaded);
      const now = new Date().toISOString();
      const copyWs: WorkspaceRecord = {
        ...workspace,
        id: crypto.randomUUID(),
        name: `${workspace.name} (Copy)`.slice(0, 120),
        archived: false,
        lastAccessedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      envelope.workspaces.unshift(copyWs);

      const noteIdMap = new Map<string, string>();
      for (const n of detail.notes) {
        const created = await db.createNote({
          userId: user.id,
          title: n.title,
          fileType: n.fileType,
          fileUrl: n.fileUrl,
          pageCount: n.pageCount,
          extractedText: n.content,
        });
        noteIdMap.set(n.id, created._id);
        envelope.noteMeta[created._id] = {
          workspaceId: copyWs.id,
          isRichNote: n.isRichNote,
          pinned: n.pinned,
          favorite: n.favorite,
          tags: [...n.tags],
          updatedAt: now,
        };
      }

      for (const s of detail.summaries) {
        envelope.summaries.unshift({
          ...s,
          id: crypto.randomUUID(),
          workspaceId: copyWs.id,
          sourceNoteId: s.sourceNoteId ? noteIdMap.get(s.sourceNoteId) : undefined,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const q of detail.quizzes) {
        const created = await db.createQuiz({
          userId: user.id,
          noteId: q.sourceNoteId ? noteIdMap.get(q.sourceNoteId) : undefined,
          title: q.title,
          difficulty: q.difficulty,
          questions: q.questions.map((item) => ({
            type: item.type,
            prompt: item.prompt,
            options: item.options,
            answer: item.answer,
          })),
        });
        envelope.quizMeta[created._id] = {
          workspaceId: copyWs.id,
          sourceNoteId: q.sourceNoteId ? noteIdMap.get(q.sourceNoteId) : undefined,
          questions: q.questions.map((item) => ({ ...item, id: crypto.randomUUID() })),
          attempts: [],
          updatedAt: now,
        };
      }

      for (const d of detail.flashcardDecks) {
        const created = await db.createFlashcardSet({
          userId: user.id,
          noteId: d.sourceNoteId ? noteIdMap.get(d.sourceNoteId) : undefined,
          name: d.name,
          cards: d.cards.map((c) => ({
            question: c.question,
            answer: c.answer,
            difficulty: c.difficulty,
          })),
        });
        envelope.deckMeta[created._id] = {
          workspaceId: copyWs.id,
          sourceNoteId: d.sourceNoteId ? noteIdMap.get(d.sourceNoteId) : undefined,
          subject: d.subject,
          cards: d.cards.map((c) => ({
            ...c,
            id: crypto.randomUUID(),
            status: "new",
            repetitions: 0,
            intervalDays: 0,
            lastReviewedAt: undefined,
            nextReviewAt: undefined,
          })),
          updatedAt: now,
        };
      }

      for (const t of detail.plannerTasks) {
        const created = await db.createPlannerTask({
          userId: user.id,
          title: t.title,
          status: "Pending",
          scheduledTime: t.scheduledTime,
          dueDate: t.dueDate,
        });
        envelope.taskMeta[created._id] = {
          workspaceId: copyWs.id,
          description: t.description,
          priority: t.priority,
          status: "To Do",
          createdAt: now,
          updatedAt: now,
        };
      }

      for (const m of detail.mindMaps) {
        const created = await db.createMindMap({
          userId: user.id,
          noteId: m.sourceNoteId ? noteIdMap.get(m.sourceNoteId) : undefined,
          title: m.title,
          nodes: m.nodes,
        });
        envelope.mindMapMeta[created._id] = {
          workspaceId: copyWs.id,
          sourceNoteId: m.sourceNoteId ? noteIdMap.get(m.sourceNoteId) : undefined,
          updatedAt: now,
        };
      }

      await saveEnvelope(db, user, envelope);
      const refreshed = await loadAndSyncEnvelope(db, user);
      const copyDetail = hydrateWorkspaceData(copyWs, refreshed);
      return NextResponse.json(
        { success: true, workspace: copyWs, card: toCardSummary(copyDetail) },
        { status: 201 }
      );
    }

    // ------------------------------------------------------------------
    // SECTION: NOTES & UPLOADED MATERIALS (/api/workspaces/:id/notes)
    // ------------------------------------------------------------------
    if (section === "notes") {
      // POST /api/workspaces/:id/notes/url — Fetch, safely validate, analyze YouTube/video/image/PDF/article URL & auto-summarize
      if (itemId === "url" && method === "POST") {
        const body = await readJsonBody<{ url?: string; title?: string }>(req);
        const urlStr = (body.url || "").trim();
        const urlCheck = validateSafePublicUrl(urlStr);
        if (!urlCheck.ok) {
          return NextResponse.json(
            { success: false, message: urlCheck.reason },
            { status: 400 }
          );
        }

        // Dedicated NotebookLM-style YouTube pipeline (supports watch, youtu.be, shorts, live, embed links)
        const yt = parseYouTubeUrl(urlCheck.url.toString());
        if (yt) {
          let oembedTitle = "";
          let author = "";
          let shortDescription = "";
          let lengthSeconds: number | undefined;
          let transcript = "";
          let thumbnailBuffer: Buffer | null = null;
          let thumbnailMime = "image/jpeg";
          let player: YouTubePlayerMetadata | null = null;

          try {
            const oembedRes = await fetch(yt.oembedUrl, {
              headers: { "User-Agent": "Mozilla/5.0 (compatible; StudyWeb/1.0)" },
              signal: AbortSignal.timeout(10_000),
            });
            if (oembedRes.ok) {
              const oj = (await oembedRes.json().catch(() => null)) as {
                title?: unknown;
                author_name?: unknown;
              } | null;
              if (typeof oj?.title === "string") oembedTitle = oj.title.trim();
              if (typeof oj?.author_name === "string") author = oj.author_name.trim();
            }
          } catch {
            // Continue with watch page / Innertube / Gemini analysis
          }

          try {
            const watchRes = await fetch(yt.canonicalUrl, {
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
              },
              signal: AbortSignal.timeout(12_000),
            });
            if (watchRes.ok) {
              const watchHtml = await watchRes.text();
              player = parseYouTubePlayerPayload(watchHtml);
            }
          } catch {
            // Continue to Innertube fallback
          }

          // Fallback to YouTube Innertube player API when watch HTML is blocked or lacks caption tracks
          if (!player || player.captionTracks.length === 0) {
            for (const clientCfg of buildYouTubeInnertubePayloads(yt.videoId)) {
              try {
                const itRes = await fetch(
                  "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      "User-Agent": clientCfg.userAgent,
                      "Accept-Language": "en-US,en;q=0.9",
                    },
                    body: JSON.stringify(clientCfg.body),
                    signal: AbortSignal.timeout(10_000),
                  }
                );
                if (itRes.ok) {
                  const itJson = await itRes.json().catch(() => null);
                  const parsedIt = parseYouTubeInnertubePlayerJson(itJson);
                  if (parsedIt) {
                    if (!player) {
                      player = parsedIt;
                    } else {
                      player = {
                        title: player.title || parsedIt.title,
                        author: player.author || parsedIt.author,
                        shortDescription: player.shortDescription || parsedIt.shortDescription,
                        keywords: player.keywords || parsedIt.keywords,
                        lengthSeconds: player.lengthSeconds || parsedIt.lengthSeconds,
                        captionTracks:
                          player.captionTracks.length > 0
                            ? player.captionTracks
                            : parsedIt.captionTracks,
                      };
                    }
                    if (player.captionTracks.length > 0) break;
                  }
                }
              } catch {
                // Try next Innertube client profile
              }
            }
          }

          // Optional YouTube Data API v3 enrichment if configured
          const ytApiKey = process.env.YOUTUBE_API_KEY?.trim();
          if (ytApiKey && (!shortDescription || !oembedTitle)) {
            try {
              const ytApiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(yt.videoId)}&key=${encodeURIComponent(ytApiKey)}`;
              const apiRes = await fetch(ytApiUrl, { signal: AbortSignal.timeout(8_000) });
              if (apiRes.ok) {
                const apiJson = (await apiRes.json().catch(() => null)) as {
                  items?: Array<{
                    snippet?: { title?: string; channelTitle?: string; description?: string };
                  }>;
                } | null;
                const snippet = apiJson?.items?.[0]?.snippet;
                if (snippet) {
                  if (!oembedTitle && snippet.title) oembedTitle = snippet.title.trim();
                  if (!author && snippet.channelTitle) author = snippet.channelTitle.trim();
                  if (!shortDescription && snippet.description) {
                    shortDescription = snippet.description.trim();
                  }
                }
              }
            } catch {
              // Non-fatal optional YouTube Data API lookup
            }
          }

          if (player) {
            if (!oembedTitle && player.title) oembedTitle = player.title;
            if (!author && player.author) author = player.author;
            if (!shortDescription && player.shortDescription) {
              shortDescription = player.shortDescription;
            }
            if (player.lengthSeconds) lengthSeconds = player.lengthSeconds;

            const track =
              player.captionTracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ||
              player.captionTracks.find((t) => t.languageCode.startsWith("en")) ||
              player.captionTracks[0];
            if (track && validateSafePublicUrl(track.baseUrl).ok) {
              try {
                const capRes = await fetch(track.baseUrl, {
                  signal: AbortSignal.timeout(10_000),
                });
                if (capRes.ok) {
                  const rawCap = await capRes.text();
                  transcript =
                    parseYouTubeTimestampedTranscript(rawCap) ||
                    parseYouTubeTranscriptPayload(rawCap);
                }
              } catch {
                // Continue without timedtext captions
              }
            }
          }

          for (const thumbUrl of yt.thumbnailUrls) {
            if (!validateSafePublicUrl(thumbUrl).ok) continue;
            try {
              const thumbRes = await fetch(thumbUrl, {
                signal: AbortSignal.timeout(10_000),
              });
              if (thumbRes.ok) {
                const buf = Buffer.from(await thumbRes.arrayBuffer());
                if (buf.length > 500 && buf.length <= MAX_UPLOAD_BYTES) {
                  thumbnailBuffer = buf;
                  thumbnailMime = inferImageMimeType(
                    thumbRes.headers.get("content-type") || "",
                    thumbUrl
                  );
                  break;
                }
              }
            } catch {
              // Try next thumbnail resolution
            }
          }

          const ytAnalysis = await analyzeYouTubeVideoWithAi({
            videoUrl: yt.canonicalUrl,
            videoId: yt.videoId,
            oembedTitle: oembedTitle || undefined,
            author: author || undefined,
            shortDescription: shortDescription || undefined,
            transcript: transcript || undefined,
            thumbnailBuffer,
            thumbnailMime,
          });

          if (!ytAnalysis) {
            const detail = getLastStudyAiError();
            throw new WorkspaceAiError(
              502,
              detail
                ? `Could not analyze YouTube video (${detail}). Please retry.`
                : "Could not analyze that YouTube link right now. Please retry."
            );
          }

          const chapters = extractYouTubeChaptersFromDescription(shortDescription);
          const fullTranscript = transcript || ytAnalysis.generatedTranscript || "";
          const noteTitle = body.title?.trim() || ytAnalysis.suggestedTitle;
          const extractedText = formatNotebookYouTubeSource({
            canonicalUrl: yt.canonicalUrl,
            originalTitle: oembedTitle || undefined,
            author: author || undefined,
            lengthSeconds,
            chapters,
            sourceGuide: ytAnalysis.sourceGuide,
            shortDescription: shortDescription || undefined,
            timestampedTranscript: fullTranscript || undefined,
          });
          const tags = ["YouTube", "Video", "Web Link"];

          const created = await db.createNote({
            userId: user.id,
            title: noteTitle,
            fileType: "Document",
            fileUrl: yt.canonicalUrl,
            pageCount: Math.max(1, Math.ceil(extractedText.length / 2200)),
            extractedText,
          });

          const now = new Date().toISOString();
          envelope.noteMeta[created._id] = {
            workspaceId: workspace.id,
            isRichNote: false,
            pinned: false,
            favorite: false,
            tags,
            updatedAt: now,
          };
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "material_uploaded",
            title: created.title,
            action: "YouTube video analyzed & saved",
            resourceType: "overview",
            resourceId: created._id,
          });
          await saveEnvelope(db, user, envelope);
          await safeAddActivity(
            db,
            user.id,
            "Analyzed YouTube video",
            `${workspace.name}: ${created.title}`
          );

          const note: WorkspaceNoteRecord = {
            id: created._id,
            workspaceId: workspace.id,
            title: created.title,
            content: created.extractedText || "",
            fileType: created.fileType,
            fileUrl: created.fileUrl,
            pageCount: created.pageCount,
            isRichNote: false,
            pinned: false,
            favorite: false,
            tags,
            createdAt: created.createdAt,
            updatedAt: now,
          };

          const { analysis, summary } = await autoSummarizeAndAnalyzeMaterial(
            workspace,
            note,
            envelope,
            db,
            user
          );

          return NextResponse.json({ success: true, note, analysis, summary }, { status: 201 });
        }

        let resp: Response | null = null;
        let fetchErrorMsg = "";
        try {
          resp = await fetch(urlCheck.url.toString(), {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              Accept: "image/*,video/*,application/pdf,text/html,text/plain,*/*;q=0.8",
              "Accept-Language": "en-US,en;q=0.9",
            },
            redirect: "follow",
            signal: AbortSignal.timeout(25_000),
          });
        } catch (err) {
          fetchErrorMsg = err instanceof Error ? err.message : "network error";
        }

        const finalUrlStr = resp?.url || urlCheck.url.toString();
        const finalCheck = validateSafePublicUrl(finalUrlStr);
        if (!finalCheck.ok) {
          return NextResponse.json(
            { success: false, message: finalCheck.reason },
            { status: 400 }
          );
        }

        let siteTitle = body.title?.trim() || deriveTitleFromUrl(finalCheck.url);
        let extractedText = "";
        let pageCount = 1;
        let fileType = "Document";
        let tags: string[] = ["Web Link"];

        // NotebookLM-style Gemini url_context fallback if direct HTTP fetch failed or was blocked
        if (!resp || !resp.ok) {
          if (isStudyAiConfigured()) {
            const aiExtracted = await extractWebUrlWithGemini({
              url: finalUrlStr,
              fallbackTitle: siteTitle,
            });
            if (aiExtracted) {
              if (!body.title?.trim()) {
                siteTitle = aiExtracted.suggestedTitle;
              }
              extractedText = formatNotebookWebSource({
                finalUrl: finalUrlStr,
                title: siteTitle,
                sourceGuide: aiExtracted.sourceGuide,
                extractedContent: aiExtracted.extractedContent,
              });
              pageCount = Math.max(1, Math.ceil(extractedText.length / 2500));
            }
          }

          if (!extractedText) {
            return NextResponse.json(
              {
                success: false,
                message: resp
                  ? `Could not fetch that link (HTTP ${resp.status}). Make sure the link is publicly accessible.`
                  : `Could not reach that link (${fetchErrorMsg || "network error"}). Please check the URL and try again.`,
              },
              { status: 502 }
            );
          }
        } else {
          const contentLengthHeader = Number(resp.headers.get("content-length") || "0");
          if (contentLengthHeader > MAX_UPLOAD_BYTES) {
            return NextResponse.json(
              { success: false, message: "Linked file exceeds the 15 MB limit." },
              { status: 400 }
            );
          }

          const contentType = resp.headers.get("content-type") || "";
          const mediaKind = classifyRemoteMedia(contentType, finalCheck.url.pathname);

          if (mediaKind === "image") {
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
              return NextResponse.json(
                { success: false, message: "Linked image is empty or exceeds the 15 MB limit." },
                { status: 400 }
              );
            }
            const mime = inferImageMimeType(contentType, finalUrlStr);
            const fileName = finalCheck.url.pathname.split("/").pop() || "linked-image.png";
            const analyzed = await analyzeMediaMaterialWithAi({
              buffer: buf,
              mimeType: mime,
              fileName,
              mediaKind: "image",
            });
            if (!analyzed) {
              const detail = getLastStudyAiError();
              throw new WorkspaceAiError(
                502,
                detail
                  ? `Could not visually analyze linked image (${detail}). Please retry.`
                  : "Could not visually analyze the linked image. Please ensure the URL points directly to a clear image."
              );
            }
            if (!body.title?.trim()) {
              siteTitle = analyzed.suggestedTitle;
            }
            extractedText = `Source Image URL: ${finalUrlStr}\n\n${analyzed.content}`;
            fileType = "Image";
            tags = ["Image", "Image Link", "Web Link"];
          } else if (mediaKind === "video") {
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
              return NextResponse.json(
                { success: false, message: "Linked video is empty or exceeds the 15 MB limit." },
                { status: 400 }
              );
            }
            const mime = inferVideoMimeType(contentType, finalUrlStr);
            const fileName = finalCheck.url.pathname.split("/").pop() || "linked-video.mp4";
            const videoFile = new File([buf], fileName, { type: mime });
            const parsed = await extractAndAnalyzeUpload(videoFile);
            if (!body.title?.trim()) {
              siteTitle = parsed.suggestedTitle;
            }
            extractedText = `Source Video URL: ${finalUrlStr}\n\n${parsed.text}`;
            pageCount = parsed.pageCount;
            fileType = "Document";
            tags = ["Video", "Web Link"];
          } else if (mediaKind === "pdf") {
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
              return NextResponse.json(
                { success: false, message: "Linked PDF is empty or exceeds the 15 MB limit." },
                { status: 400 }
              );
            }
            const fileName = finalCheck.url.pathname.split("/").pop() || "linked-document.pdf";
            const pdfFile = new File([buf], fileName, { type: "application/pdf" });
            const parsed = await extractAndAnalyzeUpload(pdfFile);
            if (!body.title?.trim()) {
              siteTitle = parsed.suggestedTitle;
            }
            extractedText = `Source PDF URL: ${finalUrlStr}\n\n${parsed.text}`;
            pageCount = parsed.pageCount;
            fileType = "PDF";
            tags = ["PDF", "PDF Link", "Web Link"];
          } else if (mediaKind === "text") {
            const rawText = (await resp.text()).trim();
            if (rawText.length < 20) {
              return NextResponse.json(
                { success: false, message: "That link returned too little readable text to analyze." },
                { status: 422 }
              );
            }
            const cleanText = rawText.slice(0, 45_000);
            if (!body.title?.trim()) {
              siteTitle = await generateMaterialTitleFromText(cleanText, siteTitle);
            }
            const guideRes = await generateWebSourceGuideWithAi({
              url: finalUrlStr,
              title: siteTitle,
              extractedContent: cleanText,
            });
            if (guideRes && !body.title?.trim()) {
              siteTitle = guideRes.suggestedTitle;
            }
            extractedText = formatNotebookWebSource({
              finalUrl: finalUrlStr,
              title: siteTitle,
              sourceGuide: guideRes?.sourceGuide,
              extractedContent: cleanText,
            });
            pageCount = Math.max(1, Math.ceil(extractedText.length / 2500));
          } else if (mediaKind === "html") {
            const html = await resp.text();
            const article = extractReadableArticleFromHtml(html, finalUrlStr);
            if (!body.title?.trim() && article.title) {
              siteTitle = article.title;
            }

            const ogImage = extractMetaImageFromHtml(html, finalCheck.url);
            let ogImageAnalysis = "";
            if (ogImage && article.contentText.length < 400) {
              try {
                const imgResp = await fetch(ogImage, {
                  headers: { "User-Agent": "Mozilla/5.0 (compatible; StudyWeb/1.0)" },
                  redirect: "follow",
                  signal: AbortSignal.timeout(20_000),
                });
                if (imgResp.ok && validateSafePublicUrl(imgResp.url || ogImage).ok) {
                  const imgMime = inferImageMimeType(imgResp.headers.get("content-type") || "", ogImage);
                  const imgBuf = Buffer.from(await imgResp.arrayBuffer());
                  if (imgBuf.length > 0 && imgBuf.length <= MAX_UPLOAD_BYTES) {
                    const analyzed = await analyzeMediaMaterialWithAi({
                      buffer: imgBuf,
                      mimeType: imgMime,
                      fileName: `${siteTitle}.png`,
                      mediaKind: "image",
                    });
                    if (analyzed) {
                      ogImageAnalysis = analyzed.content;
                      if (!body.title?.trim() && siteTitle === finalCheck.url.hostname) {
                        siteTitle = analyzed.suggestedTitle;
                      }
                      fileType = "Image";
                      tags = ["Image", "Image Link", "Web Link"];
                    }
                  }
                }
              } catch {
                // Keep page text fallback if image fetch fails
              }
            }

            // If HTML was a JS-rendered SPA shell or nearly empty, let Gemini url_context read the URL like NotebookLM
            if ((article.isLikelySpaShell || article.contentText.length < 180) && !ogImageAnalysis && isStudyAiConfigured()) {
              const aiExtracted = await extractWebUrlWithGemini({
                url: finalUrlStr,
                fallbackTitle: siteTitle,
              });
              if (aiExtracted) {
                if (!body.title?.trim()) {
                  siteTitle = aiExtracted.suggestedTitle;
                }
                extractedText = formatNotebookWebSource({
                  finalUrl: finalUrlStr,
                  title: siteTitle,
                  siteName: article.siteName,
                  byline: article.byline,
                  publishedTime: article.publishedTime,
                  sourceGuide: aiExtracted.sourceGuide,
                  extractedContent: aiExtracted.extractedContent,
                });
                pageCount = Math.max(1, Math.ceil(extractedText.length / 2500));
              }
            }

            if (!extractedText) {
              if (article.contentText.length >= 80 || ogImageAnalysis) {
                const guideRes =
                  article.contentText.length >= 160
                    ? await generateWebSourceGuideWithAi({
                        url: finalUrlStr,
                        title: siteTitle,
                        extractedContent: article.contentText,
                      })
                    : null;
                if (guideRes && !body.title?.trim() && siteTitle === finalCheck.url.hostname) {
                  siteTitle = guideRes.suggestedTitle;
                } else if (!body.title?.trim() && siteTitle === finalCheck.url.hostname && article.contentText.length >= 80) {
                  siteTitle = await generateMaterialTitleFromText(article.contentText, siteTitle);
                }

                extractedText = formatNotebookWebSource({
                  finalUrl: finalUrlStr,
                  title: siteTitle,
                  siteName: article.siteName,
                  byline: article.byline,
                  publishedTime: article.publishedTime,
                  sourceGuide: guideRes?.sourceGuide,
                  visualAnalysis: ogImageAnalysis || undefined,
                  extractedContent: article.contentText || undefined,
                });
                pageCount = Math.max(1, Math.ceil(extractedText.length / 2500));
              } else {
                return NextResponse.json(
                  {
                    success: false,
                    message:
                      "This web link did not expose readable text or an analyzable image (it may require login or block automated access). Try pasting the direct image URL or uploading the file directly.",
                  },
                  { status: 422 }
                );
              }
            }
          } else {
            return NextResponse.json(
              {
                success: false,
                message:
                  "Unsupported link content type. Paste a YouTube link, direct image/video link, PDF link, or public article URL.",
              },
              { status: 400 }
            );
          }
        }

        const created = await db.createNote({
          userId: user.id,
          title: siteTitle,
          fileType,
          fileUrl: finalUrlStr,
          pageCount,
          extractedText,
        });

        const now = new Date().toISOString();
        envelope.noteMeta[created._id] = {
          workspaceId: workspace.id,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "material_uploaded",
          title: created.title,
          action: tags.includes("Video")
            ? "Linked video analyzed & saved"
            : fileType === "Image"
              ? "Linked image analyzed & saved"
              : "URL link analyzed & saved",
          resourceType: "overview",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await safeAddActivity(db, user.id, "Analyzed web link", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "note",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const note: WorkspaceNoteRecord = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          content: created.extractedText || "",
          fileType: created.fileType,
          fileUrl: created.fileUrl,
          pageCount: created.pageCount,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags,
          createdAt: created.createdAt,
          updatedAt: now,
        };

        const { analysis, summary } = await autoSummarizeAndAnalyzeMaterial(
          workspace,
          note,
          envelope,
          db,
          user
        );

        return NextResponse.json({ success: true, note, analysis, summary }, { status: 201 });
      }

      // POST /api/workspaces/:id/notes/upload — Upload learning material to workspace, analyze, auto-name & auto-summarize
      if (itemId === "upload" && method === "POST") {
        const form = await req.formData();
        const file = form.get("file");
        const customTitle = form.get("title");
        if (!(file instanceof File) || file.size === 0) {
          return NextResponse.json(
            { success: false, message: "Please select a file to upload." },
            { status: 400 }
          );
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            { success: false, message: "File exceeds the 15 MB upload limit." },
            { status: 400 }
          );
        }
        const parsed = await extractAndAnalyzeUpload(file);
        const title =
          typeof customTitle === "string" && customTitle.trim()
            ? customTitle.trim()
            : parsed.suggestedTitle;
        const created = await db.createNote({
          userId: user.id,
          title,
          fileType: mapFileType(file.type, file.name),
          fileUrl: "#",
          pageCount: parsed.pageCount,
          extractedText: parsed.text,
        });
        const storedMedia = await persistUploadedMediaAsset({
          workspaceId: workspace.id,
          userId: user.id,
          noteId: created._id,
          fileName: file.name,
          mimeType: parsed.mimeType,
          mediaKind: parsed.mediaKind,
          buffer: parsed.mediaBuffer,
          posterDataUrl: parsed.posterDataUrl,
        });
        if (storedMedia.fileUrl !== "#") {
          await db.updateNote(created._id, user.id, { fileUrl: storedMedia.fileUrl }).catch(() => {});
        }
        const now = new Date().toISOString();
        envelope.noteMeta[created._id] = {
          workspaceId: workspace.id,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: parsed.mediaTags,
          mimeType: storedMedia.mimeType,
          ...(storedMedia.posterUrl ? { posterUrl: storedMedia.posterUrl } : {}),
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "material_uploaded",
          title: created.title,
          action:
            parsed.mediaKind === "video"
              ? "Video analyzed & uploaded"
              : parsed.mediaKind === "audio"
                ? "Audio analyzed & uploaded"
                : parsed.mediaKind === "image"
                  ? "Image analyzed & uploaded"
                  : "Material analyzed & uploaded",
          resourceType: "overview",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await safeAddActivity(db, user.id, "Uploaded material", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "note",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const note: WorkspaceNoteRecord = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          content: created.extractedText || "",
          fileType: created.fileType,
          fileUrl: storedMedia.fileUrl,
          pageCount: created.pageCount,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: parsed.mediaTags,
          mimeType: storedMedia.mimeType,
          ...(storedMedia.posterUrl ? { posterUrl: storedMedia.posterUrl } : {}),
          createdAt: created.createdAt,
          updatedAt: now,
        };

        const { analysis, summary } = await autoSummarizeAndAnalyzeMaterial(
          workspace,
          note,
          envelope,
          db,
          user
        );

        return NextResponse.json({ success: true, note, analysis, summary }, { status: 201 });
      }

      // POST /api/workspaces/:id/notes — Create rich study note (and analyze pasted study notes)
      if (!itemId && method === "POST") {
        const body = await readJsonBody<{
          title?: string;
          content?: string;
          tags?: string[];
          pinned?: boolean;
          favorite?: boolean;
        }>(req);
        const content = (body.content || "").slice(0, 120_000);
        const isStarterTemplate = content.startsWith("# Key Takeaways\n\n- Start capturing");
        let title = (body.title || "").trim().slice(0, 160);
        if (!title) {
          title =
            !isStarterTemplate && content.trim().length >= 30
              ? await generateMaterialTitleFromText(content, `${workspace.name} Study Notes`)
              : "Untitled Note";
        }
        const tags = Array.isArray(body.tags)
          ? [...new Set(body.tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 12)
          : [];

        const created = await db.createNote({
          userId: user.id,
          title,
          fileType: "Document",
          fileUrl: "#",
          pageCount: Math.max(1, Math.ceil(content.length / 2000)),
          extractedText: content,
        });
        const now = new Date().toISOString();
        envelope.noteMeta[created._id] = {
          workspaceId: workspace.id,
          isRichNote: true,
          pinned: Boolean(body.pinned),
          favorite: Boolean(body.favorite),
          tags,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "note_created",
          title: created.title,
          action: "Note created",
          resourceType: "notes",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await safeAddActivity(db, user.id, "Created note", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "note",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const note: WorkspaceNoteRecord = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          content: created.extractedText || "",
          fileType: created.fileType,
          fileUrl: created.fileUrl,
          pageCount: created.pageCount,
          isRichNote: true,
          pinned: Boolean(body.pinned),
          favorite: Boolean(body.favorite),
          tags,
          createdAt: created.createdAt,
          updatedAt: now,
        };

        if (!isStarterTemplate && content.trim().length >= 30) {
          const { analysis, summary } = await autoSummarizeAndAnalyzeMaterial(
            workspace,
            note,
            envelope,
            db,
            user
          );
          return NextResponse.json({ success: true, note, analysis, summary }, { status: 201 });
        }

        return NextResponse.json({ success: true, note }, { status: 201 });
      }

      // PATCH /api/workspaces/:id/notes/:noteId — Edit / auto-save / rename / pin / favorite / tags
      if (itemId && method === "PATCH") {
        const meta = envelope.noteMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Note not found." }, { status: 404 });
        }
        const existing = await db.getNote(itemId, user.id);
        if (!existing) {
          return NextResponse.json({ success: false, message: "Note not found." }, { status: 404 });
        }
        const body = await readJsonBody<{
          title?: string;
          content?: string;
          pinned?: boolean;
          favorite?: boolean;
          tags?: string[];
          highlights?: WorkspaceMaterialHighlight[];
          recordHistory?: boolean;
        }>(req);

        const nextTitle =
          body.title !== undefined && body.title.trim()
            ? body.title.trim().slice(0, 160)
            : existing.title;
        const titleChanged = nextTitle !== existing.title;
        const contentChanged = body.content !== undefined;
        const nextContent = contentChanged
          ? body.content!.slice(0, 120_000)
          : existing.extractedText || "";
        const nextPageCount = contentChanged
          ? Math.max(1, Math.ceil(nextContent.length / 2000))
          : existing.pageCount || Math.max(1, Math.ceil(nextContent.length / 2000));

        const updated =
          (await db.updateNote(itemId, user.id, {
            title: nextTitle,
            extractedText: nextContent,
            pageCount: nextPageCount,
          })) || existing;

        const now = new Date().toISOString();
        meta.updatedAt = now;
        if (typeof body.pinned === "boolean") meta.pinned = body.pinned;
        if (typeof body.favorite === "boolean") meta.favorite = body.favorite;
        if (Array.isArray(body.tags)) {
          meta.tags = [
            ...new Set(body.tags.map((t) => String(t).trim()).filter(Boolean)),
          ].slice(0, 12);
        }
        if (Array.isArray(body.highlights)) {
          meta.highlights = sanitizeHighlights(body.highlights);
        }

        if (titleChanged) {
          for (const summary of envelope.summaries) {
            if (summary.workspaceId === workspace.id && summary.sourceNoteId === itemId) {
              summary.sourceTitle = nextTitle;
              summary.updatedAt = now;
            }
          }
        }

        // Avoid spamming history on rapid keystrokes — only record if explicitly requested or >3 min since last edit entry for this note
        const recentEdit = envelope.history.find(
          (h) =>
            h.workspaceId === workspace.id &&
            h.activityType === "note_edited" &&
            h.resourceId === itemId &&
            Date.now() - new Date(h.createdAt).getTime() < 3 * 60 * 1000
        );
        if (titleChanged && body.recordHistory !== false) {
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "material_renamed",
            title: nextTitle,
            action: "Material renamed",
            resourceType: "notes",
            resourceId: itemId,
          });
        } else if (body.recordHistory !== false && !recentEdit && contentChanged) {
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "note_edited",
            title: nextTitle,
            action: "Note edited",
            resourceType: "notes",
            resourceId: itemId,
          });
        } else {
          workspace.updatedAt = now;
        }
        await saveEnvelope(db, user, envelope);

        const note: WorkspaceNoteRecord = {
          id: updated._id,
          workspaceId: workspace.id,
          title: updated.title,
          content: updated.extractedText || "",
          fileType: updated.fileType,
          fileUrl: updated.fileUrl,
          pageCount: updated.pageCount,
          isRichNote: meta.isRichNote,
          pinned: meta.pinned,
          favorite: meta.favorite,
          tags: meta.tags,
          ...(meta.mimeType ? { mimeType: meta.mimeType } : {}),
          ...(meta.posterUrl ? { posterUrl: meta.posterUrl } : {}),
          highlights: Array.isArray(meta.highlights) ? meta.highlights : [],
          createdAt: updated.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, note });
      }

      // DELETE /api/workspaces/:id/notes/:noteId
      if (itemId && method === "DELETE") {
        const meta = envelope.noteMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Note not found." }, { status: 404 });
        }
        await db.deleteNote(itemId, user.id);
        await deleteDiskMediaAsset(itemId);
        delete envelope.noteMeta[itemId];
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SECTION: AUDIO LECTURE RECORDER (/api/workspaces/:id/lectures/process)
    // ------------------------------------------------------------------
    if (section === "lectures" && itemId === "process" && method === "POST") {
      const form = await req.formData().catch(() => null);
      if (!form) {
        return NextResponse.json(
          { success: false, message: "Invalid lecture upload payload." },
          { status: 400 }
        );
      }

      const audio = form.get("audio");
      const customTitle = String(form.get("title") || "").trim().slice(0, 140);
      const clientTranscript = String(form.get("transcript") || "").trim().slice(0, 60_000);
      const rawDuration = Number(form.get("durationSeconds") || 0);
      const durationSeconds =
        Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 0;
      const generateAiNotes = String(form.get("generateAiNotes") || "true") !== "false";

      const hasAudio = audio instanceof File && audio.size > 0;
      if (!hasAudio && clientTranscript.length < 10) {
        return NextResponse.json(
          {
            success: false,
            message: "Record audio or capture a transcript before saving the lecture.",
          },
          { status: 400 }
        );
      }
      if (hasAudio && audio.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { success: false, message: "Audio recording exceeds the 15 MB limit." },
          { status: 400 }
        );
      }

      if (generateAiNotes) {
        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;
      }

      const now = new Date().toISOString();
      const baseTitle =
        customTitle ||
        `Lecture Recording (${new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })})`;

      let audioBuffer: Buffer | undefined;
      let audioMime = "audio/webm";
      let audioFileName = "lecture-recording.webm";
      let serverTranscript = "";

      if (hasAudio) {
        audioBuffer = Buffer.from(await audio.arrayBuffer());
        audioMime = inferAudioMimeType(audio.type, audio.name) || audio.type || "audio/webm";
        audioFileName = audio.name || "lecture-recording.webm";
        if (isStudyAiConfigured()) {
          try {
            serverTranscript = (
              await transcribeAudioWithAi({
                buffer: audioBuffer,
                mimeType: audioMime,
                fileName: audioFileName,
              })
            ).trim();
          } catch {
            serverTranscript = "";
          }
        }
      }

      const finalTranscript =
        serverTranscript.length >= clientTranscript.length
          ? serverTranscript
          : clientTranscript;

      let audioNote: WorkspaceNoteRecord | null = null;
      if (hasAudio && audioBuffer) {
        const createdAudio = await db.createNote({
          userId: user.id,
          title: baseTitle,
          fileType: mapFileType(audioMime, audioFileName),
          fileUrl: "#",
          pageCount: 1,
          extractedText:
            finalTranscript ||
            `Recorded audio lecture "${baseTitle}". Listen directly inside Study Desk and add notes or exam timestamps.`,
        });
        const storedMedia = await persistUploadedMediaAsset({
          workspaceId: workspace.id,
          userId: user.id,
          noteId: createdAudio._id,
          fileName: audioFileName,
          mimeType: audioMime,
          mediaKind: "audio",
          buffer: audioBuffer,
        });
        if (storedMedia.fileUrl !== "#") {
          await db.updateNote(createdAudio._id, user.id, { fileUrl: storedMedia.fileUrl }).catch(() => {});
        }
        envelope.noteMeta[createdAudio._id] = {
          workspaceId: workspace.id,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: ["Audio", "Lecture"],
          mimeType: storedMedia.mimeType,
          updatedAt: now,
        };
        audioNote = {
          id: createdAudio._id,
          workspaceId: workspace.id,
          title: createdAudio.title,
          content: createdAudio.extractedText || "",
          fileType: createdAudio.fileType,
          fileUrl: storedMedia.fileUrl,
          pageCount: createdAudio.pageCount,
          isRichNote: false,
          pinned: false,
          favorite: false,
          tags: ["Audio", "Lecture"],
          mimeType: storedMedia.mimeType,
          highlights: [],
          createdAt: createdAudio.createdAt,
          updatedAt: now,
        };
      }

      let lectureNote: WorkspaceNoteRecord | null = null;
      let aiGenerated = false;
      let aiNotice: string | undefined;
      let updatedUsage = getUserQuotaUsage(user);

      if (generateAiNotes) {
        if (finalTranscript.length < 15) {
          aiNotice =
            "Recording saved! Not enough speech text was detected to build AI lecture notes—add key points manually in Study Desk.";
        } else if (!isStudyAiConfigured()) {
          aiNotice =
            "Recording and transcript saved! Server AI key is not configured, so structured notes were saved as a clean transcript note.";
          const fallbackMd = buildLectureNoteMarkdown({
            title: `${baseTitle} — Notes`,
            transcript: finalTranscript,
            durationSeconds,
          });
          const createdDoc = await db.createNote({
            userId: user.id,
            title: `${baseTitle} — Notes`,
            fileType: "Note",
            fileUrl: "#",
            pageCount: Math.max(1, Math.ceil(fallbackMd.length / 2000)),
            extractedText: fallbackMd,
          });
          envelope.noteMeta[createdDoc._id] = {
            workspaceId: workspace.id,
            isRichNote: true,
            pinned: false,
            favorite: false,
            tags: ["Lecture Notes"],
            updatedAt: now,
          };
          lectureNote = {
            id: createdDoc._id,
            workspaceId: workspace.id,
            title: createdDoc.title,
            content: fallbackMd,
            fileType: "Note",
            fileUrl: "#",
            pageCount: createdDoc.pageCount,
            isRichNote: true,
            pinned: false,
            favorite: false,
            tags: ["Lecture Notes"],
            highlights: [],
            createdAt: createdDoc.createdAt,
            updatedAt: now,
          };
        } else {
          try {
            const ai = await callWorkspaceAiJson<{
              title?: string;
              overview?: string;
              structuredNotes?: string;
              keyTerms?: { term: string; meaning: string }[];
              weakCheckpoints?: string[];
            }>(
              `You are StudyWeb's academic lecture note-taker. Transform the classroom lecture transcript into clean, exam-focused study notes.
Return ONLY valid JSON:
{
  "title": "Concise descriptive lecture note title",
  "overview": "2-3 sentence synthesis of the lecture",
  "structuredNotes": "Clean Markdown sections & bullets covering key mechanisms, examples, and formulas from the transcript",
  "keyTerms": [{"term": "Important term", "meaning": "Exam-ready definition"}],
  "weakCheckpoints": ["2 to 4 self-test questions checking tricky concepts students commonly miss"]
}`,
              `Workspace: ${workspace.name}\nLecture Title: ${baseTitle}\nTranscript:\n${finalTranscript.slice(0, 18_000)}`
            );

            const noteTitle = (ai.title?.trim() || `${baseTitle} — Study Notes`).slice(0, 160);
            const md = buildLectureNoteMarkdown({
              title: noteTitle,
              overview: ai.overview,
              structuredNotes: ai.structuredNotes,
              keyTerms: Array.isArray(ai.keyTerms) ? ai.keyTerms : [],
              weakCheckpoints: Array.isArray(ai.weakCheckpoints) ? ai.weakCheckpoints : [],
              transcript: finalTranscript,
              durationSeconds,
            });
            const createdDoc = await db.createNote({
              userId: user.id,
              title: noteTitle,
              fileType: "Note",
              fileUrl: "#",
              pageCount: Math.max(1, Math.ceil(md.length / 2000)),
              extractedText: md,
            });
            envelope.noteMeta[createdDoc._id] = {
              workspaceId: workspace.id,
              isRichNote: true,
              pinned: false,
              favorite: false,
              tags: ["Lecture Notes", "Exam Focus"],
              updatedAt: now,
            };
            lectureNote = {
              id: createdDoc._id,
              workspaceId: workspace.id,
              title: createdDoc.title,
              content: md,
              fileType: "Note",
              fileUrl: "#",
              pageCount: createdDoc.pageCount,
              isRichNote: true,
              pinned: false,
              favorite: false,
              tags: ["Lecture Notes", "Exam Focus"],
              highlights: [],
              createdAt: createdDoc.createdAt,
              updatedAt: now,
            };
            aiGenerated = true;
          } catch {
            aiNotice =
              "Recording saved! AI structuring had a hiccup, so your transcript was preserved as a note.";
          }
        }
      } else if (!audioNote && finalTranscript) {
        const md = buildLectureNoteMarkdown({
          title: `${baseTitle} — Transcript`,
          transcript: finalTranscript,
          durationSeconds,
        });
        const createdDoc = await db.createNote({
          userId: user.id,
          title: `${baseTitle} — Transcript`,
          fileType: "Note",
          fileUrl: "#",
          pageCount: Math.max(1, Math.ceil(md.length / 2000)),
          extractedText: md,
        });
        envelope.noteMeta[createdDoc._id] = {
          workspaceId: workspace.id,
          isRichNote: true,
          pinned: false,
          favorite: false,
          tags: ["Lecture Transcript"],
          updatedAt: now,
        };
        lectureNote = {
          id: createdDoc._id,
          workspaceId: workspace.id,
          title: createdDoc.title,
          content: md,
          fileType: "Note",
          fileUrl: "#",
          pageCount: createdDoc.pageCount,
          isRichNote: true,
          pinned: false,
          favorite: false,
          tags: ["Lecture Transcript"],
          highlights: [],
          createdAt: createdDoc.createdAt,
          updatedAt: now,
        };
      }

      pushHistory(envelope, {
        workspaceId: workspace.id,
        activityType: "material_uploaded",
        title: lectureNote?.title || audioNote?.title || baseTitle,
        action: aiGenerated ? "Lecture recorded & AI notes created" : "Lecture recording saved",
        resourceType: "study-desk",
        resourceId: lectureNote?.id || audioNote?.id,
      });
      await saveEnvelope(db, user, envelope);
      if (aiGenerated) {
        updatedUsage = await recordQuotaUsage(db, user, "ai");
      }
      await safeAddActivity(
        db,
        user.id,
        aiGenerated ? "Created AI lecture notes" : "Recorded lecture",
        `${workspace.name}: ${lectureNote?.title || audioNote?.title || baseTitle}`
      );

      return NextResponse.json(
        {
          success: true,
          audioNote,
          lectureNote,
          transcript: finalTranscript,
          aiGenerated,
          usage: updatedUsage,
          ...(aiNotice ? { aiNotice } : {}),
        },
        { status: 201 }
      );
    }

    // ------------------------------------------------------------------
    // SECTION: AI SUMMARIES (/api/workspaces/:id/summaries)
    // ------------------------------------------------------------------
    if (section === "summaries") {
      // POST /api/workspaces/:id/summaries/generate
      if (itemId === "generate" && method === "POST") {
        const body = await readJsonBody<{
          noteIds?: string[];
          customText?: string;
          format?: SummaryFormat;
          title?: string;
        }>(req);

        const format = sanitizeSummaryFormat(body.format);
        const detail = hydrateWorkspaceData(workspace, loaded);
        await ensureWorkspaceAnalysis(workspace, detail, envelope, db, user);
        const { sourceText, sourceTitle, sourceNoteId } = resolveWorkspaceSourceContext(detail, {
          noteIds: body.noteIds,
          customText: body.customText,
        });

        if (sourceText.trim().length < 20) {
          return NextResponse.json(
            {
              success: false,
              message:
                "Add a note, upload a study material, or paste study text before generating a summary.",
            },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        const ai = await callWorkspaceAiJson<{
          title?: string;
          content?: string;
          keyPoints?: string[];
          definitions?: { term: string; meaning: string }[];
          examTips?: string[];
        }>(
          `You are StudyWeb's academic summarizer. Generate a high-quality "${format}" grounded strictly in the student's provided workspace content.
Return JSON with keys:
- "title": concise meaningful title (string)
- "content": well-structured Markdown matching the "${format}" format (headings, concise bullets, explanations)
- "keyPoints": array of 4-6 crisp takeaways (string[])
- "definitions": array of 2-5 key terms ({"term": string, "meaning": string}[])
- "examTips": array of 2-3 actionable exam revision tips (string[])`,
          `Format requested: ${format}\n\nStudent Study Material:\n${sourceText}`
        );

        if (!ai.content || typeof ai.content !== "string" || ai.content.trim().length < 20) {
          throw new WorkspaceAiError(
            502,
            "The AI service did not return a complete summary. Please retry."
          );
        }

        const now = new Date().toISOString();
        const summary: WorkspaceSummaryRecord = {
          id: crypto.randomUUID(),
          workspaceId: workspace.id,
          sourceNoteId,
          sourceTitle,
          title: (body.title?.trim() || ai.title?.trim() || `${sourceTitle} — ${format}`).slice(
            0,
            160
          ),
          format,
          content: ai.content.trim(),
          keyPoints: Array.isArray(ai.keyPoints)
            ? ai.keyPoints.map(String).filter(Boolean).slice(0, 8)
            : [],
          definitions: Array.isArray(ai.definitions)
            ? ai.definitions
                .filter((d) => d && typeof d.term === "string" && typeof d.meaning === "string")
                .slice(0, 8)
            : [],
          examTips: Array.isArray(ai.examTips)
            ? ai.examTips.map(String).filter(Boolean).slice(0, 6)
            : [],
          createdAt: now,
          updatedAt: now,
        };

        envelope.summaries.unshift(summary);
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "summary_generated",
          title: summary.title,
          action: "Summary generated",
          resourceType: "summaries",
          resourceId: summary.id,
        });
        await saveEnvelope(db, user, envelope);
        await recordQuotaUsage(db, user, "ai");
        await safeAddActivity(db, user.id, "Generated summary", `${workspace.name}: ${summary.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "summary",
          title: summary.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: summary.id,
        });
        return NextResponse.json({ success: true, summary }, { status: 201 });
      }

      // PATCH /api/workspaces/:id/summaries/:summaryId — Edit saved summary
      if (itemId && method === "PATCH") {
        const summary = envelope.summaries.find(
          (s) => s.id === itemId && s.workspaceId === workspace.id
        );
        if (!summary) {
          return NextResponse.json({ success: false, message: "Summary not found." }, { status: 404 });
        }
        const body = await readJsonBody<{
          title?: string;
          content?: string;
          format?: SummaryFormat;
        }>(req);
        if (body.title?.trim()) summary.title = body.title.trim().slice(0, 160);
        if (body.content !== undefined) summary.content = body.content;
        if (body.format) summary.format = sanitizeSummaryFormat(body.format);
        summary.updatedAt = new Date().toISOString();
        workspace.updatedAt = summary.updatedAt;
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true, summary });
      }

      // DELETE /api/workspaces/:id/summaries/:summaryId
      if (itemId && method === "DELETE") {
        const before = envelope.summaries.length;
        envelope.summaries = envelope.summaries.filter(
          (s) => !(s.id === itemId && s.workspaceId === workspace.id)
        );
        if (envelope.summaries.length === before) {
          return NextResponse.json({ success: false, message: "Summary not found." }, { status: 404 });
        }
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SECTION: QUIZZES (/api/workspaces/:id/quizzes)
    // ------------------------------------------------------------------
    if (section === "quizzes") {
      // POST /api/workspaces/:id/quizzes/generate — AI quiz generation across 7 question types
      if (itemId === "generate" && method === "POST") {
        const body = await readJsonBody<{
          noteIds?: string[];
          summaryId?: string;
          customText?: string;
          chatContext?: string;
          chatThreadTitle?: string;
          difficulty?: "Easy" | "Medium" | "Hard";
          questionTypes?: QuizQuestionType[];
          questionCount?: number;
          title?: string;
        }>(req);

        const difficulty =
          body.difficulty === "Easy" || body.difficulty === "Hard" ? body.difficulty : "Medium";
        const count = Math.max(3, Math.min(20, Number(body.questionCount) || 6));
        const requestedTypes =
          Array.isArray(body.questionTypes) && body.questionTypes.length > 0
            ? body.questionTypes.filter((t) => VALID_Q_TYPES.has(t))
            : (["mcq", "true_false", "fill_blank", "match"] as QuizQuestionType[]);

        const detail = hydrateWorkspaceData(workspace, loaded);
        await ensureWorkspaceAnalysis(workspace, detail, envelope, db, user);
        const { sourceText, sourceTitle, sourceNoteId, sourceSummaryId } =
          resolveWorkspaceSourceContext(detail, {
            noteIds: body.noteIds,
            summaryId: body.summaryId,
            customText: body.customText,
            chatContext: body.chatContext,
            chatThreadTitle: body.chatThreadTitle,
          });

        if (sourceText.trim().length < 20) {
          return NextResponse.json(
            {
              success: false,
              message: "Add notes, materials, or summaries to this workspace before generating a quiz.",
            },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        const distributionNote =
          requestedTypes.length === 1
            ? `ALL ${count} questions MUST have "type": "${requestedTypes[0]}". Do NOT use any other question type.`
            : `Distribute all ${count} questions balanced across ONLY these allowed types: ${requestedTypes.join(", ")}. Do NOT include any other question type.`;

        const ai = await callWorkspaceAiJson<{
          title?: string;
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            matchPairs?: { left: string; right: string }[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's expert university-level assessment designer. First carefully analyze the student's workspace materials (identifying mechanisms, definitions, cause-and-effect relationships, comparisons, edge cases, and practical applications), then write ${count} deeply grounded, original ${difficulty}-level quiz questions.
Allowed question types for this quiz: ${requestedTypes.join(", ")}.
${distributionNote}
Strict Quality Rules:
- Every question MUST test genuine comprehension, application, or synthesis of specific facts/concepts from the material—NEVER copy sentences blindly or write generic "Explain concept #1" / "What is the primary focus of..." filler.
- Vary cognitive level (recall, conceptual contrast, why/how reasoning, scenario application) appropriate to "${difficulty}" difficulty (${difficulty === "Easy" ? "clear foundational concepts and definitions" : difficulty === "Hard" ? "complex multi-step reasoning, subtle distinctions, and edge cases" : "balanced comprehension and applied reasoning"}).
- For "mcq", write 4 distinct, plausible options (similar length/style, realistic distractors from the domain, no "All of the above") and set "answer" to match the exact full text of the correct option verbatim.
- For "true_false", write a clear factual or conceptual claim, set "options" to ["True", "False"], and set "answer" to "True" or "False".
- For "fill_blank", include "____" in "prompt" for a key domain term and set "answer" to the exact term/phrase.
- For "match", provide "matchPairs": array of 3-4 {"left": string, "right": string} pairs with distinct terms/definitions and set "answer" to "left1=right1; left2=right2; ...".
- For "short", "scenario", and "conceptual", provide a crisp, accurate model answer in "answer".
- Every question MUST include a concise "explanation" explaining why the answer is right and clarifying common misconceptions.
Return JSON: {"title": string, "questions": [{"type", "prompt", "options"?, "matchPairs"?, "answer", "explanation"}]}`,
          `Material:\n${sourceText}`,
          count > 10 ? 5400 : 3400,
          { thinkingLevel: "medium" }
        );

        const validQuestions: WorkspaceQuizQuestion[] = normalizeAiQuizQuestions(
          ai.questions,
          count,
          requestedTypes
        );

        if (validQuestions.length === 0) {
          throw new WorkspaceAiError(
            502,
            "AI quiz generation did not produce valid questions. Please retry."
          );
        }

        const quizTitle = (body.title?.trim() || ai.title?.trim() || `${sourceTitle} Quiz`).slice(
          0,
          160
        );
        const created = await db.createQuiz({
          userId: user.id,
          noteId: sourceNoteId,
          title: quizTitle,
          difficulty,
          questions: validQuestions.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            matchPairs: q.matchPairs,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });

        const now = new Date().toISOString();
        envelope.quizMeta[created._id] = {
          workspaceId: workspace.id,
          sourceNoteId,
          sourceSummaryId,
          questions: validQuestions,
          attempts: [],
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "quiz_created",
          title: created.title,
          action: "Quiz created",
          resourceType: "quizzes",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await recordQuotaUsage(db, user, "ai");
        await safeAddActivity(db, user.id, "Generated quiz", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "quiz",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const quiz: WorkspaceQuizRecord = {
          id: created._id,
          workspaceId: workspace.id,
          sourceNoteId,
          sourceSummaryId,
          title: created.title,
          difficulty,
          questions: validQuestions,
          attempts: [],
          createdAt: created.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, quiz }, { status: 201 });
      }

      // POST /api/workspaces/:id/quizzes — Create manual quiz
      if (!itemId && method === "POST") {
        const body = await readJsonBody<{
          title?: string;
          difficulty?: "Easy" | "Medium" | "Hard";
          questions?: Partial<WorkspaceQuizQuestion>[];
        }>(req);
        const title = (body.title || "").trim();
        if (!title) {
          return NextResponse.json(
            { success: false, message: "Quiz title is required." },
            { status: 400 }
          );
        }
        const questions: WorkspaceQuizQuestion[] = (Array.isArray(body.questions) ? body.questions : [])
          .filter((q) => q && q.prompt?.trim() && q.answer?.trim())
          .map((q) => ({
            id: crypto.randomUUID(),
            type: VALID_Q_TYPES.has(q.type as QuizQuestionType)
              ? (q.type as QuizQuestionType)
              : "mcq",
            prompt: q.prompt!.trim(),
            options: Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : undefined,
            matchPairs: Array.isArray(q.matchPairs) ? q.matchPairs : undefined,
            answer: q.answer!.trim(),
            explanation: q.explanation?.trim() || "",
          }));

        if (questions.length === 0) {
          return NextResponse.json(
            { success: false, message: "Add at least one complete question." },
            { status: 400 }
          );
        }

        const difficulty =
          body.difficulty === "Easy" || body.difficulty === "Hard" ? body.difficulty : "Medium";
        const created = await db.createQuiz({
          userId: user.id,
          title: title.slice(0, 160),
          difficulty,
          questions: questions.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            matchPairs: q.matchPairs,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });
        const now = new Date().toISOString();
        envelope.quizMeta[created._id] = {
          workspaceId: workspace.id,
          questions,
          attempts: [],
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "quiz_created",
          title: created.title,
          action: "Quiz created manually",
          resourceType: "quizzes",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await safeAddActivity(db, user.id, "Created quiz", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "quiz",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const quiz: WorkspaceQuizRecord = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          difficulty,
          questions,
          attempts: [],
          createdAt: created.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, quiz }, { status: 201 });
      }

      // POST /api/workspaces/:id/quizzes/:quizId/attempt — Submit & grade quiz attempt
      if (itemId && action === "attempt" && method === "POST") {
        const meta = envelope.quizMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }
        const dbQuiz = await db.getQuiz(itemId, user.id);
        if (!dbQuiz) {
          return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }

        const { answers = [] } = await readJsonBody<{ answers?: string[] }>(req);
        const results = meta.questions.map((q, index) => {
          const userAns = String(answers[index] || "");
          const graded = gradeWorkspaceQuestion(q, userAns);
          return {
            index,
            correct: graded.correct,
            points: graded.points,
            expected: q.answer,
            explanation: buildMistakeExplanationSummary({
              prompt: q.prompt,
              userAnswer: userAns,
              expectedAnswer: q.answer,
              explanation: q.explanation,
              points: graded.points,
            }),
          };
        });
        const correctCount = results.filter((r) => r.correct).length;
        const score = results.length
          ? Math.round(results.reduce((s, r) => s + r.points, 0) / results.length)
          : 0;
        const now = new Date().toISOString();
        const attempt: WorkspaceQuizAttempt = {
          id: crypto.randomUUID(),
          score,
          correctCount,
          totalQuestions: results.length,
          answers: meta.questions.map((_, i) => answers[i] || ""),
          results,
          takenAt: now,
        };

        meta.attempts = [attempt, ...meta.attempts].slice(0, 25);
        meta.updatedAt = now;

        const nextDbAttempts = [...dbQuiz.attempts, { score, takenAt: now }];
        await db.updateQuiz(itemId, user.id, { attempts: nextDbAttempts });

        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "quiz_attempted",
          title: `${dbQuiz.title} (${score}%)`,
          action: "Quiz attempted",
          resourceType: "quizzes",
          resourceId: itemId,
        });
        await saveEnvelope(db, user, envelope);
        await db.addActivity(user.id, "Completed quiz", `${dbQuiz.title} (${score}%)`);

        return NextResponse.json({ success: true, attempt });
      }

      // POST /api/workspaces/:id/quizzes/:quizId/retest — Follow-up retest targeting missed questions
      if (itemId && action === "retest" && method === "POST") {
        const meta = envelope.quizMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }
        const dbQuiz = await db.getQuiz(itemId, user.id);
        if (!dbQuiz) {
          return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }

        const body = await readJsonBody<{
          missedItems?: { prompt?: string; userAnswer?: string; expectedAnswer?: string }[];
        }>(req);

        const latestAttempt = meta.attempts[0];
        const fallbackMissed = latestAttempt
          ? meta.questions
              .map((q, idx) => {
                const res = latestAttempt.results.find((r) => r.index === idx);
                if (!res || res.correct) return null;
                return {
                  prompt: q.prompt,
                  userAnswer: latestAttempt.answers[idx] || "",
                  expectedAnswer: res.expected || q.answer,
                };
              })
              .filter(
                (item): item is { prompt: string; userAnswer: string; expectedAnswer: string } =>
                  Boolean(item)
              )
          : [];

        const missedList =
          Array.isArray(body.missedItems) && body.missedItems.length > 0
            ? body.missedItems
                .filter((m) => m && typeof m.prompt === "string" && m.prompt.trim())
                .map((m) => ({
                  prompt: m.prompt!.trim().slice(0, 400),
                  userAnswer: String(m.userAnswer || "").trim().slice(0, 300),
                  expectedAnswer: String(m.expectedAnswer || "").trim().slice(0, 300),
                }))
            : fallbackMissed;

        if (missedList.length === 0) {
          return NextResponse.json(
            {
              success: false,
              message: "No missed questions found to retest. Complete an attempt first.",
            },
            { status: 400 }
          );
        }

        const detail = hydrateWorkspaceData(workspace, loaded);
        const { sourceText } = resolveWorkspaceSourceContext(detail, {
          noteIds: meta.sourceNoteId ? [meta.sourceNoteId] : undefined,
          summaryId: meta.sourceSummaryId,
        });
        const targetCount = Math.max(3, Math.min(6, missedList.length + 1));
        const difficulty: "Easy" | "Medium" | "Hard" =
          dbQuiz.difficulty === "Hard" ? "Medium" : dbQuiz.difficulty === "Easy" ? "Easy" : "Medium";

        const missedContext = missedList
          .map(
            (m, idx) =>
              `${idx + 1}. Missed Question: ${m.prompt}\n   Student answered: ${m.userAnswer || "(blank)"}\n   Expected answer: ${m.expectedAnswer}`
          )
          .join("\n\n");

        const ai = await callWorkspaceAiJson<{
          title?: string;
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's remediation quiz coach. Create ${targetCount} targeted follow-up retest questions (${difficulty} level) specifically testing the concepts the student missed below.
Rules:
- Never copy-paste the original prompt verbatim; ask from a fresh conceptual or applied angle so you verify real understanding.
- Allowed types: mcq, true_false, fill_blank, short, conceptual.
- For "mcq", include 4 distinct options and set "answer" to the exact verbatim option string.
- For "true_false", include ["True", "False"] and set "answer" to "True" or "False".
- Include a crisp 1-2 sentence "explanation" addressing the common misconception.
Return JSON: {"title": string, "questions": [{"type", "prompt", "options"?, "answer", "explanation"}]}`,
          `Missed Questions to Retest:\n${missedContext}\n\n---\n\nWorkspace Material:\n${sourceText.slice(0, 14000)}`,
          2600,
          { thinkingLevel: "medium" }
        );

        const validQuestions = normalizeAiQuizQuestions(ai.questions, targetCount);
        if (validQuestions.length === 0) {
          throw new WorkspaceAiError(
            502,
            "Could not generate follow-up retest questions right now. Please retry."
          );
        }

        const retestTitle = (
          ai.title?.trim() || `Retest: ${dbQuiz.title.replace(/^Retest:\s*/i, "")}`
        ).slice(0, 160);
        const created = await db.createQuiz({
          userId: user.id,
          noteId: meta.sourceNoteId,
          title: retestTitle,
          difficulty,
          questions: validQuestions.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });
        const now = new Date().toISOString();
        envelope.quizMeta[created._id] = {
          workspaceId: workspace.id,
          sourceNoteId: meta.sourceNoteId,
          sourceSummaryId: meta.sourceSummaryId,
          questions: validQuestions,
          attempts: [],
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "quiz_created",
          title: created.title,
          action: "Missed-question retest created",
          resourceType: "quizzes",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await safeAddActivity(db, user.id, "Created retest quiz", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "focus_drill",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const quiz: WorkspaceQuizRecord = {
          id: created._id,
          workspaceId: workspace.id,
          sourceNoteId: meta.sourceNoteId,
          sourceSummaryId: meta.sourceSummaryId,
          title: created.title,
          difficulty,
          questions: validQuestions,
          attempts: [],
          createdAt: created.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, quiz }, { status: 201 });
      }

      // DELETE /api/workspaces/:id/quizzes/:quizId
      if (itemId && !action && method === "DELETE") {
        const meta = envelope.quizMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }
        await db.deleteQuiz(itemId, user.id);
        delete envelope.quizMeta[itemId];
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SECTION: FLASHCARDS (/api/workspaces/:id/flashcards)
    // ------------------------------------------------------------------
    if (section === "flashcards") {
      // POST /api/workspaces/:id/flashcards/generate — AI flashcard deck generation
      if (itemId === "generate" && method === "POST") {
        const body = await readJsonBody<{
          noteIds?: string[];
          summaryId?: string;
          customText?: string;
          name?: string;
          cardCount?: number;
        }>(req);

        const count = Math.max(4, Math.min(15, Number(body.cardCount) || 8));
        const detail = hydrateWorkspaceData(workspace, loaded);
        await ensureWorkspaceAnalysis(workspace, detail, envelope, db, user);
        const { sourceText, sourceTitle, sourceNoteId } = resolveWorkspaceSourceContext(detail, {
          noteIds: body.noteIds,
          summaryId: body.summaryId,
          customText: body.customText,
        });

        if (sourceText.trim().length < 20) {
          return NextResponse.json(
            {
              success: false,
              message: "Add notes, materials, or summaries before generating flashcards.",
            },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        const ai = await callWorkspaceAiJson<{
          name?: string;
          cards?: { question?: string; answer?: string; difficulty?: string }[];
        }>(
          `You are StudyWeb's spaced-repetition flashcard author. Generate ${count} concise, high-retention active recall flashcards strictly grounded in the provided study material.
Return JSON: {"name": string, "cards": [{"question": string, "answer": string, "difficulty": "easy" | "medium" | "hard"}]}`,
          `Material:\n${sourceText}`
        );

        const cards: WorkspaceFlashcardItem[] = (Array.isArray(ai.cards) ? ai.cards : [])
          .filter((c) => c && c.question?.trim() && c.answer?.trim())
          .map((c) => ({
            id: crypto.randomUUID(),
            question: c.question!.trim(),
            answer: c.answer!.trim(),
            difficulty:
              c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
            status: "new",
            repetitions: 0,
            intervalDays: 0,
          }));

        if (cards.length === 0) {
          throw new WorkspaceAiError(
            502,
            "AI flashcard generation did not return valid cards. Please retry."
          );
        }

        const deckName = (body.name?.trim() || ai.name?.trim() || `${sourceTitle} Deck`).slice(
          0,
          160
        );
        const created = await db.createFlashcardSet({
          userId: user.id,
          noteId: sourceNoteId,
          name: deckName,
          cards: cards.map((c) => ({
            question: c.question,
            answer: c.answer,
            difficulty: c.difficulty,
          })),
        });
        const now = new Date().toISOString();
        envelope.deckMeta[created._id] = {
          workspaceId: workspace.id,
          sourceNoteId,
          subject: workspace.subject || workspace.topic || "",
          cards,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "flashcards_generated",
          title: created.name,
          action: "Flashcards generated",
          resourceType: "flashcards",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await recordQuotaUsage(db, user, "ai");
        await safeAddActivity(db, user.id, "Generated flashcards", `${workspace.name}: ${created.name}`);
        void notifyUserContentCreated(db, user, {
          kind: "flashcards",
          title: created.name,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const deck: WorkspaceFlashcardDeck = {
          id: created._id,
          workspaceId: workspace.id,
          sourceNoteId,
          name: created.name,
          subject: workspace.subject || workspace.topic || "",
          cards,
          createdAt: created.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, deck }, { status: 201 });
      }

      // POST /api/workspaces/:id/flashcards — Create manual flashcard deck
      if (!itemId && method === "POST") {
        const body = await readJsonBody<{
          name?: string;
          subject?: string;
          cards?: { question: string; answer: string; difficulty?: "easy" | "medium" | "hard" }[];
        }>(req);
        const name = (body.name || "").trim();
        if (!name) {
          return NextResponse.json(
            { success: false, message: "Deck title is required." },
            { status: 400 }
          );
        }
        const cards: WorkspaceFlashcardItem[] = (Array.isArray(body.cards) ? body.cards : [])
          .filter((c) => c && c.question?.trim() && c.answer?.trim())
          .map((c) => ({
            id: crypto.randomUUID(),
            question: c.question.trim(),
            answer: c.answer.trim(),
            difficulty:
              c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
            status: "new",
            repetitions: 0,
            intervalDays: 0,
          }));

        const created = await db.createFlashcardSet({
          userId: user.id,
          name: name.slice(0, 160),
          cards: cards.map((c) => ({
            question: c.question,
            answer: c.answer,
            difficulty: c.difficulty,
          })),
        });
        const now = new Date().toISOString();
        const subject = (body.subject || workspace.subject || "").trim().slice(0, 80);
        envelope.deckMeta[created._id] = {
          workspaceId: workspace.id,
          subject,
          cards,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "flashcards_generated",
          title: created.name,
          action: "Flashcard deck created",
          resourceType: "flashcards",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        void notifyUserContentCreated(db, user, {
          kind: "flashcards",
          title: created.name,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });
        const deck: WorkspaceFlashcardDeck = {
          id: created._id,
          workspaceId: workspace.id,
          name: created.name,
          subject,
          cards,
          createdAt: created.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, deck }, { status: 201 });
      }

      // POST /api/workspaces/:id/flashcards/:deckId/review — Record spaced-repetition review for a card
      if (itemId && action === "review" && method === "POST") {
        const meta = envelope.deckMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Deck not found." }, { status: 404 });
        }
        const dbDeck = await db.getFlashcardSet(itemId, user.id);
        if (!dbDeck) {
          return NextResponse.json({ success: false, message: "Deck not found." }, { status: 404 });
        }

        const { cardId, rating } = await readJsonBody<{
          cardId?: string;
          rating?: "known" | "difficult";
        }>(req);
        if (!cardId || (rating !== "known" && rating !== "difficult")) {
          return NextResponse.json(
            { success: false, message: "Valid cardId and rating ('known' or 'difficult') required." },
            { status: 400 }
          );
        }
        const target = meta.cards.find((c) => c.id === cardId);
        if (!target) {
          return NextResponse.json({ success: false, message: "Card not found." }, { status: 404 });
        }
        const nextSchedule = computeNextFlashcardReview(
          { repetitions: target.repetitions, intervalDays: target.intervalDays },
          rating
        );
        Object.assign(target, nextSchedule);
        meta.lastReviewedAt = nextSchedule.lastReviewedAt;
        meta.updatedAt = nextSchedule.lastReviewedAt;

        const recentReview = envelope.history.find(
          (h) =>
            h.workspaceId === workspace.id &&
            h.activityType === "flashcards_reviewed" &&
            h.resourceId === itemId &&
            Date.now() - new Date(h.createdAt).getTime() < 2 * 60 * 1000
        );
        if (!recentReview) {
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "flashcards_reviewed",
            title: dbDeck.name,
            action: "Flashcards reviewed",
            resourceType: "flashcards",
            resourceId: itemId,
          });
        }
        await saveEnvelope(db, user, envelope);

        const deck: WorkspaceFlashcardDeck = {
          id: dbDeck._id,
          workspaceId: workspace.id,
          sourceNoteId: meta.sourceNoteId,
          name: dbDeck.name,
          subject: meta.subject,
          cards: meta.cards,
          lastReviewedAt: meta.lastReviewedAt,
          createdAt: dbDeck.createdAt,
          updatedAt: meta.updatedAt,
        };
        return NextResponse.json({ success: true, deck });
      }

      // PATCH /api/workspaces/:id/flashcards/:deckId — Rename deck or add/edit/delete cards
      if (itemId && !action && method === "PATCH") {
        const meta = envelope.deckMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Deck not found." }, { status: 404 });
        }
        const dbDeck = await db.getFlashcardSet(itemId, user.id);
        if (!dbDeck) {
          return NextResponse.json({ success: false, message: "Deck not found." }, { status: 404 });
        }
        const body = await readJsonBody<{
          name?: string;
          subject?: string;
          cards?: WorkspaceFlashcardItem[];
        }>(req);

        const nextName = body.name?.trim() ? body.name.trim().slice(0, 160) : dbDeck.name;
        if (body.subject !== undefined) meta.subject = body.subject.trim().slice(0, 80);
        if (Array.isArray(body.cards)) {
          meta.cards = body.cards
            .filter((c) => c && c.question?.trim() && c.answer?.trim())
            .map((c) => ({
              id: c.id || crypto.randomUUID(),
              question: c.question.trim(),
              answer: c.answer.trim(),
              difficulty:
                c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
              status: c.status === "known" || c.status === "difficult" ? c.status : "new",
              repetitions: Number(c.repetitions) || 0,
              intervalDays: Number(c.intervalDays) || 0,
              lastReviewedAt: c.lastReviewedAt,
              nextReviewAt: c.nextReviewAt,
            }));
        }
        const now = new Date().toISOString();
        meta.updatedAt = now;
        workspace.updatedAt = now;

        await db.updateFlashcardSet(itemId, user.id, {
          name: nextName,
          cards: meta.cards.map((c) => ({
            question: c.question,
            answer: c.answer,
            difficulty: c.difficulty,
          })),
        });
        await saveEnvelope(db, user, envelope);

        const deck: WorkspaceFlashcardDeck = {
          id: dbDeck._id,
          workspaceId: workspace.id,
          sourceNoteId: meta.sourceNoteId,
          name: nextName,
          subject: meta.subject,
          cards: meta.cards,
          lastReviewedAt: meta.lastReviewedAt,
          createdAt: dbDeck.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, deck });
      }

      // DELETE /api/workspaces/:id/flashcards/:deckId
      if (itemId && !action && method === "DELETE") {
        const meta = envelope.deckMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Deck not found." }, { status: 404 });
        }
        await db.deleteFlashcardSet(itemId, user.id);
        delete envelope.deckMeta[itemId];
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SECTION: PLANNER (/api/workspaces/:id/planner)
    // ------------------------------------------------------------------
    if (section === "planner") {
      // POST /api/workspaces/:id/planner
      if (!itemId && method === "POST") {
        const body = await readJsonBody<{
          title?: string;
          description?: string;
          dueDate?: string;
          scheduledTime?: string;
          priority?: WorkspaceTaskPriority;
          status?: WorkspaceTaskStatus;
        }>(req);
        const title = (body.title || "").trim();
        if (!title) {
          return NextResponse.json(
            { success: false, message: "Task title is required." },
            { status: 400 }
          );
        }
        const status: WorkspaceTaskStatus = VALID_STATUSES.has(body.status as WorkspaceTaskStatus)
          ? (body.status as WorkspaceTaskStatus)
          : "To Do";
        const priority: WorkspaceTaskPriority = VALID_PRIORITIES.has(
          body.priority as WorkspaceTaskPriority
        )
          ? (body.priority as WorkspaceTaskPriority)
          : "Medium";
        const dueDate = body.dueDate || new Date().toISOString();
        const scheduledTime = (body.scheduledTime || "09:00 AM").trim();

        const created = await db.createPlannerTask({
          userId: user.id,
          title: title.slice(0, 160),
          status: mapToDbTaskStatus(status),
          scheduledTime,
          dueDate,
        });
        const now = new Date().toISOString();
        envelope.taskMeta[created._id] = {
          workspaceId: workspace.id,
          description: (body.description || "").trim().slice(0, 600),
          priority,
          status,
          createdAt: now,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: status === "Completed" ? "task_completed" : "task_created",
          title: created.title,
          action: status === "Completed" ? "Planner task completed" : "Planner task created",
          resourceType: "planner",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await db.addActivity(user.id, "Planner task added", `${workspace.name}: ${created.title}`);

        const task: WorkspacePlannerTask = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          description: envelope.taskMeta[created._id].description,
          status,
          priority,
          dueDate: created.dueDate || dueDate,
          scheduledTime: created.scheduledTime,
          createdAt: now,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, task }, { status: 201 });
      }

      // PATCH /api/workspaces/:id/planner/:taskId
      if (itemId && method === "PATCH") {
        const meta = envelope.taskMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Task not found." }, { status: 404 });
        }
        const body = await readJsonBody<{
          title?: string;
          description?: string;
          status?: WorkspaceTaskStatus;
          priority?: WorkspaceTaskPriority;
          dueDate?: string;
          scheduledTime?: string;
        }>(req);

        const prevStatus = meta.status;
        if (body.description !== undefined) meta.description = body.description.trim().slice(0, 600);
        if (body.priority && VALID_PRIORITIES.has(body.priority)) meta.priority = body.priority;
        if (body.status && VALID_STATUSES.has(body.status)) meta.status = body.status;

        const updated = await db.updatePlannerTask(itemId, user.id, {
          title: body.title?.trim() ? body.title.trim().slice(0, 160) : undefined,
          status: body.status ? mapToDbTaskStatus(meta.status) : undefined,
          dueDate: body.dueDate,
          scheduledTime: body.scheduledTime,
        });
        if (!updated) {
          return NextResponse.json({ success: false, message: "Task not found." }, { status: 404 });
        }

        const now = new Date().toISOString();
        meta.updatedAt = now;
        if (prevStatus !== "Completed" && meta.status === "Completed") {
          pushHistory(envelope, {
            workspaceId: workspace.id,
            activityType: "task_completed",
            title: updated.title,
            action: "Planner task completed",
            resourceType: "planner",
            resourceId: itemId,
          });
        } else {
          workspace.updatedAt = now;
        }
        await saveEnvelope(db, user, envelope);

        const task: WorkspacePlannerTask = {
          id: updated._id,
          workspaceId: workspace.id,
          title: updated.title,
          description: meta.description,
          status: meta.status,
          priority: meta.priority,
          dueDate: updated.dueDate || now,
          scheduledTime: updated.scheduledTime,
          createdAt: meta.createdAt,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, task });
      }

      // DELETE /api/workspaces/:id/planner/:taskId
      if (itemId && method === "DELETE") {
        const meta = envelope.taskMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Task not found." }, { status: 404 });
        }
        await db.deletePlannerTask(itemId, user.id);
        delete envelope.taskMeta[itemId];
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SECTION: MIND MAPS (/api/workspaces/:id/mind-maps)
    // ------------------------------------------------------------------
    if (section === "mind-maps") {
      // POST /api/workspaces/:id/mind-maps/generate — AI mind map generation
      if (itemId === "generate" && method === "POST") {
        const body = await readJsonBody<{
          noteIds?: string[];
          summaryId?: string;
          customText?: string;
          focusTopic?: string;
          title?: string;
        }>(req);

        const detail = hydrateWorkspaceData(workspace, loaded);
        await ensureWorkspaceAnalysis(workspace, detail, envelope, db, user);
        const focusTopic = body.focusTopic?.trim().slice(0, 140) || "";
        const { sourceText, sourceTitle, sourceNoteId } = resolveWorkspaceSourceContext(detail, {
          noteIds: body.noteIds,
          summaryId: body.summaryId,
          customText: body.customText,
          focusTopic,
        });

        if (sourceText.trim().length < 20) {
          return NextResponse.json(
            {
              success: false,
              message: "Add notes, materials, or summaries before generating a mind map.",
            },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        const ai = await callWorkspaceAiJson<{
          title?: string;
          nodes?: WorkspaceMindMapNode[];
        }>(
          `You are StudyWeb's NotebookLM-style concept-mapping architect. Thoroughly analyze the student's uploaded workspace materials${focusTopic ? ` with special focus on "${focusTopic}"` : ""} and construct a rich, crystal-clear, multi-level hierarchical mind map grounded strictly in those materials.
Return ONLY valid JSON:
{
  "title": "Concise Mind Map Title",
  "nodes": [
    {
      "id": "root",
      "label": "Central Topic Title",
      "parentId": null,
      "detail": "2-3 sentence comprehensive overview synthesizing concrete facts from the source material.",
      "keyPoints": ["Specific fact/formula/step 1 from source", "Specific fact/distinction 2", "Specific metric/rule 3"],
      "examples": ["Concrete real-world example, equation, or case cited in the material"]
    },
    {
      "id": "b1",
      "label": "Main Branch Theme",
      "parentId": "root",
      "detail": "2-3 sentences explaining this pillar concept, how it operates, and how it connects to the central topic using exact terminology from the notes.",
      "keyPoints": ["Key fact/mechanism 1", "Key fact/mechanism 2", "Key distinction 3"],
      "examples": ["Specific case study, formula, or application from the notes"]
    }
  ]
}
Strict Quality & Factual Grounding Rules:
- Build 14 to 22 well-connected nodes spanning 3-4 levels: 1 "root", 4-5 main branches ("parentId": "root"), 2-3 child subtopics under each main branch, plus deeper child nodes where concepts naturally decompose.
- Cite concrete facts, numbers, dates, formulas, steps, and mechanisms directly from the uploaded materials instead of vague summaries.
- EVERY single node MUST have:
  1. "label": clear descriptive phrase (2-7 words, never truncated filler).
  2. "detail": rich, informative 2-4 sentence explanation grounded strictly in the material (so clicking any node reads like an expert mini study guide).
  3. "keyPoints": array of 3-5 specific, high-yield bullet takeaways grounded in the material.
  4. "examples": array of 1-2 concrete examples, definitions, equations, or clinical/practical applications from the material when relevant.
- Never invent unrelated facts outside the provided materials.`,
          `Material:\n${sourceText}`,
          3800,
          { thinkingLevel: "medium" }
        );

        const nodes: WorkspaceMindMapNode[] = normalizeAiMindMapNodes(ai.nodes, 28);

        if (nodes.length < 3) {
          throw new WorkspaceAiError(
            502,
            "AI mind map generation did not produce valid concept nodes. Please retry."
          );
        }

        const title = (body.title?.trim() || ai.title?.trim() || `${sourceTitle} Mind Map`).slice(
          0,
          160
        );
        const created = await db.createMindMap({
          userId: user.id,
          noteId: sourceNoteId,
          title,
          nodes,
        });
        const now = new Date().toISOString();
        envelope.mindMapMeta[created._id] = {
          workspaceId: workspace.id,
          sourceNoteId,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "mind_map_created",
          title: created.title,
          action: "Mind map created",
          resourceType: "mind-maps",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        await recordQuotaUsage(db, user, "ai");
        await safeAddActivity(db, user.id, "Created mind map", `${workspace.name}: ${created.title}`);
        void notifyUserContentCreated(db, user, {
          kind: "mind_map",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const map: WorkspaceMindMapRecord = {
          id: created._id,
          workspaceId: workspace.id,
          sourceNoteId,
          title: created.title,
          nodes: created.nodes,
          createdAt: created.createdAt || now,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, map }, { status: 201 });
      }

      // POST /api/workspaces/:id/mind-maps — Manual mind map creation
      if (!itemId && method === "POST") {
        const body = await readJsonBody<{
          title?: string;
          rootLabel?: string;
          nodes?: WorkspaceMindMapNode[];
        }>(req);
        const title = (body.title || "").trim();
        if (!title) {
          return NextResponse.json(
            { success: false, message: "Mind map title is required." },
            { status: 400 }
          );
        }
        const nodes: WorkspaceMindMapNode[] =
          Array.isArray(body.nodes) && body.nodes.length > 0
            ? body.nodes
            : [
                {
                  id: "root",
                  label: (body.rootLabel || title).trim().slice(0, 80),
                  parentId: null,
                  detail: `Central topic for ${title}.`,
                  keyPoints: [
                    "Add main branches below to organize major themes.",
                    "Click any node to read or edit its full notes and key points.",
                  ],
                },
                {
                  id: "b1",
                  label: "Core Idea 1",
                  parentId: "root",
                  detail: "Use the Node Inspector to describe this concept and list key takeaways.",
                  keyPoints: ["Summarize the primary principle here."],
                },
                {
                  id: "b2",
                  label: "Core Idea 2",
                  parentId: "root",
                  detail: "Connect supporting subtopics and concrete examples under this branch.",
                  keyPoints: ["Add supporting subtopics with 'Add Child'."],
                },
              ];
        const created = await db.createMindMap({
          userId: user.id,
          title: title.slice(0, 160),
          nodes,
        });
        const now = new Date().toISOString();
        envelope.mindMapMeta[created._id] = {
          workspaceId: workspace.id,
          updatedAt: now,
        };
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "mind_map_created",
          title: created.title,
          action: "Mind map created",
          resourceType: "mind-maps",
          resourceId: created._id,
        });
        await saveEnvelope(db, user, envelope);
        void notifyUserContentCreated(db, user, {
          kind: "mind_map",
          title: created.title,
          workspaceName: workspace.name,
          workspaceId: workspace.id,
          resourceId: created._id,
        });

        const map: WorkspaceMindMapRecord = {
          id: created._id,
          workspaceId: workspace.id,
          title: created.title,
          nodes: created.nodes,
          createdAt: created.createdAt || now,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, map }, { status: 201 });
      }

      // PATCH /api/workspaces/:id/mind-maps/:mapId — Save edited nodes/title
      if (itemId && method === "PATCH") {
        const meta = envelope.mindMapMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Mind map not found." }, { status: 404 });
        }
        const body = await readJsonBody<{ title?: string; nodes?: WorkspaceMindMapNode[] }>(req);
        const updated = await db.updateMindMap(itemId, user.id, {
          title: body.title?.trim() ? body.title.trim().slice(0, 160) : undefined,
          nodes: Array.isArray(body.nodes) ? body.nodes : undefined,
        });
        if (!updated) {
          return NextResponse.json({ success: false, message: "Mind map not found." }, { status: 404 });
        }
        const now = new Date().toISOString();
        meta.updatedAt = now;
        pushHistory(envelope, {
          workspaceId: workspace.id,
          activityType: "mind_map_updated",
          title: updated.title,
          action: "Mind map updated",
          resourceType: "mind-maps",
          resourceId: itemId,
        });
        await saveEnvelope(db, user, envelope);

        const map: WorkspaceMindMapRecord = {
          id: updated._id,
          workspaceId: workspace.id,
          sourceNoteId: meta.sourceNoteId,
          title: updated.title,
          nodes: updated.nodes,
          createdAt: updated.createdAt || now,
          updatedAt: now,
        };
        return NextResponse.json({ success: true, map });
      }

      // DELETE /api/workspaces/:id/mind-maps/:mapId
      if (itemId && method === "DELETE") {
        const meta = envelope.mindMapMeta[itemId];
        if (!meta || meta.workspaceId !== workspace.id) {
          return NextResponse.json({ success: false, message: "Mind map not found." }, { status: 404 });
        }
        await db.deleteMindMap(itemId, user.id);
        delete envelope.mindMapMeta[itemId];
        workspace.updatedAt = new Date().toISOString();
        await saveEnvelope(db, user, envelope);
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json({ success: false, message: "Workspace endpoint not found." }, { status: 404 });
  } catch (err) {
    if (err instanceof WorkspaceAiError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.status }
      );
    }
    throw err;
  }
}

export function stripPrivatePreferences(
  prefs: DbUser["preferences"]
): DbUser["preferences"] {
  if (!prefs || typeof prefs !== "object") {
    return { language: "en", theme: "light", aiResponseLength: "balanced" };
  }
  const clean = { ...(prefs as Record<string, unknown>) };
  delete clean._workspaceStore;
  delete clean._pushSubscriptions;
  delete clean._notifications;
  delete clean._streakReminderDates;
  delete clean._clientTimezoneOffsetMinutes;
  delete clean._lastLoginAt;
  delete clean._lastLoginDateKey;
  delete clean._lastActivityDateKey;
  delete clean._usageCounters;
  delete clean._upiRequests;
  delete clean._savedSummaries;
  return clean as DbUser["preferences"];
}

export function getUserQuotaUsage(user: DbUser): PlanUsageSummary {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const offset =
    typeof prefs._clientTimezoneOffsetMinutes === "number"
      ? prefs._clientTimezoneOffsetMinutes
      : undefined;
  const dateKey = getUsageDateKey(offset);
  return resolveEffectivePlanState(prefs, dateKey);
}

export function enforceQuotaCheck(user: DbUser, kind: QuotaKind): NextResponse | null {
  const summary = getUserQuotaUsage(user);
  const verdict = checkQuotaAllowance(summary, kind);
  if (verdict.allowed) return null;
  return NextResponse.json(
    {
      success: false,
      message: verdict.message || "Daily Free limit reached.",
      quotaExceeded: true,
      quotaKind: kind,
      usage: summary,
    },
    { status: 429 }
  );
}

export async function recordQuotaUsage(
  db: DbAdapter,
  user: DbUser,
  kind: QuotaKind
): Promise<PlanUsageSummary> {
  const latestUser = (await db.findUserById(user.id)) || user;
  const prefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const offset =
    typeof prefs._clientTimezoneOffsetMinutes === "number"
      ? prefs._clientTimezoneOffsetMinutes
      : undefined;
  const dateKey = getUsageDateKey(offset);
  const { nextPreferences, summary } = consumeQuotaCounter(prefs, kind, dateKey);
  await db.updateUser(user.id, {
    preferences: nextPreferences as DbUser["preferences"],
  });
  user.preferences = nextPreferences as DbUser["preferences"];
  return summary;
}

/**
 * Loads a user-owned workspace, ensures its materials are analyzed, and returns
 * the combined study context for standalone AI routes (/api/ai/generate-quiz,
 * /api/ai/generate-flashcards, /api/ai/summarise, /api/quizzes/:id/regenerate).
 */
export async function prepareWorkspaceStudyContext(
  db: DbAdapter,
  user: DbUser,
  workspaceId: string,
  extra?: { chatContext?: string; chatThreadTitle?: string; skipAnalysis?: boolean }
): Promise<{
  workspace: WorkspaceRecord;
  sourceText: string;
  sourceTitle: string;
  sourceNoteId?: string;
  materialCount: number;
  materials: { title: string; fileType: string; content: string }[];
  summaries: { title: string; content: string }[];
  analysisOverview?: string;
} | null> {
  const loaded = await loadAndSyncEnvelope(db, user);
  const { envelope } = loaded;
  const workspace = envelope.workspaces.find(
    (w) => w.id === workspaceId && w.userId === user.id
  );
  if (!workspace) return null;

  const detail = hydrateWorkspaceData(workspace, loaded);
  if (!extra?.skipAnalysis && detail.notes.length > 0) {
    await ensureWorkspaceAnalysis(workspace, detail, envelope, db, user);
  }
  const ctx = resolveWorkspaceSourceContext(detail, {
    chatContext: extra?.chatContext,
    chatThreadTitle: extra?.chatThreadTitle,
  });

  return {
    workspace,
    sourceText: ctx.sourceText,
    sourceTitle: workspace.name || ctx.sourceTitle,
    sourceNoteId: ctx.sourceNoteId || detail.notes[0]?.id,
    materialCount: detail.notes.length + detail.summaries.length,
    materials: detail.notes
      .filter((n) => n.content.trim().length > 0 && !looksLikeAiRefusal(n.content))
      .map((n) => ({
        title: n.title,
        fileType: n.tags.includes("YouTube")
          ? "YouTube Video"
          : n.tags.includes("Video")
            ? "Video"
            : n.fileType,
        content: n.content,
      })),
    summaries: detail.summaries
      .filter((s) => s.content.trim().length > 0)
      .map((s) => ({
        title: s.title,
        content: s.content,
      })),
    analysisOverview: detail.workspace.analysis?.overview,
  };
}

export async function attachGeneratedQuizToWorkspace(
  db: DbAdapter,
  user: DbUser,
  workspaceId: string,
  quizId: string,
  title: string,
  questions: WorkspaceQuizQuestion[],
  sourceNoteId?: string
): Promise<void> {
  const loaded = await loadAndSyncEnvelope(db, user);
  const { envelope } = loaded;
  const workspace = envelope.workspaces.find(
    (w) => w.id === workspaceId && w.userId === user.id
  );
  if (!workspace) return;
  const now = new Date().toISOString();
  envelope.quizMeta[quizId] = {
    workspaceId: workspace.id,
    sourceNoteId,
    questions,
    attempts: [],
    updatedAt: now,
  };
  pushHistory(envelope, {
    workspaceId: workspace.id,
    activityType: "quiz_created",
    title,
    action: "Quiz created",
    resourceType: "quizzes",
    resourceId: quizId,
  });
  await saveEnvelope(db, user, envelope);
}

export async function attachGeneratedDeckToWorkspace(
  db: DbAdapter,
  user: DbUser,
  workspaceId: string,
  deckId: string,
  name: string,
  cards: { question: string; answer: string; difficulty?: string }[],
  sourceNoteId?: string
): Promise<void> {
  const loaded = await loadAndSyncEnvelope(db, user);
  const { envelope } = loaded;
  const workspace = envelope.workspaces.find(
    (w) => w.id === workspaceId && w.userId === user.id
  );
  if (!workspace) return;
  const now = new Date().toISOString();
  envelope.deckMeta[deckId] = {
    workspaceId: workspace.id,
    sourceNoteId,
    subject: workspace.subject || workspace.name,
    cards: cards.map((c) => ({
      id: crypto.randomUUID(),
      question: c.question,
      answer: c.answer,
      difficulty:
        c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
      status: "new",
      repetitions: 0,
      intervalDays: 0,
    })),
    updatedAt: now,
  };
  pushHistory(envelope, {
    workspaceId: workspace.id,
    activityType: "flashcards_created",
    title: name,
    action: "Flashcards created",
    resourceType: "flashcards",
    resourceId: deckId,
  });
  await saveEnvelope(db, user, envelope);
}

export async function attachGeneratedMindMapToWorkspace(
  db: DbAdapter,
  user: DbUser,
  workspaceId: string,
  mapId: string,
  title: string,
  sourceNoteId?: string
): Promise<void> {
  const loaded = await loadAndSyncEnvelope(db, user);
  const { envelope } = loaded;
  const workspace = envelope.workspaces.find(
    (w) => w.id === workspaceId && w.userId === user.id
  );
  if (!workspace) return;
  const now = new Date().toISOString();
  envelope.mindMapMeta[mapId] = {
    workspaceId: workspace.id,
    sourceNoteId,
    updatedAt: now,
  };
  pushHistory(envelope, {
    workspaceId: workspace.id,
    activityType: "mind_map_created",
    title,
    action: "Mind map created",
    resourceType: "mind-maps",
    resourceId: mapId,
  });
  await saveEnvelope(db, user, envelope);
}

export async function removeQuizFromWorkspaceEnvelope(
  db: DbAdapter,
  user: DbUser,
  quizId: string
): Promise<void> {
  const fresh = (await db.findUserById(user.id)) || user;
  const envelope = readEnvelopeFromUser(fresh);
  const meta = envelope.quizMeta[quizId];
  if (!meta) return;
  const ws = envelope.workspaces.find((w) => w.id === meta.workspaceId);
  delete envelope.quizMeta[quizId];
  if (ws) {
    ws.updatedAt = new Date().toISOString();
  }
  await saveEnvelope(db, user, envelope);
}

export async function removeFlashcardDeckFromWorkspaceEnvelope(
  db: DbAdapter,
  user: DbUser,
  deckId: string
): Promise<void> {
  const fresh = (await db.findUserById(user.id)) || user;
  const envelope = readEnvelopeFromUser(fresh);
  const meta = envelope.deckMeta[deckId];
  if (!meta) return;
  const ws = envelope.workspaces.find((w) => w.id === meta.workspaceId);
  delete envelope.deckMeta[deckId];
  if (ws) {
    ws.updatedAt = new Date().toISOString();
  }
  await saveEnvelope(db, user, envelope);
}

export async function removeMindMapFromWorkspaceEnvelope(
  db: DbAdapter,
  user: DbUser,
  mapId: string
): Promise<void> {
  const fresh = (await db.findUserById(user.id)) || user;
  const envelope = readEnvelopeFromUser(fresh);
  const meta = envelope.mindMapMeta[mapId];
  if (!meta) return;
  const ws = envelope.workspaces.find((w) => w.id === meta.workspaceId);
  delete envelope.mindMapMeta[mapId];
  if (ws) {
    ws.updatedAt = new Date().toISOString();
  }
  await saveEnvelope(db, user, envelope);
}

export async function findWorkspaceIdForQuiz(
  db: DbAdapter,
  user: DbUser,
  quizId: string
): Promise<string | null> {
  const fresh = (await db.findUserById(user.id)) || user;
  const envelope = readEnvelopeFromUser(fresh);
  const meta = envelope.quizMeta[quizId];
  if (meta?.workspaceId) {
    const exists = envelope.workspaces.some(
      (w) => w.id === meta.workspaceId && w.userId === user.id
    );
    if (exists) return meta.workspaceId;
  }
  return null;
}

export async function getUserQuizWorkspaceMap(
  db: DbAdapter,
  user: DbUser
): Promise<
  Record<string, { workspaceId: string; workspaceName?: string; missedPrompts: string[] }>
> {
  const fresh = (await db.findUserById(user.id)) || user;
  const envelope = readEnvelopeFromUser(fresh);
  const wsById = new Map(
    envelope.workspaces.filter((w) => w.userId === user.id).map((w) => [w.id, w])
  );
  const out: Record<
    string,
    { workspaceId: string; workspaceName?: string; missedPrompts: string[] }
  > = {};
  for (const [quizId, meta] of Object.entries(envelope.quizMeta || {})) {
    if (!meta?.workspaceId) continue;
    const ws = wsById.get(meta.workspaceId);
    if (!ws) continue;
    const lastAttempt = meta.attempts?.[meta.attempts.length - 1];
    const missedIndices = new Set(
      (lastAttempt?.results || []).filter((r) => !r.correct).map((r) => r.index)
    );
    const missedPrompts = (meta.questions || [])
      .filter((_, idx) => missedIndices.has(idx))
      .map((q) => q.prompt)
      .slice(0, 6);
    out[quizId] = {
      workspaceId: ws.id,
      workspaceName: ws.name,
      missedPrompts,
    };
  }
  return out;
}

export async function getUserStudyQueue(
  db: DbAdapter,
  user: DbUser
): Promise<UnifiedStudyQueue> {
  const loaded = await loadAndSyncEnvelope(db, user);
  const activeWorkspaces = loaded.envelope.workspaces.filter(
    (w) => w.userId === user.id && !w.archived
  );
  const workspaceNames: Record<string, string> = {};
  const allDecks: WorkspaceFlashcardDeck[] = [];

  for (const ws of activeWorkspaces) {
    workspaceNames[ws.id] = ws.name;
    const detail = hydrateWorkspaceData(ws, loaded);
    allDecks.push(...detail.flashcardDecks);
  }

  const workspaceByQuizId: Record<string, { workspaceId: string; workspaceName?: string }> = {};
  for (const [quizId, meta] of Object.entries(loaded.envelope.quizMeta || {})) {
    if (!meta?.workspaceId || !workspaceNames[meta.workspaceId]) continue;
    workspaceByQuizId[quizId] = {
      workspaceId: meta.workspaceId,
      workspaceName: workspaceNames[meta.workspaceId],
    };
  }

  const weakTopics = computeWeakTopics(loaded.quizzes, {
    limit: 8,
    workspaceByQuizId,
  });

  return buildStudyQueue({
    decks: allDecks,
    workspaceNames,
    weakTopics,
  });
}

export type WorkspaceHistoryResource = WorkspaceResourceSection;
