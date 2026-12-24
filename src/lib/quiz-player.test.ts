import test from "node:test";
import assert from "node:assert/strict";
import {
  QUIZ_AUTO_ADVANCE_DELAY_MS,
  canAutoAdvanceFromIndex,
  computeQuizStepProgressPercent,
  evaluateQuizComboSequence,
  findFirstUnansweredQuestionIndex,
  formatQuestionTypeLabel,
  isQuizQuestionAnswered,
  shouldAutoAdvanceQuestionType,
} from "./quiz-player";

test("auto-advance applies only to mcq and true_false questions", () => {
  assert.equal(shouldAutoAdvanceQuestionType("mcq"), true);
  assert.equal(shouldAutoAdvanceQuestionType("true_false"), true);
  assert.equal(shouldAutoAdvanceQuestionType("fill_blank"), false);
  assert.equal(shouldAutoAdvanceQuestionType("short"), false);
  assert.equal(shouldAutoAdvanceQuestionType("match"), false);
  assert.equal(shouldAutoAdvanceQuestionType("scenario"), false);
  assert.equal(shouldAutoAdvanceQuestionType("conceptual"), false);
  assert.equal(QUIZ_AUTO_ADVANCE_DELAY_MS > 0, true);
});

test("canAutoAdvanceFromIndex stops on the final question and written types", () => {
  assert.equal(canAutoAdvanceFromIndex(0, 5, "mcq"), true);
  assert.equal(canAutoAdvanceFromIndex(3, 5, "true_false"), true);
  assert.equal(canAutoAdvanceFromIndex(4, 5, "mcq"), false);
  assert.equal(canAutoAdvanceFromIndex(0, 1, "mcq"), false);
  assert.equal(canAutoAdvanceFromIndex(1, 5, "short"), false);
  assert.equal(canAutoAdvanceFromIndex(1, 5, "fill_blank"), false);
});

test("answer completeness, unanswered lookup, and step progress work accurately", () => {
  assert.equal(isQuizQuestionAnswered(""), false);
  assert.equal(isQuizQuestionAnswered("   "), false);
  assert.equal(isQuizQuestionAnswered("Option A"), true);

  assert.equal(findFirstUnansweredQuestionIndex(["A", "", "C"]), 1);
  assert.equal(findFirstUnansweredQuestionIndex(["A", "B", "C"]), -1);

  assert.equal(computeQuizStepProgressPercent(0, 4), 25);
  assert.equal(computeQuizStepProgressPercent(3, 4), 100);
  assert.equal(computeQuizStepProgressPercent(0, 0), 0);

  assert.equal(formatQuestionTypeLabel("mcq"), "Multiple Choice");
  assert.equal(formatQuestionTypeLabel("true_false"), "True or False");
  assert.equal(formatQuestionTypeLabel("fill_blank"), "Fill in the Blank");
});

test("evaluateQuizComboSequence tracks consecutive streaks and 5-in-a-row milestones", () => {
  assert.deepEqual(evaluateQuizComboSequence([]), {
    currentStreak: 0,
    bestStreak: 0,
    isMilestone: false,
    milestoneCount: null,
    label: null,
  });

  assert.deepEqual(evaluateQuizComboSequence([true]), {
    currentStreak: 1,
    bestStreak: 1,
    isMilestone: false,
    milestoneCount: null,
    label: null,
  });

  assert.deepEqual(evaluateQuizComboSequence([true, true, true, true, true]), {
    currentStreak: 5,
    bestStreak: 5,
    isMilestone: true,
    milestoneCount: 5,
    label: "5 in a row",
  });

  assert.deepEqual(
    evaluateQuizComboSequence([true, true, true, true, true, false, true, true]),
    {
      currentStreak: 2,
      bestStreak: 5,
      isMilestone: false,
      milestoneCount: null,
      label: "2 in a row",
    }
  );
});
