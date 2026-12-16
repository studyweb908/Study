import { GoogleGenAI } from "@google/genai";
import {
  OPENROUTER_CHAT_COMPLETIONS_URL,
  buildOpenRouterMessages,
  extractOpenRouterReplyText,
  resolveOpenRouterMaxTokens,
  resolveOpenRouterModel,
  type TutorHistoryItem,
} from "@/lib/ai-tutor";
import { inferImageMimeType } from "@/lib/url-safety";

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
        if (
          res.status === 400 ||
          res.status === 402 ||
          res.status === 404 ||
          res.status === 429 ||
          res.status >= 500
        ) {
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

export async function callStudyAiChat(params: {
  systemInstruction: string;
  history: TutorHistoryItem[];
  message: string;
  maxTokens?: number;
}): Promise<{ reply: string; model: string } | null> {
  lastStudyAiError = "";
  const errors: string[] = [];
  const maxTokens = params.maxTokens ?? 1600;

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const transcriptParts: string[] = [];
      if (params.history.length > 0) {
        transcriptParts.push("Prior conversation:");
        for (const turn of params.history) {
          transcriptParts.push(
            `${turn.role === "user" ? "Student" : "AI Tutor"}: ${turn.content}`
          );
        }
        transcriptParts.push("");
      }
      transcriptParts.push(`Student's current question: ${params.message}`);

      const interaction = await gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        system_instruction: params.systemInstruction,
        input: transcriptParts.join("\n"),
        generation_config: {
          thinking_level: "low",
        },
      });
      const reply = extractInteractionText(interaction).trim();
      if (reply) {
        return { reply, model: GEMINI_STUDY_MODEL };
      }
      errors.push("Gemini returned an empty tutor reply");
    } catch (err) {
      errors.push(`Gemini chat error: ${sanitizeAiError(err)}`);
      console.error(
        "[StudyWeb Gemini Interactions chat error]",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (apiKey) {
    const primaryModel = resolveOpenRouterModel(process.env.OPENROUTER_MODEL);
    const candidateModels = [...new Set([primaryModel, "openrouter/free"])];
    const messages = buildOpenRouterMessages(
      params.systemInstruction,
      params.history,
      params.message
    );

    for (const model of candidateModels) {
      try {
        const res = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": getOpenRouterReferer(),
            "X-Title": "StudyWeb AI Tutor",
          },
          body: JSON.stringify({
            model,
            max_tokens: resolveOpenRouterMaxTokens(
              process.env.OPENROUTER_MAX_TOKENS,
              maxTokens
            ),
            temperature: 0.4,
            messages,
          }),
          signal: AbortSignal.timeout(45000),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          errors.push(`OpenRouter(${model}) HTTP ${res.status}: ${sanitizeAiError(errText)}`);
          if (
            res.status === 400 ||
            res.status === 402 ||
            res.status === 404 ||
            res.status === 429 ||
            res.status >= 500
          ) {
            continue;
          }
          break;
        }

        const payload = await res.json().catch(() => null);
        const { text } = extractOpenRouterReplyText(payload);
        if (text) {
          return { reply: text, model };
        }
        errors.push(`OpenRouter(${model}) returned empty chat output`);
      } catch (err) {
        errors.push(`OpenRouter(${model}) error: ${sanitizeAiError(err)}`);
      }
    }
  }

  lastStudyAiError = errors.join(" | ").slice(0, 260);
  return null;
}

async function extractImageWithOpenRouter(
  buffer: Buffer,
  resolvedMime: string,
  promptText: string,
  errors: string[]
): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const rawEnvVisionModel = process.env.OPENROUTER_VISION_MODEL?.trim();
  const isImageGenerationModel =
    Boolean(rawEnvVisionModel) &&
    /(-image$|imagen|dall-e|flux|stable-diffusion)/i.test(rawEnvVisionModel || "");
  const envVisionModel = isImageGenerationModel ? undefined : rawEnvVisionModel;
  const candidateModels = [
    ...new Set(
      [
        envVisionModel,
        "google/gemini-2.5-flash",
        "google/gemini-2.0-flash-001",
        "openai/gpt-4o-mini",
        "google/gemma-3-27b-it:free",
        "google/gemma-3-12b-it:free",
        "mistralai/mistral-small-3.1-24b-instruct:free",
        "nvidia/nemotron-nano-12b-v2-vl:free",
      ].filter((m): m is string => Boolean(m))
    ),
  ];

  const dataUrl = `data:${resolvedMime};base64,${buffer.toString("base64")}`;

  for (const model of candidateModels) {
    try {
      const res = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": getOpenRouterReferer(),
          "X-Title": "StudyWeb Vision Engine",
        },
        body: JSON.stringify({
          model,
          max_tokens: resolveOpenRouterMaxTokens(
            process.env.OPENROUTER_MAX_TOKENS,
            2400
          ),
          temperature: 0.2,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptText },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        errors.push(
          `OpenRouter Vision(${model}) HTTP ${res.status}: ${sanitizeAiError(errText)}`
        );
        if (
          res.status === 400 ||
          res.status === 402 ||
          res.status === 404 ||
          res.status === 429 ||
          res.status >= 500
        ) {
          continue;
        }
        break;
      }

      const payload = await res.json().catch(() => null);
      const { text } = extractOpenRouterReplyText(payload);
      if (text && text.trim().length >= 20) {
        return text.trim().slice(0, 45000);
      }
      errors.push(`OpenRouter Vision(${model}) returned empty output`);
    } catch (err) {
      errors.push(`OpenRouter Vision(${model}) error: ${sanitizeAiError(err)}`);
    }
  }

  return null;
}

export async function extractDocumentTextWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string | null> {
  lastStudyAiError = "";
  const errors: string[] = [];

  const rawMime = (mimeType || "").split(";")[0].trim().toLowerCase();
  const isImage =
    rawMime.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(fileName);
  const resolvedMime = isImage
    ? inferImageMimeType(rawMime, fileName)
    : rawMime || "application/pdf";

  const promptText = isImage
    ? `Analyze ONLY what is actually visible in this uploaded image ("${fileName}").
Provide accurate, grounded study notes structured clearly into:
1. Visual Overview: Describe the exact subject, diagram, chart, photo, slide, or scene shown in the image.
2. Transcribed Text, Labels & Formulas: Transcribe all visible headings, labels, equations, numbers, annotations, and captions verbatim.
3. Key Concepts & Takeaways: Summarize the core factual study concepts directly demonstrated by this image.

CRITICAL RULES:
- Base every single sentence strictly on what you actually see in the image.
- NEVER guess, invent, or substitute an unrelated topic or generic textbook subject.`
    : `Extract all readable study text, headings, formulas, bullet points, tables, and key concepts from "${fileName}". Return clean plain text preserving section structure without inventing any content that is not in the document.`;

  const gemini = getGeminiClient();
  if (gemini) {
    try {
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
            text: promptText,
          },
          mediaBlock,
        ],
        generation_config: {
          thinking_level: "low",
        },
      });

      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 45_000)
      );
      const interaction = await Promise.race([extractionPromise, timeoutPromise]);
      if (!interaction) {
        errors.push(`Gemini visual analysis timed out for "${fileName}".`);
        console.warn("[StudyWeb Gemini document extraction timed out]", fileName);
      } else {
        const text = extractInteractionText(interaction).trim();
        if (text.length >= 20) {
          return text.slice(0, 45000);
        }
        errors.push(`Gemini returned no readable content for "${fileName}".`);
      }
    } catch (err) {
      errors.push(`Gemini visual analysis failed: ${sanitizeAiError(err)}`);
      console.error(
        "[StudyWeb Gemini document extraction error]",
        err instanceof Error ? err.message : String(err)
      );
    }
  } else {
    errors.push("GEMINI_API_KEY is not configured.");
  }

  if (isImage) {
    const openRouterVisionText = await extractImageWithOpenRouter(
      buffer,
      resolvedMime,
      promptText,
      errors
    );
    if (openRouterVisionText) {
      return openRouterVisionText;
    }
  }

  lastStudyAiError =
    errors.length > 0
      ? errors.join(" | ").slice(0, 260)
      : "No AI vision provider is configured (GEMINI_API_KEY or OPENROUTER_API_KEY).";
  return null;
}
