import { GoogleGenAI } from "@google/genai";
import {
  OPENROUTER_CHAT_COMPLETIONS_URL,
  extractOpenRouterReplyText,
  resolveOpenRouterMaxTokens,
  resolveOpenRouterModel,
} from "@/lib/ai-tutor";

export {
  normalizeAiQuizQuestions,
  type NormalizedAiQuizQuestion,
  type RawAiQuizQuestion,
} from "@/lib/study-validation";

const GEMINI_STUDY_MODEL = "gemini-4-hydrogen";
let lastStudyAiError = "";

function sanitizeAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "");
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/sk-[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/key=[^&\s]+/gi, "key=[REDACTED]")
    .slice(0, 220);
}

export function getLastStudyAiError(): string {
  return lastStudyAiError;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export function isStudyAiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.OPENROUTER_API_KEY?.trim()
  );
}

function getOpenRouterReferer(): string {
  return (
    process.env.CLIENT_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://studyweb.app"
  );
}

export function extractJsonFromAiText<T>(rawText: string): T | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const startObj = candidate.indexOf("{");
    const endObj = candidate.lastIndexOf("}");
    if (startObj >= 0 && endObj > startObj) {
      try {
        return JSON.parse(candidate.slice(startObj, endObj + 1)) as T;
      } catch {
        // Fall through to array extraction
      }
    }
    const startArr = candidate.indexOf("[");
    const endArr = candidate.lastIndexOf("]");
    if (startArr >= 0 && endArr > startArr) {
      try {
        return JSON.parse(candidate.slice(startArr, endArr + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOpenRouterJson<T>(
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
  errors: string[]
): Promise<T | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const primaryModel = resolveOpenRouterModel(process.env.OPENROUTER_MODEL);
  const candidateModels = [...new Set([primaryModel, "openrouter/free"])];

  for (const model of candidateModels) {
    try {
      const res = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": getOpenRouterReferer(),
          "X-Title": "StudyWeb AI Engine",
        },
        body: JSON.stringify({
          model,
          max_tokens: resolveOpenRouterMaxTokens(
            process.env.OPENROUTER_MAX_TOKENS,
            maxTokens
          ),
          temperature: 0.35,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        errors.push(`OpenRouter(${model}) HTTP ${res.status}: ${sanitizeAiError(errText)}`);
        console.error("[StudyWeb OpenRouter JSON error]", model, res.status, errText.slice(0, 240));
        // Retry with fallback router on rate-limit, upstream error, or missing model
        if (res.status === 429 || res.status === 404 || res.status >= 500) {
          continue;
        }
        return null;
      }

      const payload = await res.json().catch(() => null);
      const { text } = extractOpenRouterReplyText(payload);
      const parsed = text ? extractJsonFromAiText<T>(text) : null;
      if (parsed) return parsed;
      errors.push(`OpenRouter(${model}) returned non-JSON output`);
    } catch (err) {
      errors.push(`OpenRouter(${model}) error: ${sanitizeAiError(err)}`);
      console.error(
        "[StudyWeb OpenRouter JSON error]",
        model,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  return null;
}

export type StudyAiJsonOptions = {
  thinkingLevel?: "minimal" | "low" | "medium" | "high";
  schema?: Record<string, unknown>;
};

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== "object") return "";
  const record = interaction as {
    output_text?: unknown;
    outputs?: unknown;
    steps?: unknown;
  };
  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text;
  }
  if (Array.isArray(record.outputs)) {
    const joined = record.outputs
      .filter(
        (o): o is { type?: string; text: string } =>
          Boolean(o) &&
          typeof o === "object" &&
          (o as { type?: string }).type === "text" &&
          typeof (o as { text?: unknown }).text === "string"
      )
      .map((o) => o.text)
      .join("\n")
      .trim();
    if (joined) return joined;
  }
  if (Array.isArray(record.steps)) {
    const chunks: string[] = [];
    for (const step of record.steps) {
      if (!step || typeof step !== "object") continue;
      const s = step as { type?: string; text?: unknown; content?: unknown };
      if (s.type === "text" && typeof s.text === "string") {
        chunks.push(s.text);
      } else if (Array.isArray(s.content)) {
        for (const block of s.content) {
          if (
            block &&
            typeof block === "object" &&
            (block as { type?: string }).type === "text" &&
            typeof (block as { text?: unknown }).text === "string"
          ) {
            chunks.push((block as { text: string }).text);
          }
        }
      }
    }
    const joined = chunks.join("\n").trim();
    if (joined) return joined;
  }
  return "";
}

export async function callStudyAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 2400,
  options: StudyAiJsonOptions = {}
): Promise<T | null> {
  lastStudyAiError = "";
  const errors: string[] = [];
  const gemini = getGeminiClient();
  if (gemini) {
    const thinkingLevel =
      options.thinkingLevel === "minimal" ? "low" : options.thinkingLevel ?? "low";

    // Attempt 1: structured JSON via Interactions API response_format
    try {
      const interaction = await gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        system_instruction: systemPrompt,
        input: userPrompt,
        response_format: options.schema
          ? {
              type: "text",
              mime_type: "application/json",
              schema: options.schema,
            }
          : {
              type: "text",
              mime_type: "application/json",
            },
        generation_config: {
          thinking_level: thinkingLevel,
        },
      });

      const raw = extractInteractionText(interaction);
      const parsed = extractJsonFromAiText<T>(raw);
      if (parsed) return parsed;
      errors.push(
        raw
          ? `Gemini returned non-JSON text (${raw.slice(0, 60)})`
          : "Gemini returned an empty response"
      );
    } catch (err) {
      errors.push(`Gemini error: ${sanitizeAiError(err)}`);
      console.error(
        "[StudyWeb Gemini Interactions JSON error]",
        err instanceof Error ? err.message : String(err)
      );
    }

    // Attempt 2: plain Interactions API call with explicit JSON instruction
    try {
      const interaction = await gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        system_instruction: `${systemPrompt}\n\nIMPORTANT: Return ONLY a single valid JSON object with no markdown fences or commentary.`,
        input: userPrompt,
        generation_config: {
          thinking_level: thinkingLevel,
        },
      });

      const raw = extractInteractionText(interaction);
      const parsed = extractJsonFromAiText<T>(raw);
      if (parsed) return parsed;
      errors.push(
        raw
          ? `Gemini retry returned non-JSON text (${raw.slice(0, 60)})`
          : "Gemini retry returned an empty response"
      );
    } catch (err) {
      errors.push(`Gemini retry error: ${sanitizeAiError(err)}`);
      console.error(
        "[StudyWeb Gemini Interactions retry error]",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const openRouterResult = await callOpenRouterJson<T>(
    systemPrompt,
    userPrompt,
    maxTokens,
    errors
  );
  if (openRouterResult) return openRouterResult;

  lastStudyAiError = errors.join(" | ").slice(0, 260);
  return null;
}

export async function extractDocumentTextWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string | null> {
  const gemini = getGeminiClient();
  if (!gemini) return null;

  try {
    const resolvedMime = mimeType || "application/octet-stream";
    const isImage = resolvedMime.startsWith("image/");
    const mediaBlock = isImage
      ? {
          type: "image" as const,
          data: buffer.toString("base64"),
          mime_type: resolvedMime,
        }
      : {
          type: "document" as const,
          data: buffer.toString("base64"),
          mime_type: resolvedMime,
        };

    const extractionPromise = gemini.interactions.create({
      model: GEMINI_STUDY_MODEL,
      store: false,
      input: [
        {
          type: "text",
          text: `Extract all readable study text, headings, formulas, bullet points, and key concepts from "${fileName}". Return clean plain text preserving section structure without commentary.`,
        },
        mediaBlock,
      ],
      generation_config: {
        thinking_level: "low",
      },
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 30_000)
    );
    const interaction = await Promise.race([extractionPromise, timeoutPromise]);
    if (!interaction) {
      console.warn("[StudyWeb Gemini document extraction timed out]", fileName);
      return null;
    }

    const text = extractInteractionText(interaction).trim();
    return text.length >= 20 ? text.slice(0, 45000) : null;
  } catch (err) {
    console.error(
      "[StudyWeb Gemini document extraction error]",
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}
