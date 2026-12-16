import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_OPENROUTER_MODEL,
  OPENROUTER_CHAT_COMPLETIONS_URL,
  buildOpenRouterMessages,
  buildTutorSystemInstruction,
  buildWorkspaceTutorSystemInstruction,
  classifyOpenRouterError,
  extractOpenRouterReplyText,
  extractRelevantNoteSources,
  extractRelevantWorkspaceSources,
  resolveOpenRouterMaxTokens,
  resolveOpenRouterModel,
  sanitizeChatHistory,
} from "./ai-tutor";

test("uses OpenRouter chat completions endpoint and respects OPENROUTER_MODEL / OPENROUTER_MAX_TOKENS", () => {
  assert.equal(OPENROUTER_CHAT_COMPLETIONS_URL, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(resolveOpenRouterModel(undefined), DEFAULT_OPENROUTER_MODEL);
  assert.equal(resolveOpenRouterModel("  openai/gpt-4o-mini  "), "openai/gpt-4o-mini");
  assert.equal(resolveOpenRouterMaxTokens(undefined), 1400);
  assert.equal(resolveOpenRouterMaxTokens("2048"), 2048);
  assert.equal(resolveOpenRouterMaxTokens("50"), 256);
  assert.equal(resolveOpenRouterMaxTokens("99999"), 8192);
});

test("sanitizeChatHistory strips welcome message, invalid roles, and leading assistant turns", () => {
  const result = sanitizeChatHistory([
    {
      role: "assistant",
      content:
        "Hi! I can explain topics from your notes. Ask a question and I will answer using your uploaded materials when available.",
    },
    { role: "system", content: "ignored" },
    { role: "assistant", content: "orphan assistant message" },
    { role: "user", content: "  What is osmosis?  " },
    {
      role: "assistant",
      content: "Osmosis is the movement of water across a semipermeable membrane.",
    },
    { role: "user", content: "   " },
  ]);

  assert.deepEqual(result, [
    { role: "user", content: "What is osmosis?" },
    {
      role: "assistant",
      content: "Osmosis is the movement of water across a semipermeable membrane.",
    },
  ]);
});

test("buildOpenRouterMessages builds system + multi-turn messages without duplicating tail user turn", () => {
  const history = [
    { role: "user" as const, content: "Explain ATP." },
    { role: "assistant" as const, content: "ATP stores chemical energy in cells." },
    { role: "user" as const, content: "How is it regenerated?" },
  ];

  const messages = buildOpenRouterMessages("System prompt", history, "How is it regenerated?");
  assert.equal(messages.length, 4);
  assert.deepEqual(messages[0], { role: "system", content: "System prompt" });
  assert.deepEqual(messages[1], { role: "user", content: "Explain ATP." });
  assert.deepEqual(messages[2], {
    role: "assistant",
    content: "ATP stores chemical energy in cells.",
  });
  assert.deepEqual(messages[3], { role: "user", content: "How is it regenerated?" });
});

test("extractOpenRouterReplyText supports string content, part arrays, and embedded error payloads", () => {
  assert.deepEqual(
    extractOpenRouterReplyText({
      choices: [{ message: { content: "  Mitosis divides a nucleus into two identical nuclei.  " } }],
    }),
    { text: "Mitosis divides a nucleus into two identical nuclei." }
  );

  assert.deepEqual(
    extractOpenRouterReplyText({
      choices: [
        {
          message: {
            content: [
              { type: "text", text: "Step 1: Prophase. " },
              { type: "text", text: "Step 2: Metaphase." },
            ],
          },
        },
      ],
    }),
    { text: "Step 1: Prophase. Step 2: Metaphase." }
  );

  const errRes = extractOpenRouterReplyText({
    error: { code: 429, message: "Rate limit exceeded" },
  });
  assert.equal(errRes.text, "");
  assert.equal(errRes.upstreamError?.code, 429);
  assert.equal(errRes.upstreamError?.message, "Rate limit exceeded");
});

test("buildTutorSystemInstruction includes note context when provided", () => {
  const withNote = buildTutorSystemInstruction({
    title: "Cell Biology Ch. 3",
    extractedText: "Mitochondria generate most of the cell's supply of ATP.",
  });
  assert.match(withNote, /Cell Biology Ch\. 3/);
  assert.match(withNote, /Mitochondria generate most of the cell's supply of ATP/);

  const general = buildTutorSystemInstruction(null);
  assert.doesNotMatch(general, /ATTACHED NOTE CONTENT/);
});

test("extractRelevantNoteSources ranks matching paragraphs ahead of unrelated opening text", () => {
  const note = {
    title: "Biology Notes",
    extractedText: [
      "Chapter 1 introduces laboratory safety rules, microscope handling, and slide preparation techniques.",
      "Photosynthesis occurs in chloroplasts where chlorophyll absorbs sunlight to convert carbon dioxide and water into glucose and oxygen.",
      "Cell division proceeds through prophase, metaphase, anaphase, and telophase during mitosis.",
    ].join("\n\n"),
  };

  const sources = extractRelevantNoteSources(note, "Where does chlorophyll absorb sunlight?");
  assert.equal(sources.length, 1);
  assert.equal(sources[0].title, "Biology Notes");
  assert.match(sources[0].excerpt, /chlorophyll absorbs sunlight/i);
});

test("classifyOpenRouterError maps 401/402/404/429/503 appropriately", () => {
  const auth = classifyOpenRouterError(401, "No auth credentials found");
  assert.equal(auth.status, 503);
  assert.equal(auth.code, "OPENROUTER_AUTH_ERROR");
  assert.equal(auth.retryable, false);

  const credits = classifyOpenRouterError(402, "Insufficient credits");
  assert.equal(credits.status, 402);
  assert.equal(credits.code, "OPENROUTER_INSUFFICIENT_CREDITS");
  assert.equal(credits.retryable, false);

  const modelNotFound = classifyOpenRouterError(404, "not a valid model");
  assert.equal(modelNotFound.status, 502);
  assert.equal(modelNotFound.code, "OPENROUTER_MODEL_NOT_FOUND");

  const rateLimited = classifyOpenRouterError(429, "Rate limit exceeded");
  assert.equal(rateLimited.status, 429);
  assert.equal(rateLimited.retryable, true);

  const unavailable = classifyOpenRouterError(503, "Upstream overloaded");
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.retryable, true);
});

test("buildWorkspaceTutorSystemInstruction grounds prompt in workspace files and summaries", () => {
  const instruction = buildWorkspaceTutorSystemInstruction({
    workspaceName: "Solar Physics Lab",
    subject: "Astrophysics",
    analysisOverview: "Covers coronal mass ejections and solar flares.",
    materials: [
      {
        title: "solar-diagram.png",
        fileType: "image",
        content: "Diagram shows the photosphere, chromosphere, and outer corona with sunspots.",
      },
    ],
    summaries: [
      {
        title: "Auto Summary — solar-diagram.png",
        format: "Quick Summary",
        content: "Key solar layers include the photosphere and corona.",
      },
    ],
  });
  assert.match(instruction, /Solar Physics Lab/);
  assert.match(instruction, /solar-diagram\.png/);
  assert.match(instruction, /photosphere, chromosphere, and outer corona/);
  assert.match(instruction, /Auto Summary — solar-diagram\.png/);
});

test("extractRelevantWorkspaceSources selects best matching workspace materials", () => {
  const sources = extractRelevantWorkspaceSources(
    [
      {
        title: "Lecture 1 - Lab Safety",
        content: "Always wear protective goggles and inspect power supplies before turning on lasers.",
      },
      {
        title: "coronal-diagram.png",
        content:
          "The solar corona reaches temperatures above one million Kelvin and emits X-rays visible during eclipses.",
      },
    ],
    "How hot is the solar corona?"
  );
  assert.equal(sources.length, 1);
  assert.equal(sources[0].title, "coronal-diagram.png");
  assert.match(sources[0].excerpt, /one million Kelvin/i);
});
