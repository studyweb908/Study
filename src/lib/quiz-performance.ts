export type QuizPerformanceTier = "mastery" | "strong" | "progressing" | "needs_review";

export type QuizResultEntry = {
  correct?: boolean;
  points?: number;
};

export type QuizPerformanceSummary = {
  score: number;
  totalQuestions: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  tier: QuizPerformanceTier;
  badge: string;
  headline: string;
  subtitle: string;
  showConfetti: boolean;
  ringColor: string;
  accentBg: string;
  accentText: string;
};

export function evaluateQuizPerformance(
  rawScore: number,
  results: QuizResultEntry[]
): QuizPerformanceSummary {
  const totalQuestions = Math.max(0, results.length);
  const score = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 0;

  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;

  for (const item of results) {
    const pts = typeof item.points === "number" ? item.points : item.correct ? 100 : 0;
    if (item.correct || pts >= 100) {
      correctCount += 1;
    } else if (pts > 0) {
      partialCount += 1;
    } else {
      incorrectCount += 1;
    }
  }

  if (score >= 90) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "mastery",
      badge: "Outstanding Mastery",
      headline: "You crushed this quiz!",
      subtitle:
        "You have a strong command of these workspace materials. Review your answers or try a tougher round.",
      showConfetti: true,
      ringColor: "#10b981",
      accentBg: "bg-emerald-500/15",
      accentText: "text-emerald-300",
    };
  }

  if (score >= 70) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "strong",
      badge: "Strong Performance",
      headline: "Great job on this run!",
      subtitle:
        "You nailed most of the key concepts. Check the missed explanations below to lock in 100%.",
      showConfetti: true,
      ringColor: "#6366f1",
      accentBg: "bg-indigo-500/15",
      accentText: "text-indigo-300",
    };
  }

  if (score >= 50) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "progressing",
      badge: "Solid Progress",
      headline: "Good momentum — keep going!",
      subtitle:
        "Review the detailed explanations for the questions you missed, then retake the quiz to raise your score.",
      showConfetti: false,
      ringColor: "#f59e0b",
      accentBg: "bg-amber-500/15",
      accentText: "text-amber-300",
    };
  }

  return {
    score,
    totalQuestions,
    correctCount,
    partialCount,
    incorrectCount,
    tier: "needs_review",
    badge: "Review & Retry",
    headline: "Great practice — let's build mastery!",
    subtitle:
      "Every attempt reveals what to focus on next. Walk through the answer explanations and retake when ready.",
    showConfetti: false,
    ringColor: "#f43f5e",
    accentBg: "bg-rose-500/15",
    accentText: "text-rose-300",
  };
}
