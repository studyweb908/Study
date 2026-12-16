import test from "node:test";
import assert from "node:assert/strict";
import { evaluateQuizPerformance } from "./quiz-performance";

test("evaluateQuizPerformance classifies mastery tier with confetti", () => {
  const summary = evaluateQuizPerformance(95, [
    { correct: true, points: 100 },
    { correct: true, points: 100 },
    { correct: false, points: 50 },
  ]);
  assert.equal(summary.tier, "mastery");
  assert.equal(summary.showConfetti, true);
  assert.equal(summary.correctCount, 2);
  assert.equal(summary.partialCount, 1);
  assert.equal(summary.incorrectCount, 0);
  assert.equal(summary.totalQuestions, 3);
});

test("evaluateQuizPerformance classifies strong, progressing, and needs_review tiers accurately", () => {
  const strong = evaluateQuizPerformance(75, [
    { correct: true, points: 100 },
    { correct: true, points: 100 },
    { correct: true, points: 100 },
    { correct: false, points: 0 },
  ]);
  assert.equal(strong.tier, "strong");
  assert.equal(strong.showConfetti, true);
  assert.equal(strong.incorrectCount, 1);

  const progressing = evaluateQuizPerformance(55, [
    { correct: true, points: 100 },
    { correct: false, points: 0 },
  ]);
  assert.equal(progressing.tier, "progressing");
  assert.equal(progressing.showConfetti, false);

  const review = evaluateQuizPerformance(20, [
    { correct: false, points: 0 },
    { correct: false, points: 0 },
  ]);
  assert.equal(review.tier, "needs_review");
  assert.equal(review.showConfetti, false);
  assert.equal(review.incorrectCount, 2);
});

test("evaluateQuizPerformance clamps out-of-range scores", () => {
  assert.equal(evaluateQuizPerformance(140, []).score, 100);
  assert.equal(evaluateQuizPerformance(-10, []).score, 0);
});
