export type UploadedMediaKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "docx"
  | "pptx"
  | "text"
  | "unsupported";

export type YouTubeUrlInfo = {
  videoId: string;
  canonicalUrl: string;
  embedUrl: string;
  oembedUrl: string;
  thumbnailUrls: string[];
};

export type YouTubeCaptionTrack = {
  baseUrl: string;
  languageCode: string;
  name?: string;
  kind?: string;
};

export type YouTubePlayerMetadata = {
  title?: string;
  author?: string;
  shortDescription?: string;
  keywords?: string[];
  lengthSeconds?: number;
  captionTracks: YouTubeCaptionTrack[];
};

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/**
 * Extracts normalized metadata & thumbnail candidates from any standard YouTube URL.
 */
export function parseYouTubeUrl(rawUrl: string): YouTubeUrlInfo | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;

  let videoId = "";
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "www.youtu.be") {
    videoId = pathParts[0] || "";
  } else if (parsed.pathname === "/watch" || parsed.searchParams.has("v")) {
    videoId = parsed.searchParams.get("v") || "";
  } else if (
    pathParts.length >= 2 &&
    ["embed", "shorts", "live", "v", "vi"].includes(pathParts[0].toLowerCase())
  ) {
    videoId = pathParts[1] || "";
  }

  videoId = videoId.trim();
  if (!YOUTUBE_ID_RE.test(videoId)) return null;

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  return {
    videoId,
    canonicalUrl,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
    oembedUrl: `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
    thumbnailUrls: [
      `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    ],
  };
}

/**
 * Safely parses `ytInitialPlayerResponse` JSON from a YouTube watch HTML document.
 */
export function parseYouTubePlayerPayload(html: string): YouTubePlayerMetadata | null {
  if (!html) return null;
  const markers = [
    "var ytInitialPlayerResponse = ",
    "ytInitialPlayerResponse = ",
    "window[\"ytInitialPlayerResponse\"] = ",
  ];

  let jsonStart = -1;
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx >= 0) {
      const braceIdx = html.indexOf("{", idx + marker.length);
      if (braceIdx >= 0) {
        jsonStart = braceIdx;
        break;
      }
    }
  }
  if (jsonStart < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let jsonEnd = -1;
  const limit = Math.min(html.length, jsonStart + 1_500_000);

  for (let i = jsonStart; i < limit; i += 1) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          jsonEnd = i + 1;
          break;
        }
      }
    }
  }

  if (jsonEnd <= jsonStart) return null;

  try {
    const parsed = JSON.parse(html.slice(jsonStart, jsonEnd)) as {
      videoDetails?: {
        title?: unknown;
        author?: unknown;
        shortDescription?: unknown;
        keywords?: unknown;
        lengthSeconds?: unknown;
      };
      captions?: {
        playerCaptionsTracklistRenderer?: {
          captionTracks?: Array<{
            baseUrl?: unknown;
            languageCode?: unknown;
            name?: { simpleText?: unknown };
            kind?: unknown;
          }>;
        };
      };
    };

    const details = parsed.videoDetails;
    const rawTracks = parsed.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    const captionTracks: YouTubeCaptionTrack[] = Array.isArray(rawTracks)
      ? rawTracks
          .filter(
            (t): t is { baseUrl: string; languageCode?: string; name?: { simpleText?: string }; kind?: string } =>
              Boolean(t) && typeof t.baseUrl === "string" && t.baseUrl.startsWith("https://")
          )
          .map((t) => ({
            baseUrl: t.baseUrl,
            languageCode: typeof t.languageCode === "string" ? t.languageCode : "en",
            name: typeof t.name?.simpleText === "string" ? t.name.simpleText : undefined,
            kind: typeof t.kind === "string" ? t.kind : undefined,
          }))
      : [];

    const len = Number(details?.lengthSeconds);
    return {
      title: typeof details?.title === "string" ? details.title.trim() : undefined,
      author: typeof details?.author === "string" ? details.author.trim() : undefined,
      shortDescription:
        typeof details?.shortDescription === "string" ? details.shortDescription.trim() : undefined,
      keywords: Array.isArray(details?.keywords)
        ? details.keywords.map((k) => String(k).trim()).filter(Boolean)
        : undefined,
      lengthSeconds: Number.isFinite(len) && len > 0 ? len : undefined,
      captionTracks,
    };
  } catch {
    return null;
  }
}

/**
 * Builds YouTube Innertube `/youtubei/v1/player` request bodies for reliable metadata & caption lookup
 * when the standard watch HTML page is consent-walled or omits `ytInitialPlayerResponse`.
 */
export function buildYouTubeInnertubePayloads(videoId: string): Array<{
  label: string;
  userAgent: string;
  body: Record<string, unknown>;
}> {
  return [
    {
      label: "ANDROID",
      userAgent: "com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip",
      body: {
        videoId,
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: "19.29.37",
            androidSdkVersion: 34,
            hl: "en",
            gl: "US",
          },
        },
      },
    },
    {
      label: "WEB_EMBEDDED",
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      body: {
        videoId,
        context: {
          client: {
            clientName: "TVHTML5_SIMPLY_EMBEDDED_PLAYER",
            clientVersion: "2.0",
            hl: "en",
            gl: "US",
          },
          thirdParty: {
            embedUrl: `https://www.youtube.com/embed/${videoId}`,
          },
        },
      },
    },
  ];
}

/**
 * Parses a JSON response from YouTube's Innertube `/youtubei/v1/player` endpoint.
 */
export function parseYouTubeInnertubePlayerJson(json: unknown): YouTubePlayerMetadata | null {
  if (!json || typeof json !== "object") return null;
  const payload = json as {
    videoDetails?: {
      title?: unknown;
      author?: unknown;
      shortDescription?: unknown;
      keywords?: unknown;
      lengthSeconds?: unknown;
    };
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: Array<{
          baseUrl?: unknown;
          languageCode?: unknown;
          name?: { simpleText?: unknown; runs?: Array<{ text?: unknown }> };
          kind?: unknown;
        }>;
      };
    };
  };

  const details = payload.videoDetails;
  const rawTracks = payload.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  const captionTracks: YouTubeCaptionTrack[] = Array.isArray(rawTracks)
    ? rawTracks
        .filter(
          (t): t is {
            baseUrl: string;
            languageCode?: string;
            name?: { simpleText?: string; runs?: Array<{ text?: unknown }> };
            kind?: string;
          } => Boolean(t) && typeof t.baseUrl === "string" && t.baseUrl.startsWith("https://")
        )
        .map((t) => ({
          baseUrl: t.baseUrl,
          languageCode: typeof t.languageCode === "string" ? t.languageCode : "en",
          name:
            typeof t.name?.simpleText === "string"
              ? t.name.simpleText
              : typeof t.name?.runs?.[0]?.text === "string"
                ? String(t.name.runs[0].text)
                : undefined,
          kind: typeof t.kind === "string" ? t.kind : undefined,
        }))
    : [];

  if (!details && captionTracks.length === 0) return null;

  const len = Number(details?.lengthSeconds);
  return {
    title: typeof details?.title === "string" ? details.title.trim() : undefined,
    author: typeof details?.author === "string" ? details.author.trim() : undefined,
    shortDescription:
      typeof details?.shortDescription === "string" ? details.shortDescription.trim() : undefined,
    keywords: Array.isArray(details?.keywords)
      ? details.keywords.map((k) => String(k).trim()).filter(Boolean)
      : undefined,
    lengthSeconds: Number.isFinite(len) && len > 0 ? len : undefined,
    captionTracks,
  };
}

/**
 * Formats seconds as `[MM:SS]` or `[H:MM:SS]`.
 */
export function formatTranscriptTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Extracts timestamped chapter lines from a YouTube video description when present.
 */
export function extractYouTubeChaptersFromDescription(description: string): string[] {
  if (!description) return [];
  const chapters: string[] = [];
  const lines = description.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const match = line.match(/^((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–—|•:]?\s+(.{2,100})$/);
    if (match) {
      chapters.push(`[${match[1]}] ${match[2].trim()}`);
      if (chapters.length >= 40) break;
    }
  }
  return chapters;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function extractYouTubeTranscriptSegments(
  raw: string
): Array<{ startSeconds: number | null; text: string }> {
  const trimmed = (raw || "").trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        events?: Array<{ tStartMs?: number; segs?: Array<{ utf8?: string }> }>;
      };
      return (parsed.events || [])
        .map((ev) => ({
          startSeconds:
            typeof ev.tStartMs === "number" && Number.isFinite(ev.tStartMs)
              ? ev.tStartMs / 1000
              : null,
          text: (ev.segs || [])
            .map((s) => s.utf8 || "")
            .join("")
            .replace(/\s+/g, " ")
            .trim(),
        }))
        .filter((seg) => seg.text && seg.text !== "\n");
    } catch {
      return [];
    }
  }

  const segments: Array<{ startSeconds: number | null; text: string }> = [];
  const tagRegex = /<(text|p)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(trimmed)) !== null) {
    const attrs = match[2] || "";
    const inner = decodeHtmlEntities(match[3].replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    if (!inner) continue;

    let startSeconds: number | null = null;
    const startAttr = attrs.match(/\bstart=["']?([0-9.]+)["']?/i);
    const tAttr = attrs.match(/\bt=["']?([0-9]+)["']?/i);
    if (startAttr?.[1]) {
      const val = Number.parseFloat(startAttr[1]);
      if (Number.isFinite(val)) startSeconds = val;
    } else if (tAttr?.[1]) {
      const val = Number.parseFloat(tAttr[1]);
      if (Number.isFinite(val)) startSeconds = val / 1000;
    }
    segments.push({ startSeconds, text: inner });
  }
  return segments;
}

/**
 * Converts YouTube timedtext XML or JSON3 payload into clean readable transcript lines.
 */
export function parseYouTubeTranscriptPayload(raw: string): string {
  const segments = extractYouTubeTranscriptSegments(raw);
  return segments
    .map((s) => s.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Converts YouTube timedtext XML or JSON3 payload into NotebookLM-style `[MM:SS]` timestamped paragraphs.
 */
export function parseYouTubeTimestampedTranscript(raw: string): string {
  const segments = extractYouTubeTranscriptSegments(raw);
  if (segments.length === 0) return "";

  const hasTimestamps = segments.some((s) => s.startSeconds !== null);
  if (!hasTimestamps) {
    return segments
      .map((s) => s.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const paragraphs: string[] = [];
  let blockStart: number | null = null;
  let buffer: string[] = [];
  let charCount = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    const text = buffer.join(" ").replace(/\s+/g, " ").trim();
    if (!text) return;
    if (blockStart !== null) {
      paragraphs.push(`[${formatTranscriptTimestamp(blockStart)}] ${text}`);
    } else {
      paragraphs.push(text);
    }
    buffer = [];
    charCount = 0;
    blockStart = null;
  };

  for (const seg of segments) {
    if (
      buffer.length > 0 &&
      seg.startSeconds !== null &&
      blockStart !== null &&
      seg.startSeconds - blockStart >= 20
    ) {
      flush();
    }
    if (blockStart === null) {
      blockStart = seg.startSeconds ?? 0;
    }
    buffer.push(seg.text);
    charCount += seg.text.length + 1;

    const elapsed =
      seg.startSeconds !== null && blockStart !== null ? seg.startSeconds - blockStart : 0;
    const endsSentence = /[.!?]$/.test(seg.text);

    if (charCount >= 280 || (elapsed >= 15 && endsSentence) || elapsed >= 28) {
      flush();
    }
  }
  flush();

  return paragraphs.join("\n\n");
}

export function inferVideoMimeType(contentType?: string, fileNameOrUrl?: string): string {
  const clean = (contentType || "").split(";")[0].trim().toLowerCase();
  if (clean.startsWith("video/")) {
    return clean;
  }
  const target = (fileNameOrUrl || "").split("?")[0].split("#")[0].toLowerCase();
  if (target.endsWith(".webm")) return "video/webm";
  if (target.endsWith(".mov")) return "video/quicktime";
  if (target.endsWith(".m4v")) return "video/x-m4v";
  if (target.endsWith(".avi")) return "video/x-msvideo";
  if (target.endsWith(".mkv")) return "video/x-matroska";
  if (target.endsWith(".ogv")) return "video/ogg";
  return "video/mp4";
}

export function inferAudioMimeType(contentType?: string, fileNameOrUrl?: string): string {
  const clean = (contentType || "").split(";")[0].trim().toLowerCase();
  if (clean.startsWith("audio/")) {
    return clean;
  }
  const target = (fileNameOrUrl || "").split("?")[0].split("#")[0].toLowerCase();
  if (target.endsWith(".mp3")) return "audio/mpeg";
  if (target.endsWith(".wav")) return "audio/wav";
  if (target.endsWith(".m4a")) return "audio/mp4";
  if (target.endsWith(".ogg") || target.endsWith(".opus")) return "audio/ogg";
  if (target.endsWith(".aac")) return "audio/aac";
  if (target.endsWith(".flac")) return "audio/flac";
  if (target.endsWith(".webm")) return "audio/webm";
  return "audio/mpeg";
}

export function detectUploadedMediaKind(mimeType: string, fileName: string): UploadedMediaKind {
  const rawMime = (mimeType || "").split(";")[0].trim().toLowerCase();
  const lower = (fileName || "").trim().toLowerCase();

  if (rawMime.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(lower)) {
    return "image";
  }
  if (rawMime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i.test(lower)) {
    return "audio";
  }
  if (rawMime.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(lower)) {
    return "video";
  }
  if (rawMime === "application/pdf" || lower.endsWith(".pdf")) {
    return "pdf";
  }
  if (rawMime.includes("wordprocessing") || lower.endsWith(".docx") || lower.endsWith(".doc")) {
    return "docx";
  }
  if (rawMime.includes("presentation") || lower.endsWith(".pptx") || lower.endsWith(".ppt")) {
    return "pptx";
  }
  if (rawMime.startsWith("text/") || /\.(txt|md|markdown|csv|json)$/i.test(lower)) {
    return "text";
  }
  return "unsupported";
}

const PDF_GARBAGE_MARKERS = [
  "flatedecode",
  "endobj",
  "endstream",
  "xref",
  "fontdescriptor",
  "type0",
  "truetype",
  "identity-h",
  "mediabox",
];

/**
 * Checks whether extracted PDF text contains genuine readable prose/study content
 * rather than internal PDF metadata or operator tokens.
 */
export function isPdfTextReadable(text: string): boolean {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length < 40) return false;

  const words = clean.match(/[A-Za-z]{2,}/g) || [];
  if (words.length < 6) return false;

  const lower = clean.toLowerCase();
  let garbageHits = 0;
  for (const marker of PDF_GARBAGE_MARKERS) {
    if (lower.includes(marker)) garbageHits += 1;
  }
  if (garbageHits >= 2 && words.length < 35) return false;

  const alphaChars = (clean.match(/[A-Za-z0-9]/g) || []).length;
  return alphaChars / clean.length >= 0.35;
}

const AI_REFUSAL_PATTERNS = [
  /\bi (?:am unable|cannot|can't|do not have the ability|don't have the ability) to (?:analyze|view|see|read|process|inspect|access) (?:the |this )?(?:direct )?(?:image|photo|picture|video|file|pdf|document|link|url)/i,
  /\bunable to analyze (?:the )?(?:direct )?(?:image|photo|picture|video|file|pdf|document)/i,
  /\bplease provide (?:the )?(?:image|file|content|text|description) (?:directly |or its content )?for further assistance/i,
  /\bas an ai(?: language model)?,\s*i (?:cannot|can't|am unable to) (?:see|view|analyze|watch|read)/i,
  /\bi don't have (?:direct )?access to the (?:image|video|file|url)/i,
];

/**
 * Detects canned AI refusal responses so they are never persisted as analyzed study material.
 */
export function looksLikeAiRefusal(text: string): boolean {
  const clean = (text || "").trim();
  if (!clean) return false;
  return AI_REFUSAL_PATTERNS.some((re) => re.test(clean));
}

const GENERIC_TITLES = new Set([
  "",
  "untitled",
  "untitled note",
  "untitled material",
  "image",
  "photo",
  "picture",
  "video",
  "document",
  "file",
  "material",
  "download",
  "watch",
]);

/**
 * Cleans an AI-suggested material title, removing quotes, filler labels, and file extensions.
 */
export function sanitizeGeneratedMaterialTitle(
  aiTitle: string | undefined | null,
  fallbackTitle: string
): string {
  const cleanFallback = (fallbackTitle || "Study Material")
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Study Material";

  if (!aiTitle || typeof aiTitle !== "string") return cleanFallback;

  const cleaned = aiTitle
    .replace(/[\r\n]+/g, " ")
    .replace(/^(?:suggested\s+)?title\s*:\s*/i, "")
    .replace(/^["'`*#]+|["'`*#]+$/g, "")
    .replace(/\.(?:png|jpe?g|webp|gif|bmp|avif|pdf|docx?|pptx?|mp4|webm|mov|m4v|avi|mkv|mp3|wav|m4a|ogg|aac|flac|txt|md)$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

  if (!cleaned || cleaned.length < 3 || GENERIC_TITLES.has(cleaned.toLowerCase())) {
    return cleanFallback;
  }
  return cleaned;
}

/**
 * Computes evenly spaced frame timestamps (in seconds) across a video duration for visual analysis.
 */
export function buildVideoKeyframeTimestamps(durationSeconds: number, maxFrames = 6): number[] {
  const count = Math.max(1, Math.min(8, maxFrames));
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 1.2) {
    return [0.2];
  }
  if (durationSeconds <= 4) {
    return [
      Number((durationSeconds * 0.2).toFixed(2)),
      Number((durationSeconds * 0.75).toFixed(2)),
    ];
  }
  const start = Math.min(0.8, durationSeconds * 0.08);
  const end = Math.max(start + 0.5, durationSeconds * 0.92);
  const step = (end - start) / Math.max(1, count - 1);
  const timestamps: number[] = [];
  for (let i = 0; i < count; i += 1) {
    timestamps.push(Number((start + i * step).toFixed(2)));
  }
  return Array.from(new Set(timestamps));
}
