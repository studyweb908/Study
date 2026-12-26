export type MomentumTierId = "steady" | "warm" | "hot" | "overdrive";

export type MomentumTierProfile = {
  id: MomentumTierId;
  label: string;
  barGradientClass: string;
  badgeClass: string;
  glowClass: string;
};

export type FlashcardXpBreakdown = {
  baseXp: number;
  streakBonusXp: number;
  totalXp: number;
  masteryPercent: number;
  tierLabel: string;
};

export type QuizXpBreakdown = {
  baseXp: number;
  accuracyBonusXp: number;
  streakBonusXp: number;
  totalXp: number;
  tierLabel: string;
};

function clampNonNegativeInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

export function getMomentumTier(streak: number): MomentumTierProfile {
  const s = clampNonNegativeInt(streak);
  if (s >= 6) {
    return {
      id: "overdrive",
      label: "Overdrive Flow",
      barGradientClass: "from-amber-500 via-orange-500 to-rose-500",
      badgeClass:
        "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-300",
      glowClass: "shadow-[0_0_16px_rgba(245,158,11,0.28)]",
    };
  }
  if (s >= 4) {
    return {
      id: "hot",
      label: "Hot Streak",
      barGradientClass: "from-emerald-500 via-teal-500 to-amber-500",
      badgeClass:
        "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300",
      glowClass: "shadow-[0_0_12px_rgba(245,158,11,0.18)]",
    };
  }
  if (s >= 2) {
    return {
      id: "warm",
      label: "In Rhythm",
      barGradientClass: "from-[var(--primary)] to-emerald-500",
      badgeClass:
        "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      glowClass: "",
    };
  }
  return {
    id: "steady",
    label: "Building Recall",
    barGradientClass: "from-[var(--primary)] to-sky-500",
    badgeClass:
      "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground",
    glowClass: "",
  };
}

/**
 * Pure deterministic XP calculator for spaced-repetition flashcard sessions.
 * Grounded in Goal-Gradient + Variable-Bonus reinforcement (Open UI Shots 1984572948 / 1877330335).
 */
export function computeFlashcardSessionXp(input: {
  reviewedCount: number;
  knownCount: number;
  bestStreak: number;
}): FlashcardXpBreakdown {
  const reviewed = clampNonNegativeInt(input.reviewedCount);
  const known = Math.min(reviewed, clampNonNegativeInt(input.knownCount));
  const bestStreak = clampNonNegativeInt(input.bestStreak);

  // 10 XP per Known card, 4 XP per active-recall attempt needing review
  const reviewOnly = Math.max(0, reviewed - known);
  const baseXp = known * 10 + reviewOnly * 4;
  // +5 XP bonus per consecutive Known step beyond streak 1, capped reasonably
  const streakBonusXp = bestStreak >= 2 ? Math.min(120, (bestStreak - 1) * 5) : 0;
  const totalXp = baseXp + streakBonusXp;
  const masteryPercent =
    reviewed > 0 ? Math.min(100, Math.round((known / reviewed) * 100)) : 0;

  let tierLabel = "Recall Complete";
  if (masteryPercent >= 90 && bestStreak >= 3) tierLabel = "Precision Mastery";
  else if (masteryPercent >= 75) tierLabel = "Strong Retention";
  else if (reviewed > 0) tierLabel = "Memory Strengthened";

  return {
    baseXp,
    streakBonusXp,
    totalXp,
    masteryPercent,
    tierLabel,
  };
}

/**
 * Pure deterministic XP breakdown for Quiz Review screens (Open UI Shots 1877330335 / 1367164204).
 */
export function computeQuizSessionXp(input: {
  correctCount: number;
  totalQuestions: number;
  score: number;
  bestStreak: number;
}): QuizXpBreakdown {
  const totalQuestions = clampNonNegativeInt(input.totalQuestions);
  const correctCount = Math.min(totalQuestions, clampNonNegativeInt(input.correctCount));
  const score = Math.min(100, clampNonNegativeInt(input.score));
  const bestStreak = clampNonNegativeInt(input.bestStreak);

  const attemptedXp = totalQuestions * 5;
  const baseXp = attemptedXp + correctCount * 10;
  const accuracyBonusXp = score >= 90 ? 35 : score >= 70 ? 20 : score >= 50 ? 10 : 0;
  const streakBonusXp = bestStreak >= 2 ? Math.min(100, (bestStreak - 1) * 6) : 0;
  const totalXp = baseXp + accuracyBonusXp + streakBonusXp;

  let tierLabel = "Concepts Practiced";
  if (score >= 90) tierLabel = "Exam Ready";
  else if (score >= 70) tierLabel = "Solid Mastery";
  else if (score >= 50) tierLabel = "Building Momentum";

  return {
    baseXp,
    accuracyBonusXp,
    streakBonusXp,
    totalXp,
    tierLabel,
  };
}
