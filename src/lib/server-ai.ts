import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  OPENROUTER_CHAT_COMPLETIONS_URL,
  extractOpenRouterReplyText,
  resolveOpenRouterMaxTokens,
  resolveOpenRouterModel,
} from "@/lib/ai-tutor";

const GEMINI_STUDY_MODEL = "gemini-4-hydrogen";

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
  maxTokens: number
): Promise<T | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const res = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": getOpenRouterReferer(),
      "X-Title": "StudyWeb AI Engine",
    },
    body: JSON.stringify({
      model: resolveOpenRouterModel(process.env.OPENROUTER_MODEL),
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
    console.error("[StudyWeb OpenRouter JSON error]", res.status, errText.slice(0, 240));
    return null;
  }

  const payload = await res.json().catch(() => null);
  const { text } = extractOpenRouterReplyText(payload);
  return text ? extractJsonFromAiText<T>(text) : null;
}

export async function callStudyAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 2200
): Promise<T | null> {
  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const response = await gemini.models.generateContent({
        model: GEMINI_STUDY_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          maxOutputTokens: maxTokens,
          temperature: 0.35,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const raw = response.text || "";
      const parsed = extractJsonFromAiText<T>(raw);
      if (parsed) return parsed;
    } catch (err) {
      console.error(
        "[StudyWeb Gemini JSON error]",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  return callOpenRouterJson<T>(systemPrompt, userPrompt, maxTokens);
}

export async function extractDocumentTextWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string | null> {
  const gemini = getGeminiClient();
  if (!gemini) return null;

  try {
    const response = await gemini.models.generateContent({
      model: GEMINI_STUDY_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: mimeType || "application/octet-stream",
            data: buffer.toString("base64"),
          },
        },
        {
          text: `Extract all readable study text, headings, formulas, bullet points, and key concepts from "${fileName}". Return clean plain text preserving section structure without commentary.`,
        },
      ],
      config: {
        maxOutputTokens: 3200,
        temperature: 0.1,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const text = (response.text || "").trim();
    return text.length >= 20 ? text.slice(0, 45000) : null;
  } catch (err) {
    console.error(
      "[StudyWeb Gemini document extraction error]",
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}
