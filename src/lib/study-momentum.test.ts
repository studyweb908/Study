import test from "node:test";
import assert from "node:assert/strict";
import {
  computeFlashcardSessionXp,
  computeQuizSessionXp,
  getMomentumTier,
} from "./study-momentum";

test("getMomentumTier escalates cleanly through streak thresholds", () => {
  assert.equal(getMomentumTier(0).id, "steady");
  assert.equal(getMomentumTier(1).id, "steady");
  assert.equal(getMomentumTier(2).id, "warm");
  assert.equal(getMomentumTier(4).id, "hot");
  assert.equal(getMomentumTier(6).id, "overdrive");
  assert.equal(getMomentumTier(-5).id, "steady");
});

test("computeFlashcardSessionXp awards active recall base XP plus combo streak bonus", () => {
  const empty = computeFlashcardSessionXp({
    reviewedCount: 0,
    knownCount: 0,
    bestStreak: 0,
  });
  assert.equal(empty.totalXp, 0);
  assert.equal(empty.masteryPercent, 0);

  const session = computeFlashcardSessionXp({
    reviewedCount: 6,
    knownCount: 5,
    bestStreak: 4,
  });
  // 5*10 + 1*4 = 54 base, (4-1)*5 = 15 streak bonus => 69 total XP
  assert.equal(session.baseXp, 54);
  assert.equal(session.streakBonusXp, 15);
  assert.equal(session.totalXp, 69);
  assert.equal(session.masteryPercent, 83);
  assert.equal(session.tierLabel, "Strong Retention");
});

test("computeQuizSessionXp scales accuracy and streak bonuses safely", () => {
  const perfect = computeQuizSessionXp({
    correctCount: 5,
    totalQuestions: 5,
    score: 100,
    bestStreak: 5,
  });
  // 5*5 + 5*10 = 75 base + 35 accuracy + (5-1)*6=24 streak => 134 total XP
  assert.equal(perfect.baseXp, 75);
  assert.equal(perfect.accuracyBonusXp, 35);
  assert.equal(perfect.streakBonusXp, 24);
  assert.equal(perfect.totalXp, 134);
  assert.equal(perfect.tierLabel, "Exam Ready");
});
