import crypto from "crypto";
import type { QuizQuestionType, WorkspaceQuizQuestion } from "@/lib/workspace-types";

export type NoteFileType = "PDF" | "Document" | "Image" | "Presentation";

const VALID_Q_TYPES = new Set<QuizQuestionType>([
  "mcq",
  "true_false",
  "fill_blank",
  "short",
  "match",
  "scenario",
  "conceptual",
]);

/**
 * Normalizes any file extension, MIME type, or display label to the exact set
 * permitted by the Supabase `notes.file_type` CHECK constraint:
 * ('PDF', 'Document', 'Image', 'Presentation').
 */
export function normalizeNoteFileType(rawType?: string, fileName?: string): NoteFileType {
  const token = (rawType || "").trim().toLowerCase();
  const lowerName = (fileName || "").trim().toLowerCase();

  if (token === "pdf" || token === "application/pdf" || lowerName.endsWith(".pdf")) {
    return "PDF";
  }
  if (
    token === "presentation" ||
    token === "ppt" ||
    token === "pptx" ||
    token.includes("presentation") ||
    lowerName.endsWith(".pptx") ||
    lowerName.endsWith(".ppt")
  ) {
    return "Presentation";
  }
  if (
    token === "image" ||
    token.startsWith("image/") ||
    ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic"].includes(token) ||
    /\.(png|jpe?g|webp|gif|bmp|svg|heic)$/i.test(lowerName)
  ) {
    return "Image";
  }
  return "Document";
}

/**
 * Resolves a stable JWT signing secret across serverless instances (e.g. Vercel).
 * Uses explicit JWT_SECRET if present; otherwise derives a deterministic HMAC key
 * from configured server-side Supabase credentials so multi-lambda deployments never
 * reject valid tokens with 401 Unauthorized.
 */
export function resolveJwtSecret(
  env: Record<string, string | undefined>,
  fallbackSecret: string
): string {
  const explicit = env.JWT_SECRET?.trim();
  if (explicit) return explicit;

  const seed = [
    env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
    env.SUPABASE_URL?.trim(),
    env.OPENROUTER_API_KEY?.trim(),
    env.GEMINI_API_KEY?.trim(),
  ]
    .filter(Boolean)
    .join("::");

  if (seed) {
    return crypto
      .createHash("sha256")
      .update(`studyweb-jwt-v1::${seed}`)
      .digest("hex");
  }
  return fallbackSecret;
}

export type RawAiQuizQuestion = {
  type?: string;
  prompt?: string;
  options?: unknown[];
  matchPairs?: { left?: unknown; right?: unknown }[];
  answer?: string;
  explanation?: string;
};

export type NormalizedAiQuizQuestion = {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options?: string[];
  matchPairs?: { left: string; right: string }[];
  answer: string;
  explanation: string;
};

/**
 * Validates and normalizes AI-generated quiz questions so MCQ answers always match
 * one of the options verbatim (even if the model returned "B", "b)", or different casing),
 * True/False questions always have ["True", "False"], and malformed items are filtered out.
 */
export function normalizeAiQuizQuestions(
  rawList: RawAiQuizQuestion[] | undefined | null,
  maxCount = 12,
  allowedTypes?: QuizQuestionType[]
): NormalizedAiQuizQuestion[] {
  if (!Array.isArray(rawList)) return [];
  const cap = Math.max(1, Math.min(20, Math.round(maxCount) || 12));
  const allowedSet =
    Array.isArray(allowedTypes) && allowedTypes.length > 0
      ? new Set<QuizQuestionType>(allowedTypes.filter((t) => VALID_Q_TYPES.has(t)))
      : null;
  const results: NormalizedAiQuizQuestion[] = [];

  for (const q of rawList) {
    if (results.length >= cap) break;
    if (!q || typeof q.prompt !== "string" || typeof q.answer !== "string") continue;
    const prompt = q.prompt.trim();
    let answer = q.answer.trim();
    if (prompt.length < 8 || !answer) continue;

    const rawType = typeof q.type === "string" ? q.type.trim().toLowerCase() : "";
    let type: QuizQuestionType = VALID_Q_TYPES.has(rawType as QuizQuestionType)
      ? (rawType as QuizQuestionType)
      : Array.isArray(q.matchPairs) && q.matchPairs.length >= 2
        ? "match"
        : Array.isArray(q.options) && q.options.length >= 2
          ? "mcq"
          : allowedSet && !allowedSet.has("short")
            ? Array.from(allowedSet)[0]
            : "short";

    if (allowedSet && allowedSet.size > 0 && !allowedSet.has(type)) {
      continue;
    }

    let options: string[] | undefined;
    let matchPairs: { left: string; right: string }[] | undefined;

    if (type === "true_false") {
      options = ["True", "False"];
      answer = /^f(alse)?\b/i.test(answer) ? "False" : "True";
    } else if (type === "mcq") {
      const cleanedOpts = Array.isArray(q.options)
        ? [
            ...new Set(
              q.options
                .map((o) => String(o ?? "").trim())
                .filter((o) => o.length > 0)
            ),
          ].slice(0, 6)
        : [];
      if (cleanedOpts.length < 2) {
        if (allowedSet && !allowedSet.has("short")) continue;
        type = "short";
      } else {
        options = cleanedOpts;
        const exactMatch = options.find(
          (o) => o.toLowerCase() === answer.toLowerCase()
        );
        if (exactMatch) {
          answer = exactMatch;
        } else {
          // Resolve letter-style answers such as "A", "B.", "C)", "Option D"
          const letterMatch = answer.match(/^(?:option\s*)?([a-f])(?:[.):\s]|$)/i);
          if (letterMatch) {
            const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
            if (idx >= 0 && idx < options.length) {
              answer = options[idx];
            }
          } else {
            const partial = options.find(
              (o) =>
                o.toLowerCase().includes(answer.toLowerCase()) ||
                answer.toLowerCase().includes(o.toLowerCase())
            );
            answer = partial || options[0];
          }
        }
      }
    } else if (type === "match") {
      const pairs = Array.isArray(q.matchPairs)
        ? q.matchPairs
            .filter((p) => p && String(p.left ?? "").trim() && String(p.right ?? "").trim())
            .map((p) => ({
              left: String(p.left).trim(),
              right: String(p.right).trim(),
            }))
        : [];
      if (pairs.length >= 2) {
        matchPairs = pairs;
        answer = pairs.map((p) => `${p.left}=${p.right}`).join("; ");
      } else {
        if (allowedSet && !allowedSet.has("short")) continue;
        type = "short";
      }
    }

    results.push({
      id: crypto.randomUUID(),
      type,
      prompt,
      options,
      matchPairs,
      answer,
      explanation: typeof q.explanation === "string" ? q.explanation.trim() : "",
    });
  }

  return results;
}

/**
 * Grades a quiz question answer on a consistent 0..100 point scale.
 */
export function gradeQuizAnswer(
  q: Pick<WorkspaceQuizQuestion, "type" | "answer" | "matchPairs">,
  rawAnswer: string
): { correct: boolean; points: number } {
  const given = (rawAnswer || "").trim().toLowerCase();
  const expected = (q.answer || "").trim().toLowerCase();

  if (q.type === "mcq" || q.type === "true_false") {
    const correct = given.length > 0 && given === expected;
    return { correct, points: correct ? 100 : 0 };
  }

  if (q.type === "fill_blank") {
    const correct =
      given.length > 0 &&
      (given === expected ||
        (expected.includes(given) && given.length >= Math.min(3, expected.length)));
    return { correct, points: correct ? 100 : 0 };
  }

  if (q.type === "match" && q.matchPairs?.length) {
    const expectedPairs = q.matchPairs.map(
      (p) => `${p.left.trim().toLowerCase()}=${p.right.trim().toLowerCase()}`
    );
    const matched = expectedPairs.filter((pair) => given.includes(pair)).length;
    const points = Math.round((matched / expectedPairs.length) * 100);
    return { correct: points >= 80, points };
  }

  if (!given) return { correct: false, points: 0 };
  if (given === expected) return { correct: true, points: 100 };

  const stopWords = new Set([
    "the",
    "and",
    "for",
    "that",
    "this",
    "with",
    "from",
    "are",
    "was",
    "were",
    "have",
    "has",
    "into",
    "about",
    "when",
    "what",
    "which",
    "their",
    "they",
    "them",
    "your",
    "more",
    "than",
    "then",
  ]);
  const expectedTokens = [
    ...new Set(
      expected
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !stopWords.has(w))
    ),
  ];
  if (expectedTokens.length === 0) {
    const ok = given.length >= 6;
    return { correct: ok, points: ok ? 100 : 0 };
  }
  const hits = expectedTokens.filter((tok) => given.includes(tok)).length;
  const ratio = hits / Math.min(expectedTokens.length, 6);
  const points = Math.min(100, Math.round(ratio * 100));
  return { correct: points >= 60, points };
}
