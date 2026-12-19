export type WeakTopicQuizInput = {
  _id: string;
  title: string;
  difficulty?: string;
  attempts?: { score: number; takenAt?: string }[];
  workspaceId?: string;
  workspaceName?: string;
};

export type WeakTopicItem = {
  quizId: string;
  topic: string;
  score: number;
  attemptCount: number;
  difficulty: "Easy" | "Medium" | "Hard";
  workspaceId?: string;
  workspaceName?: string;
  lastAttemptAt?: string;
};

export const WEAK_TOPIC_THRESHOLD = 70;

function normalizeDifficulty(raw?: string): "Easy" | "Medium" | "Hard" {
  if (raw === "Easy" || raw === "Hard") return raw;
  return "Medium";
}

function getLatestAttempt(
  attempts?: { score: number; takenAt?: string }[]
): { score: number; takenAt?: string } | null {
  if (!Array.isArray(attempts) || attempts.length === 0) return null;

  let latest = attempts[attempts.length - 1];
  let latestTime = latest?.takenAt ? new Date(latest.takenAt).getTime() : NaN;

  for (let i = 0; i < attempts.length; i += 1) {
    const candidate = attempts[i];
    if (!candidate || typeof candidate.score !== "number") continue;
    const candidateTime = candidate.takenAt ? new Date(candidate.takenAt).getTime() : NaN;
    if (
      Number.isFinite(candidateTime) &&
      (!Number.isFinite(latestTime) || candidateTime >= latestTime)
    ) {
      latest = candidate;
      latestTime = candidateTime;
    }
  }

  return typeof latest?.score === "number" ? latest : null;
}

/**
 * Computes weak topics from each quiz's latest attempt so retaking and passing (>= 70%)
 * immediately clears the topic and repeated attempts never produce duplicate rows.
 */
export function computeWeakTopics(
  quizzes: WeakTopicQuizInput[],
  options?: {
    threshold?: number;
    limit?: number;
    workspaceByQuizId?: Record<string, { workspaceId: string; workspaceName?: string }>;
  }
): WeakTopicItem[] {
  const threshold = options?.threshold ?? WEAK_TOPIC_THRESHOLD;
  const limit = options?.limit ?? 12;
  const wsMap = options?.workspaceByQuizId ?? {};
  const seenQuizIds = new Set<string>();
  const items: WeakTopicItem[] = [];

  for (const quiz of quizzes) {
    if (!quiz?._id || seenQuizIds.has(quiz._id)) continue;
    seenQuizIds.add(quiz._id);

    const latest = getLatestAttempt(quiz.attempts);
    if (!latest) continue;

    const score = Math.max(0, Math.min(100, Math.round(latest.score)));
    if (score >= threshold) continue;

    const wsInfo = wsMap[quiz._id];
    items.push({
      quizId: quiz._id,
      topic: (quiz.title || "Untitled Quiz").trim(),
      score,
      attemptCount: Array.isArray(quiz.attempts) ? quiz.attempts.length : 1,
      difficulty: normalizeDifficulty(quiz.difficulty),
      workspaceId: quiz.workspaceId || wsInfo?.workspaceId || undefined,
      workspaceName: quiz.workspaceName || wsInfo?.workspaceName || undefined,
      lastAttemptAt: latest.takenAt,
    });
  }

  items.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    const timeA = a.lastAttemptAt ? new Date(a.lastAttemptAt).getTime() : 0;
    const timeB = b.lastAttemptAt ? new Date(b.lastAttemptAt).getTime() : 0;
    return timeB - timeA;
  });

  return items.slice(0, limit);
}

export function deriveTargetPracticeDifficulty(
  score?: number,
  currentDifficulty?: string
): "Easy" | "Medium" | "Hard" {
  if (typeof score === "number" && Number.isFinite(score)) {
    if (score < 45) return "Easy";
    if (score < 70) return "Medium";
    return currentDifficulty === "Hard" ? "Hard" : "Medium";
  }
  return normalizeDifficulty(currentDifficulty);
}

export function buildWeakTopicTutorHref(item: {
  topic: string;
  score?: number;
  workspaceId?: string;
}): string {
  const qs = new URLSearchParams();
  if (item.workspaceId) {
    qs.set("workspace", item.workspaceId);
  }
  const scoreNote =
    typeof item.score === "number"
      ? ` (I scored ${Math.round(item.score)}% on my last attempt)`
      : "";
  const prompt = `Help me master "${item.topic}"${scoreNote}. Break down the core concepts simply, highlight common exam mistakes, and give me 2 quick check questions.`;
  qs.set("prompt", prompt);
  return `/assistant?${qs.toString()}`;
}

export function buildQuestionReviewTutorHref(params: {
  quizTitle: string;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  workspaceId?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.workspaceId) {
    qs.set("workspace", params.workspaceId);
  }
  const cleanedPrompt = params.prompt.replace(/\s+/g, " ").trim().slice(0, 260);
  const cleanedUser = params.userAnswer.replace(/\s+/g, " ").trim().slice(0, 140) || "blank";
  const cleanedExpected = params.expectedAnswer.replace(/\s+/g, " ").trim().slice(0, 160);
  const tutorPrompt = `In the quiz "${params.quizTitle}", I missed this question:\n"${cleanedPrompt}"\nMy answer: "${cleanedUser}"\nCorrect answer: "${cleanedExpected}"\nPlease explain why the correct answer is right and how to remember it.`;
  qs.set("prompt", tutorPrompt);
  qs.set("ask", "1");
  return `/assistant?${qs.toString()}`;
}
