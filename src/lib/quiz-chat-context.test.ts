import test from "node:test";
import assert from "node:assert/strict";
import {
  formatChatThreadForQuizContext,
  listQuizChatContextOptions,
} from "./quiz-chat-context";
import type { ChatThread } from "./chat-history";

test("formatChatThreadForQuizContext returns null for empty threads", () => {
  assert.equal(formatChatThreadForQuizContext(null), null);
  assert.equal(
    formatChatThreadForQuizContext({
      id: "t1",
      title: "Empty",
      messages: [],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    }),
    null
  );
});

test("formatChatThreadForQuizContext formats student and tutor messages with truncation", () => {
  const thread: ChatThread = {
    id: "t-bio",
    title: "Cellular Respiration Review",
    createdAt: "2026-01-01T10:00:00Z",
    updatedAt: "2026-01-01T11:00:00Z",
    messages: [
      { role: "user", content: "Explain oxidative phosphorylation vs glycolysis." },
      {
        role: "assistant",
        content:
          "Glycolysis splits glucose in the cytosol for 2 net ATP, while oxidative phosphorylation uses the proton gradient across the inner mitochondrial membrane to produce ~28-32 ATP.",
      },
    ],
  };

  const formatted = formatChatThreadForQuizContext(thread, 1000);
  assert.ok(formatted);
  assert.equal(formatted.threadTitle, "Cellular Respiration Review");
  assert.equal(formatted.messageCount, 2);
  assert.equal(formatted.messages.length, 2);
  assert.equal(formatted.messages[0].role, "user");
  assert.equal(formatted.messages[1].role, "assistant");
  assert.match(formatted.contextText, /Student: Explain oxidative phosphorylation/);
  assert.match(formatted.contextText, /AI Tutor: Glycolysis splits glucose/);
  assert.equal(
    formatted.previewText,
    "Explain oxidative phosphorylation vs glycolysis."
  );
});

test("listQuizChatContextOptions filters empty threads and sorts newest first", () => {
  const threads: ChatThread[] = [
    {
      id: "old",
      title: "Older Chat",
      createdAt: "2026-01-01T08:00:00Z",
      updatedAt: "2026-01-01T08:00:00Z",
      messages: [{ role: "user", content: "What is mitosis?" }],
    },
    {
      id: "empty",
      title: "Empty Chat",
      createdAt: "2026-01-02T08:00:00Z",
      updatedAt: "2026-01-02T08:00:00Z",
      messages: [],
    },
    {
      id: "new",
      title: "Recent Organic Chem",
      createdAt: "2026-01-03T08:00:00Z",
      updatedAt: "2026-01-03T09:00:00Z",
      messages: [{ role: "user", content: "How do SN1 and SN2 reactions differ?" }],
    },
  ];

  const options = listQuizChatContextOptions(threads);
  assert.equal(options.length, 2);
  assert.equal(options[0].threadId, "new");
  assert.equal(options[1].threadId, "old");
});
