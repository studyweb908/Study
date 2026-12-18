export const DEFAULT_OPENROUTER_MODEL = "google/gemini-2.5-flash-lite";
export const OPENROUTER_CHAT_COMPLETIONS_URL =
  "https://openrouter.ai/api/v1/chat/completions";

export type TutorHistoryItem = {
  role: "user" | "assistant";
  content: string;
};

export type TutorSourceExcerpt = {
  title: string;
  excerpt: string;
};

export type OpenRouterChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ClassifiedOpenRouterError = {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
};

const MAX_HISTORY_MESSAGES = 16;
const MAX_HISTORY_MESSAGE_CHARS = 2400;
const MAX_TOTAL_HISTORY_CHARS = 12000;
const MAX_NOTE_CONTEXT_CHARS = 12000;

export const MAX_TUTOR_MESSAGE_CHARS = 4000;

const DEFAULT_WELCOME_PREFIXES = [
  "Hi! I can explain topics from your notes.",
  "Hi! I can answer questions using your workspace files",
];

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "all",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "because",
  "been",
  "between",
  "both",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "explain",
  "for",
  "from",
  "give",
  "have",
  "help",
  "how",
  "i",
  "in",
  "into",
  "is",
  "it",
  "its",
  "me",
  "more",
  "my",
  "of",
  "on",
  "or",
  "please",
  "should",
  "simple",
  "simply",
  "some",
  "step",
  "tell",
  "that",
  "the",
  "their",
  "them",
  "there",
  "these",
  "they",
  "this",
  "to",
  "understand",
  "using",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "would",
  "you",
  "your",
]);

export function resolveOpenRouterModel(envModel?: string): string {
  const cleaned = envModel?.trim();
  return cleaned || DEFAULT_OPENROUTER_MODEL;
}

export function resolveOpenRouterMaxTokens(
  envMaxTokens?: string,
  fallback = 1400
): number {
  const parsed = Number.parseInt(envMaxTokens?.trim() || "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(256, Math.min(8192, parsed));
}

export function sanitizeChatHistory(
  rawHistory: unknown,
  maxMessages = MAX_HISTORY_MESSAGES
): TutorHistoryItem[] {
  if (!Array.isArray(rawHistory)) return [];

  const normalized: TutorHistoryItem[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== "object") continue;
    const record = item as { role?: unknown; content?: unknown };
    const role = record.role === "user" || record.role === "assistant" ? record.role : null;
    if (!role || typeof record.content !== "string") continue;

    const content = record.content.trim().slice(0, MAX_HISTORY_MESSAGE_CHARS);
    if (!content) continue;
    if (
      role === "assistant" &&
      DEFAULT_WELCOME_PREFIXES.some((prefix) => content.startsWith(prefix))
    ) {
      continue;
    }

    normalized.push({ role, content });
  }

  const recent = normalized.slice(-maxMessages);
  while (recent.length > 0 && recent[0].role !== "user") {
    recent.shift();
  }

  const budgeted: TutorHistoryItem[] = [];
  let totalChars = 0;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const turn = recent[i];
    if (totalChars + turn.content.length > MAX_TOTAL_HISTORY_CHARS && budgeted.length > 0) {
      break;
    }
    budgeted.unshift(turn);
    totalChars += turn.content.length;
  }

  while (budgeted.length > 0 && budgeted[0].role !== "user") {
    budgeted.shift();
  }

  return budgeted;
}

export function buildTutorSystemInstruction(
  note?: { title: string; extractedText?: string } | null
): string {
  const baseLines = [
    "You are StudyWeb AI Tutor, a clear, accurate, and encouraging academic study tutor.",
    "Explain concepts step by step using clean Markdown (short headings, bullet points, bold key terms, and concrete examples when helpful).",
    "Keep answers focused, well-structured, and directly responsive to the student's question and prior conversation turns.",
    "If the student asks to be quizzed, present clear questions and wait for or gently separate hints/answers as requested.",
    "Never fabricate citations or claim information came from the student's notes unless it is actually present in the provided note context.",
  ];

  const noteText = note?.extractedText?.trim();
  if (note && noteText) {
    return [
      ...baseLines,
      "",
      `Attached study note title: "${note.title}"`,
      "Use the attached note below as your primary source when answering. If the student asks something not covered in the note, answer accurately from general subject knowledge and briefly note what is outside the attached note.",
      "--- ATTACHED NOTE CONTENT ---",
      noteText.slice(0, MAX_NOTE_CONTEXT_CHARS),
      "--- END ATTACHED NOTE CONTENT ---",
    ].join("\n");
  }

  if (note) {
    return [
      ...baseLines,
      "",
      `The student selected a note titled "${note.title}", but it has no extracted text content yet. Answer their question helpfully from general subject knowledge and mention that the note has no readable text attached.`,
    ].join("\n");
  }

  return baseLines.join("\n");
}

export type WorkspaceTutorMaterial = {
  title: string;
  fileType?: string;
  content: string;
};

export function buildWorkspaceTutorSystemInstruction(params: {
  workspaceName: string;
  subject?: string;
  analysisOverview?: string;
  materials: WorkspaceTutorMaterial[];
  summaries?: { title: string; format?: string; content: string }[];
}): string {
  const baseLines = [
    "You are StudyWeb AI Tutor, a clear, accurate, and encouraging academic study tutor.",
    "Explain concepts step by step using clean Markdown (short headings, bullet points, bold key terms, and concrete examples when helpful).",
    "Keep answers focused, well-structured, and directly responsive to the student's question and prior conversation turns.",
    "CRITICAL GROUNDING RULE: All uploaded images, videos, YouTube links, PDFs, and documents in this workspace have ALREADY been visually/textually analyzed and transcribed into the material blocks below.",
    "Base your answer strictly on those analyzed workspace materials and summaries, and cite the exact material title when referencing facts from a file. NEVER claim you cannot view or analyze an image, video, or link directly when its analyzed notes are provided below.",
    "If the student asks something not covered in the workspace materials, clearly say it is not in the uploaded workspace files before offering brief general guidance.",
    "NEVER invent or hallucinate unrelated topics or pretend an uploaded image, video, or document said something that is not in the provided context.",
  ];

  const blocks: string[] = [];
  if (params.analysisOverview?.trim()) {
    blocks.push(`Workspace AI Overview:\n${params.analysisOverview.trim()}`);
  }
  for (const m of params.materials) {
    const clean = m.content.trim();
    if (!clean) continue;
    blocks.push(
      `Material: "${m.title}" (${m.fileType || "Material"})\n${clean.slice(0, 5000)}`
    );
  }
  for (const s of params.summaries || []) {
    const clean = s.content.trim();
    if (!clean) continue;
    blocks.push(`Workspace Summary: "${s.title}"\n${clean.slice(0, 3000)}`);
  }

  if (blocks.length === 0) {
    return [
      ...baseLines,
      "",
      `Selected Workspace: "${params.workspaceName}"${params.subject ? ` (${params.subject})` : ""}.`,
      "This workspace currently has no uploaded files or readable materials. Let the student know they can upload images, videos, PDFs, or YouTube/web links in this workspace, while still answering their question accurately from general knowledge.",
    ].join("\n");
  }

  return [
    ...baseLines,
    "",
    `Selected Workspace: "${params.workspaceName}"${params.subject ? ` (${params.subject})` : ""}`,
    "--- WORKSPACE UPLOADED MATERIALS & SUMMARIES ---",
    blocks.join("\n\n---\n\n").slice(0, 20000),
    "--- END WORKSPACE MATERIALS ---",
  ].join("\n");
}

export function buildOpenRouterMessages(
  systemInstruction: string,
  history: TutorHistoryItem[],
  currentMessage: string
): OpenRouterChatMessage[] {
  const messages: OpenRouterChatMessage[] = [
    { role: "system", content: systemInstruction },
  ];

  const pushMessage = (role: "user" | "assistant", text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    const prev = messages[messages.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n\n${cleaned}`;
      return;
    }
    messages.push({ role, content: cleaned });
  };

  for (const item of history) {
    pushMessage(item.role, item.content);
  }

  const trimmedCurrent = currentMessage.trim();
  const lastMsg = messages[messages.length - 1];
  if (!(lastMsg?.role === "user" && lastMsg.content === trimmedCurrent)) {
    pushMessage("user", trimmedCurrent);
  }

  return messages;
}

export function extractOpenRouterReplyText(payload: unknown): {
  text: string;
  upstreamError?: { code?: number; message?: string };
} {
  if (!payload || typeof payload !== "object") {
    return { text: "" };
  }

  const data = payload as {
    error?: { code?: number | string; message?: string };
    choices?: Array<{
      message?: {
        content?:
          | string
          | Array<{ type?: string; text?: string } | string>
          | null;
      };
    }>;
  };

  if (data.error) {
    const numericCode =
      typeof data.error.code === "number"
        ? data.error.code
        : Number.parseInt(String(data.error.code || ""), 10);
    return {
      text: "",
      upstreamError: {
        code: Number.isFinite(numericCode) ? numericCode : undefined,
        message: typeof data.error.message === "string" ? data.error.message : undefined,
      },
    };
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return { text: content.trim() };
  }

  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .join("")
      .trim();
    return { text: joined };
  }

  return { text: "" };
}

export function extractRelevantNoteSources(
  note: { title: string; extractedText?: string } | null | undefined,
  query: string,
  maxSources = 2
): TutorSourceExcerpt[] {
  if (!note) return [];
  const raw = (note.extractedText || "").replace(/\r\n/g, "\n").trim();
  if (!raw) return [];

  const keywords = Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    )
  );

  const paragraphs = raw
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 25);

  const chunks =
    paragraphs.length > 1
      ? paragraphs
      : raw
          .split(/(?<=[.!?])\s+/)
          .reduce<string[]>((acc, sentence) => {
            const clean = sentence.replace(/\s+/g, " ").trim();
            if (!clean) return acc;
            const last = acc[acc.length - 1];
            if (!last || last.length >= 190) {
              acc.push(clean);
            } else {
              acc[acc.length - 1] = `${last} ${clean}`;
            }
            return acc;
          }, []);

  if (chunks.length === 0) {
    return [{ title: note.title, excerpt: raw.slice(0, 220) }];
  }

  const scored = chunks.map((chunk, index) => {
    const lower = chunk.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 1;
    }
    return { chunk, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);

  const picked =
    scored[0].score > 0
      ? scored.filter((item) => item.score > 0).slice(0, maxSources)
      : scored.slice(0, 1);

  return picked.map(({ chunk }) => ({
    title: note.title,
    excerpt: chunk.length > 220 ? `${chunk.slice(0, 217).trimEnd()}…` : chunk,
  }));
}

export function extractRelevantWorkspaceSources(
  materials: WorkspaceTutorMaterial[],
  query: string,
  maxSources = 3
): TutorSourceExcerpt[] {
  if (!Array.isArray(materials) || materials.length === 0) return [];
  const keywords = Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    )
  );

  const candidates: { title: string; excerpt: string; score: number; order: number }[] = [];
  let order = 0;

  for (const mat of materials) {
    const raw = (mat.content || "").replace(/\r\n/g, "\n").trim();
    if (!raw) continue;
    const paragraphs = raw
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length >= 20);
    const chunks = paragraphs.length > 0 ? paragraphs : [raw];
    const titleLower = mat.title.toLowerCase();

    for (const chunk of chunks) {
      const lower = chunk.toLowerCase();
      let score = 0;
      for (const kw of keywords) {
        if (lower.includes(kw)) score += 2;
        if (titleLower.includes(kw)) score += 1;
      }
      candidates.push({
        title: mat.title,
        excerpt: chunk.length > 220 ? `${chunk.slice(0, 217).trimEnd()}…` : chunk,
        score,
        order: order++,
      });
    }
  }

  if (candidates.length === 0) return [];
  candidates.sort((a, b) => b.score - a.score || a.order - b.order);

  const picked: TutorSourceExcerpt[] = [];
  const seenTitles = new Map<string, number>();
  const positive = candidates.filter((c) => c.score > 0);
  const pool = positive.length > 0 ? positive : candidates;

  for (const item of pool) {
    if (picked.length >= maxSources) break;
    const count = seenTitles.get(item.title) || 0;
    if (count >= 2) continue;
    seenTitles.set(item.title, count + 1);
    picked.push({ title: item.title, excerpt: item.excerpt });
  }

  return picked;
}

export function classifyOpenRouterError(
  httpStatus?: number,
  rawBody?: string
): ClassifiedOpenRouterError {
  const upper = (rawBody || "").toUpperCase();

  if (
    httpStatus === 429 ||
    upper.includes("RATE LIMIT") ||
    upper.includes("TOO MANY REQUESTS")
  ) {
    return {
      status: 429,
      code: "OPENROUTER_RATE_LIMITED",
      message:
        "OpenRouter rate limit reached for the AI Tutor. Please wait a moment and click Retry.",
      retryable: true,
    };
  }

  if (httpStatus === 402 || upper.includes("INSUFFICIENT CREDITS")) {
    return {
      status: 402,
      code: "OPENROUTER_INSUFFICIENT_CREDITS",
      message:
        "Your OpenRouter account has insufficient credits for this request. Please check your OpenRouter balance.",
      retryable: false,
    };
  }

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    upper.includes("NO AUTH CREDENTIALS") ||
    upper.includes("INVALID API KEY") ||
    upper.includes("USER NOT FOUND")
  ) {
    return {
      status: 503,
      code: "OPENROUTER_AUTH_ERROR",
      message:
        "OpenRouter rejected the configured OPENROUTER_API_KEY. Please verify your OpenRouter key in the server environment.",
      retryable: false,
    };
  }

  if (httpStatus === 404 || upper.includes("NOT A VALID MODEL")) {
    return {
      status: 502,
      code: "OPENROUTER_MODEL_NOT_FOUND",
      message:
        "The configured OPENROUTER_MODEL was not found on OpenRouter. Please check OPENROUTER_MODEL in your server environment.",
      retryable: false,
    };
  }

  if (
    httpStatus === 500 ||
    httpStatus === 502 ||
    httpStatus === 503 ||
    httpStatus === 504 ||
    upper.includes("OVERLOADED") ||
    upper.includes("TIMEOUT") ||
    upper.includes("ABORT") ||
    upper.includes("ECONNRESET") ||
    upper.includes("FETCH FAILED") ||
    upper.includes("NETWORK")
  ) {
    return {
      status: 503,
      code: "OPENROUTER_UNAVAILABLE",
      message:
        "OpenRouter is temporarily unavailable. Please retry in a few seconds.",
      retryable: true,
    };
  }

  return {
    status: 502,
    code: "OPENROUTER_REQUEST_FAILED",
    message:
      "OpenRouter could not generate an AI Tutor response right now. Please try again.",
    retryable: false,
  };
}
