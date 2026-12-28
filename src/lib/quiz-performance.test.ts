import test from "node:test";
import assert from "node:assert/strict";
import {
  buildQuizSharePageUrl,
  buildQuizShareSummary,
  buildScopedQuizShareData,
  computeCircularRingMilestones,
  decodeQuizShareToken,
  encodeQuizShareToken,
  evaluateQuizPerformance,
  formatPerformanceShareDate,
  summarizeQuizAttempts,
} from "./quiz-performance";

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

test("buildQuizShareSummary creates copy text and share URLs cleanly", () => {
  const payload = buildQuizShareSummary({
    quizTitle: "Cellular Respiration",
    score: 88,
    correctCount: 7,
    totalQuestions: 8,
    badge: "Strong Performance",
    shareUrl: "https://studyweb.app/share?d=abc",
    userName: "Aarav",
    dateLabel: "Dec 23, 2026",
  });

  assert.equal(payload.title, "Cellular Respiration — 88% on StudyWeb");
  assert.match(payload.text, /88% \(7\/8 correct\) · Strong Performance/);
  assert.match(payload.text, /Aarav · Dec 23, 2026/);
  assert.ok(payload.clipboardText.includes("https://studyweb.app/share?d=abc"));
  assert.ok(payload.mailtoHref.startsWith("mailto:?subject="));
  assert.ok(payload.whatsappHref.startsWith("https://wa.me/?text="));
  assert.ok(payload.xHref.startsWith("https://twitter.com/intent/tweet?text="));
  assert.ok(payload.linkedinHref.startsWith("https://www.linkedin.com/sharing/share-offsite/?url="));
});

test("buildScopedQuizShareData enforces privacy options and encodes/decodes tokens safely", () => {
  const formatted = formatPerformanceShareDate("2026-12-23T18:00:00Z");
  assert.match(formatted, /2026/);

  const scoped = buildScopedQuizShareData(
    {
      score: 92,
      correctCount: 9,
      totalQuestions: 10,
      quizTitle: "Organic Chemistry Quiz",
      userName: "Maya Lin",
      takenAt: "2026-12-23T18:00:00Z",
    },
    { includeName: true, includeQuizTitle: true, includeDate: true }
  );

  assert.equal(scoped.userName, "Maya Lin");
  assert.equal(scoped.quizTitle, "Organic Chemistry Quiz");
  assert.ok(scoped.dateLabel);

  const shareUrl = buildQuizSharePageUrl("https://studyweb.app", scoped);
  assert.ok(shareUrl.startsWith("https://studyweb.app/share?d="));
  const token = decodeURIComponent(shareUrl.split("?d=")[1]);
  assert.equal(token, encodeQuizShareToken(scoped));
  const decoded = decodeQuizShareToken(token);
  assert.deepEqual(decoded, scoped);

  const anonymized = buildScopedQuizShareData(
    {
      score: 92,
      correctCount: 9,
      totalQuestions: 10,
      quizTitle: "Secret Private Lab Notes",
      userName: "Maya Lin",
      takenAt: "2026-12-23T18:00:00Z",
    },
    { includeName: false, includeQuizTitle: false, includeDate: false }
  );
  assert.equal(anonymized.userName, undefined);
  assert.equal(anonymized.dateLabel, undefined);
  assert.equal(anonymized.quizTitle, "Quiz Challenge");
  assert.equal(decodeQuizShareToken("invalid!!!token"), null);
});

test("summarizeQuizAttempts computes best, latest, and newest-first history", () => {
  const empty = summarizeQuizAttempts([]);
  assert.equal(empty.attemptCount, 0);
  assert.equal(empty.bestScore, null);
  assert.equal(empty.lastScore, null);
  assert.deepEqual(empty.history, []);

  const stats = summarizeQuizAttempts([
    { score: 62, takenAt: "2026-12-20T10:00:00Z" },
    { score: 94, takenAt: "2026-12-21T14:30:00Z" },
    { score: 85, takenAt: "2026-12-22T09:15:00Z" },
  ]);

  assert.equal(stats.attemptCount, 3);
  assert.equal(stats.bestScore, 94);
  assert.equal(stats.lastScore, 85);
  assert.equal(stats.latestTakenAt, "2026-12-22T09:15:00Z");
  assert.equal(stats.history.length, 3);
  assert.equal(stats.history[0].attemptNumber, 3);
  assert.equal(stats.history[0].isLatest, true);
  assert.equal(stats.history[0].isBest, false);
  assert.equal(stats.history[1].attemptNumber, 2);
  assert.equal(stats.history[1].isBest, true);
  assert.equal(stats.history[2].attemptNumber, 1);
});

test("computeCircularRingMilestones unlocks thresholds and places markers on the circle", () => {
  const milestones = computeCircularRingMilestones(78, [50, 75, 90], 72, 90);
  assert.equal(milestones.length, 3);
  assert.equal(milestones[0].unlocked, true);
  assert.equal(milestones[1].unlocked, true);
  assert.equal(milestones[2].unlocked, false);
  assert.equal(milestones[0].angleDeg, 90);
  assert.equal(milestones[0].x, 90);
  assert.equal(milestones[0].y, 162);
});

