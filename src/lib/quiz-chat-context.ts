import type { ChatThread } from "@/lib/chat-history";

export type QuizChatContextMessage = {
  role: "user" | "assistant";
  content: string;
};

export type QuizChatContextSummary = {
  threadId: string;
  threadTitle: string;
  messageCount: number;
  updatedAt: string;
  contextText: string;
  previewText: string;
  messages: QuizChatContextMessage[];
};

const MAX_CONTEXT_CHARS = 3500;
const MAX_MESSAGES_PER_THREAD = 12;

export function formatChatThreadForQuizContext(
  thread: ChatThread | null | undefined,
  maxChars = MAX_CONTEXT_CHARS
): QuizChatContextSummary | null {
  if (!thread || !Array.isArray(thread.messages) || thread.messages.length === 0) {
    return null;
  }

  const meaningful = thread.messages.filter(
    (m) => typeof m.content === "string" && m.content.trim().length > 0
  );
  if (meaningful.length === 0) return null;

  const recent = meaningful.slice(-MAX_MESSAGES_PER_THREAD);
  const lines = recent.map((m) => {
    const speaker = m.role === "user" ? "Student" : "AI Tutor";
    const compact = m.content.replace(/\s+/g, " ").trim().slice(0, 480);
    return `${speaker}: ${compact}`;
  });

  let joined = lines.join("\n");
  if (joined.length > maxChars) {
    joined = joined.slice(joined.length - maxChars);
  }

  const firstStudentMsg =
    meaningful.find((m) => m.role === "user")?.content.replace(/\s+/g, " ").trim() ||
    meaningful[0].content.replace(/\s+/g, " ").trim();

  const messages: QuizChatContextMessage[] = meaningful.map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.content.trim(),
  }));

  return {
    threadId: thread.id,
    threadTitle: thread.title || "AI Tutor Conversation",
    messageCount: meaningful.length,
    updatedAt: thread.updatedAt,
    contextText: joined,
    previewText:
      firstStudentMsg.length > 140
        ? `${firstStudentMsg.slice(0, 137)}...`
        : firstStudentMsg,
    messages,
  };
}

export function listQuizChatContextOptions(
  threads: ChatThread[] | null | undefined
): QuizChatContextSummary[] {
  if (!Array.isArray(threads)) return [];
  return threads
    .map((t) => formatChatThreadForQuizContext(t))
    .filter((item): item is QuizChatContextSummary => item !== null)
    .sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}
