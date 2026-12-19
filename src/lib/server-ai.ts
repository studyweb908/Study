import { GoogleGenAI } from "@google/genai";
import {
  OPENROUTER_CHAT_COMPLETIONS_URL,
  buildOpenRouterMessages,
  extractOpenRouterReplyText,
  resolveOpenRouterMaxTokens,
  resolveOpenRouterModel,
  type TutorHistoryItem,
} from "@/lib/ai-tutor";
import {
  inferVideoMimeType,
  looksLikeAiRefusal,
  sanitizeGeneratedMaterialTitle,
} from "@/lib/material-analysis";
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

function getOpenRouterVisionCandidates(onlineOnly = false): string[] {
  const rawEnvVisionModel = process.env.OPENROUTER_VISION_MODEL?.trim();
  const isImageGenerationModel =
    Boolean(rawEnvVisionModel) &&
    /(-image$|imagen|dall-e|flux|stable-diffusion)/i.test(rawEnvVisionModel || "");
  const envVisionModel = isImageGenerationModel ? undefined : rawEnvVisionModel;
  const primaryModel = resolveOpenRouterModel(process.env.OPENROUTER_MODEL);

  if (onlineOnly) {
    const primaryOnline = primaryModel.includes(":online")
      ? primaryModel
      : `${primaryModel}:online`;
    return [
      ...new Set(
        [primaryOnline, "google/gemini-2.5-flash-lite:online", primaryModel].filter(Boolean)
      ),
    ];
  }

  return [
    ...new Set(
      [
        primaryModel,
        envVisionModel,
        "google/gemini-2.5-flash-lite",
        "openai/gpt-4o-mini",
        "google/gemma-3-27b-it:free",
        "google/gemma-3-12b-it:free",
        "mistralai/mistral-small-3.1-24b-instruct:free",
        "openrouter/free",
      ].filter((m): m is string => Boolean(m))
    ),
  ];
}

export type AnalyzedMediaResult = {
  suggestedTitle: string;
  content: string;
};

function parseTitleAndAnalysis(rawText: string, fallbackTitle: string): AnalyzedMediaResult | null {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length < 20 || looksLikeAiRefusal(trimmed)) {
    return null;
  }

  const parsed = extractJsonFromAiText<{
    suggestedTitle?: string;
    title?: string;
    analysis?: string;
    content?: string;
  }>(trimmed);

  if (parsed && typeof parsed === "object") {
    const body = (parsed.analysis || parsed.content || "").trim();
    if (body.length >= 20 && !looksLikeAiRefusal(body)) {
      return {
        suggestedTitle: sanitizeGeneratedMaterialTitle(
          parsed.suggestedTitle || parsed.title,
          fallbackTitle
        ),
        content: body.slice(0, 45_000),
      };
    }
  }

  // Fallback if model returned clean Markdown/text rather than JSON
  const titleMatch = trimmed.match(/^#\s+([^\n]{4,100})/m) || trimmed.match(/^Title:\s*([^\n]{4,100})/im);
  return {
    suggestedTitle: sanitizeGeneratedMaterialTitle(titleMatch?.[1], fallbackTitle),
    content: trimmed.slice(0, 45_000),
  };
}

async function callOpenRouterMultimodalAnalysis(params: {
  promptText: string;
  fallbackTitle: string;
  images?: { buffer: Buffer; mimeType: string }[];
  fileData?: { buffer: Buffer; mimeType: string; fileName: string };
  online?: boolean;
  errors: string[];
}): Promise<AnalyzedMediaResult | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const candidateModels = getOpenRouterVisionCandidates(Boolean(params.online));
  const contentParts: Record<string, unknown>[] = [
    { type: "text", text: params.promptText },
  ];

  for (const img of params.images || []) {
    contentParts.push({
      type: "image_url",
      image_url: {
        url: `data:${img.mimeType};base64,${img.buffer.toString("base64")}`,
      },
    });
  }

  if (params.fileData) {
    contentParts.push({
      type: "file",
      file: {
        filename: params.fileData.fileName,
        file_data: `data:${params.fileData.mimeType};base64,${params.fileData.buffer.toString("base64")}`,
      },
    });
  }

  for (const model of candidateModels) {
    try {
      const res = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": getOpenRouterReferer(),
          "X-Title": "StudyWeb Multimodal Analysis",
        },
        body: JSON.stringify({
          model,
          max_tokens: resolveOpenRouterMaxTokens(
            process.env.OPENROUTER_MAX_TOKENS,
            2048
          ),
          temperature: 0.2,
          messages: [
            {
              role: "user",
              content:
                contentParts.length === 1 ? params.promptText : contentParts,
            },
          ],
        }),
        signal: AbortSignal.timeout(50000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        params.errors.push(
          `OpenRouter Multimodal(${model}) HTTP ${res.status}: ${sanitizeAiError(errText)}`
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
      if (text && looksLikeAiRefusal(text)) {
        params.errors.push(`OpenRouter Multimodal(${model}) returned vision refusal`);
        continue;
      }
      const parsed = text ? parseTitleAndAnalysis(text, params.fallbackTitle) : null;
      if (parsed) {
        return parsed;
      }
      params.errors.push(`OpenRouter Multimodal(${model}) returned empty or unreadable output`);
    } catch (err) {
      params.errors.push(`OpenRouter Multimodal(${model}) error: ${sanitizeAiError(err)}`);
    }
  }

  return null;
}

export async function analyzeMediaMaterialWithAi(params: {
  buffer?: Buffer;
  mimeType: string;
  fileName: string;
  mediaKind: "image" | "video" | "pdf";
  frameImages?: { buffer: Buffer; mimeType: string; timestampLabel?: string }[];
}): Promise<AnalyzedMediaResult | null> {
  lastStudyAiError = "";
  const errors: string[] = [];
  const rawMime = (params.mimeType || "").split(";")[0].trim().toLowerCase();

  const resolvedMime =
    params.mediaKind === "image"
      ? inferImageMimeType(rawMime, params.fileName)
      : params.mediaKind === "video"
        ? inferVideoMimeType(rawMime, params.fileName)
        : "application/pdf";

  const promptText =
    params.mediaKind === "image"
      ? `Analyze ONLY what is actually visible in this uploaded study image ("${params.fileName}").
Return ONLY valid JSON:
{
  "suggestedTitle": "Concise 3 to 8 word descriptive academic title naming the exact subject shown in the image",
  "analysis": "Detailed grounded Markdown study notes with 3 sections:\\n1. Visual Overview: exact subject, diagram, chart, slide, photo, or equation shown.\\n2. Transcribed Text, Labels & Formulas: verbatim visible text, headings, labels, numbers, and equations.\\n3. Key Concepts & Takeaways: factual study concepts directly demonstrated by the image."
}
CRITICAL RULES:
- Base every sentence strictly on what is visible in the image.
- NEVER invent unrelated topics or say you cannot view the image.`
      : params.mediaKind === "video"
        ? `Analyze this uploaded educational video ("${params.fileName}")${
            params.frameImages?.length
              ? ` using the ${params.frameImages.length} extracted video keyframes shown in chronological order (${params.frameImages
                  .map((f, idx) => f.timestampLabel || `Frame ${idx + 1}`)
                  .join(", ")})`
              : ""
          }.
Return ONLY valid JSON:
{
  "suggestedTitle": "Concise 3 to 8 word descriptive title summarizing the exact topic taught or shown in the video",
  "analysis": "Comprehensive Markdown study notes covering:\\n1. Video Topic & Overview: what the video demonstrates or explains across frames.\\n2. On-Screen Text, Slides, Diagrams & Formulas: transcribe all visible headings, labels, equations, code, or captions seen in the frames.\\n3. Sequence & Key Concepts: step-by-step progression and core exam takeaways from the video."
}
CRITICAL RULES:
- Ground every claim strictly in the visual/audio content of this video.
- NEVER invent unrelated topics or refuse analysis.`
        : `Extract and organize all readable study content from the uploaded PDF ("${params.fileName}").
Return ONLY valid JSON:
{
  "suggestedTitle": "Concise 3 to 8 word descriptive academic title matching the document topic",
  "analysis": "Clean, comprehensive Markdown study notes preserving headings, definitions, formulas, tables, and key points from the document."
}`;

  const gemini = getGeminiClient();
  if (gemini && params.buffer) {
    try {
      const mediaBlock =
        params.mediaKind === "image"
          ? {
              type: "image" as const,
              data: params.buffer.toString("base64"),
              mime_type: resolvedMime,
            }
          : params.mediaKind === "video"
            ? {
                type: "video" as const,
                data: params.buffer.toString("base64"),
                mime_type: resolvedMime,
              }
            : {
                type: "document" as const,
                data: params.buffer.toString("base64"),
                mime_type: "application/pdf",
              };

      const extractionPromise = gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        input: [
          { type: "text", text: promptText },
          mediaBlock,
        ],
        generation_config: {
          thinking_level: "low",
        },
      });

      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 50_000)
      );
      const interaction = await Promise.race([extractionPromise, timeoutPromise]);
      if (!interaction) {
        errors.push(`Gemini analysis timed out for "${params.fileName}".`);
      } else {
        const raw = extractInteractionText(interaction).trim();
        const parsed = parseTitleAndAnalysis(raw, params.fileName);
        if (parsed) {
          return parsed;
        }
        errors.push(`Gemini returned no readable analysis for "${params.fileName}".`);
      }
    } catch (err) {
      errors.push(`Gemini media analysis failed: ${sanitizeAiError(err)}`);
    }
  } else if (!gemini) {
    errors.push("GEMINI_API_KEY is not configured.");
  }

  if (params.mediaKind === "image" && params.buffer) {
    const res = await callOpenRouterMultimodalAnalysis({
      promptText,
      fallbackTitle: params.fileName,
      images: [{ buffer: params.buffer, mimeType: resolvedMime }],
      errors,
    });
    if (res) return res;
  } else if (params.mediaKind === "video") {
    if (params.frameImages && params.frameImages.length > 0) {
      const res = await callOpenRouterMultimodalAnalysis({
        promptText,
        fallbackTitle: params.fileName,
        images: params.frameImages.map((f) => ({ buffer: f.buffer, mimeType: f.mimeType })),
        errors,
      });
      if (res) return res;
    }
  } else if (params.mediaKind === "pdf" && params.buffer) {
    const res = await callOpenRouterMultimodalAnalysis({
      promptText,
      fallbackTitle: params.fileName,
      fileData: { buffer: params.buffer, mimeType: "application/pdf", fileName: params.fileName },
      errors,
    });
    if (res) return res;
  }

  lastStudyAiError =
    errors.length > 0
      ? errors.join(" | ").slice(0, 260)
      : "No multimodal AI provider is configured (GEMINI_API_KEY or OPENROUTER_API_KEY).";
  return null;
}

export async function analyzeYouTubeVideoWithAi(params: {
  videoUrl: string;
  videoId: string;
  oembedTitle?: string;
  author?: string;
  shortDescription?: string;
  transcript?: string;
  thumbnailBuffer?: Buffer | null;
  thumbnailMime?: string;
}): Promise<AnalyzedMediaResult | null> {
  lastStudyAiError = "";
  const errors: string[] = [];
  const fallbackTitle = params.oembedTitle?.trim() || `YouTube Lesson (${params.videoId})`;

  const contextLines = [
    `YouTube URL: ${params.videoUrl}`,
    params.oembedTitle ? `Video Title: ${params.oembedTitle}` : "",
    params.author ? `Channel / Creator: ${params.author}` : "",
    params.shortDescription
      ? `Video Description:\n${params.shortDescription.slice(0, 2500)}`
      : "",
    params.transcript
      ? `Captions / Transcript:\n${params.transcript.slice(0, 12000)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptText = `Analyze the educational content of this YouTube video and create structured study notes for a student workspace.
${contextLines}

Return ONLY valid JSON:
{
  "suggestedTitle": "Clear, descriptive 4 to 10 word study material title based on the video topic",
  "analysis": "Thorough, accurate Markdown study guide covering:\\n1. Video Overview & Core Thesis: what the video teaches.\\n2. Section / Topic Breakdown: key mechanisms, definitions, examples, and step-by-step explanations covered in the video.\\n3. Key Takeaways & Exam Review Points: high-yield facts and concepts to remember."
}
CRITICAL RULES:
- Ground your notes in the actual video content, transcript/captions, web search context, and visual thumbnail.
- NEVER refuse with "I cannot watch videos" or return generic filler.`;

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const inputParts: Array<
        | { type: "text"; text: string }
        | { type: "video"; uri: string }
        | { type: "image"; data: string; mime_type: string }
      > = [{ type: "text", text: promptText }];

      inputParts.push({ type: "video", uri: params.videoUrl });
      if (params.thumbnailBuffer) {
        inputParts.push({
          type: "image",
          data: params.thumbnailBuffer.toString("base64"),
          mime_type: params.thumbnailMime || "image/jpeg",
        });
      }

      const interaction = await gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        input: inputParts,
        tools: [{ type: "url_context" }],
        generation_config: {
          thinking_level: "low",
        },
      });
      const raw = extractInteractionText(interaction).trim();
      const parsed = parseTitleAndAnalysis(raw, fallbackTitle);
      if (parsed) return parsed;
      errors.push("Gemini returned empty YouTube analysis");
    } catch (err) {
      errors.push(`Gemini YouTube error: ${sanitizeAiError(err)}`);
    }
  }

  const images = params.thumbnailBuffer
    ? [
        {
          buffer: params.thumbnailBuffer,
          mimeType: params.thumbnailMime || "image/jpeg",
        },
      ]
    : undefined;

  const onlineResult = await callOpenRouterMultimodalAnalysis({
    promptText,
    fallbackTitle,
    images,
    online: true,
    errors,
  });
  if (onlineResult) return onlineResult;

  // Fallback to standard OpenRouter multimodal when transcript/oEmbed context is already rich
  if (params.transcript || params.oembedTitle) {
    const standardResult = await callOpenRouterMultimodalAnalysis({
      promptText,
      fallbackTitle,
      images,
      online: false,
      errors,
    });
    if (standardResult) return standardResult;
  }

  lastStudyAiError = errors.join(" | ").slice(0, 260);
  return null;
}

export async function generateMaterialTitleFromText(
  extractedText: string,
  fallbackTitle: string
): Promise<string> {
  const cleanFallback = sanitizeGeneratedMaterialTitle(undefined, fallbackTitle);
  const sample = (extractedText || "").trim().slice(0, 2600);
  if (!sample || sample.length < 30 || !isStudyAiConfigured()) {
    return cleanFallback;
  }

  try {
    const res = await callStudyAiJson<{ suggestedTitle?: string; title?: string }>(
      `You name uploaded study materials clearly and concisely. Read the excerpt and return ONLY valid JSON: {"suggestedTitle": "Descriptive 3 to 8 word academic title"}. Never include file extensions.`,
      `Original filename/URL label: "${cleanFallback}"\n\nMaterial Excerpt:\n${sample}`,
      120,
      { thinkingLevel: "minimal" }
    );
    return sanitizeGeneratedMaterialTitle(
      res?.suggestedTitle || res?.title,
      cleanFallback
    );
  } catch {
    return cleanFallback;
  }
}

export async function extractDocumentTextWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string | null> {
  const rawMime = (mimeType || "").split(";")[0].trim().toLowerCase();
  const isImage =
    rawMime.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(fileName);
  const isVideo =
    rawMime.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(fileName);

  const res = await analyzeMediaMaterialWithAi({
    buffer,
    mimeType,
    fileName,
    mediaKind: isImage ? "image" : isVideo ? "video" : "pdf",
  });
  return res?.content ?? null;
}

export async function transcribeAudioWithAi(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}): Promise<string> {
  if (!params.buffer || params.buffer.length === 0) return "";
  const cleanMime = (params.mimeType || "audio/webm").split(";")[0].trim().toLowerCase();

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const form = new FormData();
      form.append(
        "file",
        new Blob([new Uint8Array(params.buffer)], { type: cleanMime }),
        params.fileName || "speech.webm"
      );
      form.append("model", "whisper-large-v3-turbo");
      form.append("response_format", "json");
      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
        },
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as { text?: unknown } | null;
        if (typeof data?.text === "string" && data.text.trim()) {
          return data.text.trim();
        }
      }
    } catch {
      // Fall through to Gemini audio transcription if configured
    }
  }

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const interaction = await gemini.interactions.create({
        model: GEMINI_STUDY_MODEL,
        store: false,
        input: [
          {
            type: "text",
            text: "Transcribe the spoken words in this audio recording verbatim as plain text. Return ONLY the transcribed speech, or an empty string if there is no clear speech.",
          },
          {
            type: "audio",
            data: params.buffer.toString("base64"),
            mime_type: cleanMime,
          },
        ],
        generation_config: {
          thinking_level: "low",
        },
      });
      const text = extractInteractionText(interaction).trim();
      if (text && !/^(\[silence\]|\(silence\)|none|empty)$/i.test(text)) {
        return text;
      }
    } catch {
      // Return empty string cleanly so UI prompts user gracefully
    }
  }

  return "";
}

