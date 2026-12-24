import type { QuizQuestion } from "@/lib/api";

export const QUIZ_AUTO_ADVANCE_DELAY_MS = 320;

export function shouldAutoAdvanceQuestionType(
  type: QuizQuestion["type"] | string | undefined
): boolean {
  return type === "mcq" || type === "true_false";
}

export function canAutoAdvanceFromIndex(
  currentIndex: number,
  totalQuestions: number,
  type: QuizQuestion["type"] | string | undefined
): boolean {
  if (!Number.isInteger(currentIndex) || !Number.isInteger(totalQuestions)) {
    return false;
  }
  if (totalQuestions <= 1 || currentIndex < 0 || currentIndex >= totalQuestions - 1) {
    return false;
  }
  return shouldAutoAdvanceQuestionType(type);
}

export function isQuizQuestionAnswered(answer: string | undefined | null): boolean {
  return typeof answer === "string" && answer.trim().length > 0;
}

export function findFirstUnansweredQuestionIndex(
  answers: readonly (string | undefined | null)[]
): number {
  for (let i = 0; i < answers.length; i += 1) {
    if (!isQuizQuestionAnswered(answers[i])) {
      return i;
    }
  }
  return -1;
}

export function computeQuizStepProgressPercent(
  currentIndex: number,
  totalQuestions: number
): number {
  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0) return 0;
  const clampedIndex = Math.max(0, Math.min(totalQuestions - 1, currentIndex));
  return Math.round(((clampedIndex + 1) / totalQuestions) * 100);
}

export function formatQuestionTypeLabel(
  type: QuizQuestion["type"] | string | undefined
): string {
  switch (type) {
    case "mcq":
      return "Multiple Choice";
    case "true_false":
      return "True or False";
    case "fill_blank":
      return "Fill in the Blank";
    case "short":
      return "Short Answer";
    case "match":
      return "Match Pairs";
    case "scenario":
      return "Scenario";
    case "conceptual":
      return "Conceptual";
    default:
      return "Question";
  }
}

export type QuizComboState = {
  currentStreak: number;
  bestStreak: number;
  isMilestone: boolean;
  milestoneCount: number | null;
  label: string | null;
};

/**
 * Evaluates consecutive correct answers from an ordered sequence of checked results.
 * Highlights 5-in-a-row milestones (5, 10, 15, ...) inspired by Shots 1601022019.
 */
export function evaluateQuizComboSequence(
  orderedCorrectness: readonly boolean[]
): QuizComboState {
  let currentStreak = 0;
  let bestStreak = 0;

  for (const ok of orderedCorrectness) {
    if (ok) {
      currentStreak += 1;
      if (currentStreak > bestStreak) {
        bestStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
  }

  const isMilestone = currentStreak >= 5 && currentStreak % 5 === 0;
  const milestoneCount = isMilestone ? currentStreak : null;
  const label =
    currentStreak >= 2 ? `${currentStreak} in a row` : null;

  return {
    currentStreak,
    bestStreak,
    isMilestone,
    milestoneCount,
    label,
  };
}
