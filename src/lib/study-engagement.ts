import {
  MAX_DAILY_STUDY_GOAL_MINUTES,
  MIN_DAILY_STUDY_GOAL_MINUTES,
  normalizeDailyStudyGoalMinutes,
} from "@/lib/dashboard-calendar";

export type AdaptiveGoalZoneId = "warmup" | "optimal" | "deep" | "cram";

export type AdaptiveGoalZone = {
  id: AdaptiveGoalZoneId;
  label: string;
  tagline: string;
  accentHex: string;
  badgeClass: string;
  ctaClass: string;
  surfaceTintClass: string;
  estimatedCards: number;
  estimatedQuizzes: number;
};

/**
 * Maps daily study minutes to Gentler Streak-inspired adaptive effort zones (Open UI Shots 1246765491).
 * Colors shift progressively from calm sky (Light Warmup) -> emerald (Optimal Focus)
 * -> amber (Deep Study) -> crimson rose (Exam Cram) so students pick ambitious yet sustainable targets.
 */
export function getAdaptiveGoalZone(rawMinutes: number): AdaptiveGoalZone {
  const minutes = normalizeDailyStudyGoalMinutes(rawMinutes);
  const estimatedCards = Math.max(6, Math.round(minutes * 1.4));
  const estimatedQuizzes = minutes >= 40 ? 3 : minutes >= 18 ? 2 : 1;

  if (minutes <= 9) {
    return {
      id: "warmup",
      label: "Light Review",
      tagline: "Zero-pressure habit keeper for busy days",
      accentHex: "#0ea5e9",
      badgeClass:
        "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300",
      ctaClass:
        "bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400",
      surfaceTintClass: "border-sky-500/25 bg-sky-500/6",
      estimatedCards,
      estimatedQuizzes,
    };
  }

  if (minutes <= 25) {
    return {
      id: "optimal",
      label: "Optimal Focus",
      tagline: "Sweet spot for active recall & long-term memory",
      accentHex: "#10b981",
      badgeClass:
        "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      ctaClass:
        "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400",
      surfaceTintClass: "border-emerald-500/25 bg-emerald-500/6",
      estimatedCards,
      estimatedQuizzes,
    };
  }

  if (minutes <= 55) {
    return {
      id: "deep",
      label: "Deep Study",
      tagline: "High-retention block with quiz + flashcard mixing",
      accentHex: "#f59e0b",
      badgeClass:
        "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
      ctaClass:
        "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400",
      surfaceTintClass: "border-amber-500/25 bg-amber-500/6",
      estimatedCards,
      estimatedQuizzes,
    };
  }

  return {
    id: "cram",
    label: "Exam Cram",
    tagline: "High-intensity mastery push for upcoming tests",
    accentHex: "#e11d48",
    badgeClass:
      "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300",
    ctaClass:
      "bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-slate-950 dark:hover:bg-rose-400",
    surfaceTintClass: "border-rose-500/25 bg-rose-500/6",
    estimatedCards,
    estimatedQuizzes,
  };
}

/**
 * Computes the next incremental stretch target when a student finishes today's goal early,
 * converting "done for today" into "+10m bonus flow".
 */
export function computeBonusGoalMinutes(
  currentGoalMinutes: number,
  bonusMinutes = 10
): number {
  const base = normalizeDailyStudyGoalMinutes(currentGoalMinutes);
  const next = base + Math.max(5, Math.round(bonusMinutes));
  return Math.max(
    MIN_DAILY_STUDY_GOAL_MINUTES,
    Math.min(MAX_DAILY_STUDY_GOAL_MINUTES, next)
  );
}

export type ExplainConceptInput = {
  prompt: string;
  userAnswer?: string;
  expectedAnswer: string;
  explanation?: string;
  sourceTitle?: string;
  mode?: "quiz" | "flashcard";
};

export type ConceptScaffolding = {
  headline: string;
  summary: string;
  simpleVersion: string;
  analogy: string;
  memoryHook: string;
};

/**
 * Builds crisp, zero-failure initial conceptual scaffolding for the Elevate-style Explain Sheet
 * (Open UI Shots 1597478255), also acting as instant offline/unkeyed fallback for quick chips.
 */
export function buildLocalConceptScaffolding(
  input: ExplainConceptInput
): ConceptScaffolding {
  const prompt = input.prompt.trim();
  const expected = input.expectedAnswer.trim();
  const userAns = (input.userAnswer || "").trim();
  const storedExplanation = (input.explanation || "").trim();
  const cleanExpected = expected.replace(/[.!?]+$/, "");
  const cleanUserAns = userAns.replace(/[.!?]+$/, "");
  const isFlashcard = input.mode === "flashcard";

  const headline = isFlashcard
    ? "Lock this concept into memory"
    : userAns
      ? "Let's bridge the gap between your pick and the answer"
      : "Core takeaway";

  const baseReason =
    storedExplanation ||
    `Focus on how the prompt specifically connects to "${cleanExpected || expected}".`;

  const summary =
    !isFlashcard && userAns && userAns.toLowerCase() !== expected.toLowerCase()
      ? `You answered "${cleanUserAns || userAns}". The correct answer is "${cleanExpected || expected}". ${baseReason}`
      : `Core answer: ${cleanExpected || expected}. ${baseReason}`;

  const anchorWords = expected
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(0, 3);
  const hookWords =
    anchorWords.length > 0 ? anchorWords.join(" → ") : expected.slice(0, 42);

  const simpleVersion = `In plain words: whenever you see "${prompt.slice(0, 90)}${
    prompt.length > 90 ? "…" : ""
  }", anchor first on "${expected}".`;

  const analogy = `Think of "${expected}" as the exact key that unlocks "${prompt.slice(
    0,
    72
  )}${prompt.length > 72 ? "…" : ""}" — every time the question points to that mechanism, look for "${
    anchorWords[0] || expected
  }" before comparing distractors.`;

  const memoryHook = `Recall cue: link [ ${
    anchorWords[0] || "Question Cue"
  } ] ⇒ [ ${hookWords} ]. Say the rule once out loud before moving on.`;

  return {
    headline,
    summary,
    simpleVersion,
    analogy,
    memoryHook,
  };
}

export function buildMilestoneShareText(input: {
  sessionTitle: string;
  xpEarned: number;
  streakDays: number;
  bestCombo: number;
  accuracyPercent?: number;
  studiedMinutesToday?: number;
}): string {
  const parts: string[] = [
    `StudyWeb · ${input.sessionTitle}`,
    `+${Math.max(0, Math.round(input.xpEarned))} XP`,
  ];
  if (typeof input.accuracyPercent === "number") {
    parts.push(`${Math.max(0, Math.min(100, Math.round(input.accuracyPercent)))}% mastery`);
  }
  if (input.bestCombo >= 2) {
    parts.push(`${input.bestCombo}x best combo`);
  }
  if (input.streakDays >= 1) {
    parts.push(`${input.streakDays}-day streak`);
  }
  if (typeof input.studiedMinutesToday === "number" && input.studiedMinutesToday > 0) {
    parts.push(`${Math.round(input.studiedMinutesToday)}m studied today`);
  }
  return `${parts.join(" · ")} — studying smarter on StudyWeb`;
}
