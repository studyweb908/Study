import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLocalConceptScaffolding,
  buildMilestoneShareText,
  computeBonusGoalMinutes,
  getAdaptiveGoalZone,
} from "./study-engagement";

test("getAdaptiveGoalZone shifts pace tiers and estimates cleanly across effort bands", () => {
  const warmup = getAdaptiveGoalZone(5);
  assert.equal(warmup.id, "warmup");
  assert.equal(warmup.label, "Light Review");

  const optimal = getAdaptiveGoalZone(20);
  assert.equal(optimal.id, "optimal");
  assert.equal(optimal.label, "Optimal Focus");

  const deep = getAdaptiveGoalZone(45);
  assert.equal(deep.id, "deep");
  assert.equal(deep.label, "Deep Study");

  const cram = getAdaptiveGoalZone(90);
  assert.equal(cram.id, "cram");
  assert.equal(cram.label, "Exam Cram");
  assert.ok(cram.estimatedCards > warmup.estimatedCards);
});

test("computeBonusGoalMinutes increments safely within goal bounds", () => {
  assert.equal(computeBonusGoalMinutes(15, 10), 25);
  assert.equal(computeBonusGoalMinutes(235, 15), 240);
});

test("buildLocalConceptScaffolding compares user mistake against expected answer", () => {
  const scaffold = buildLocalConceptScaffolding({
    prompt: "Where does glycolysis occur?",
    userAnswer: "Mitochondrial matrix",
    expectedAnswer: "Cytosol",
    explanation: "Glycolysis runs outside mitochondria in the cytosol.",
    mode: "quiz",
  });
  assert.match(scaffold.summary, /Mitochondrial matrix/);
  assert.match(scaffold.summary, /Cytosol/);
  assert.match(scaffold.memoryHook, /Cytosol/);
});

test("buildMilestoneShareText summarizes XP, accuracy, combo, and streak concisely", () => {
  const text = buildMilestoneShareText({
    sessionTitle: "Cell Biology Check",
    xpEarned: 110,
    streakDays: 4,
    bestCombo: 3,
    accuracyPercent: 90,
    studiedMinutesToday: 18,
  });
  assert.match(text, /\+110 XP/);
  assert.match(text, /90% mastery/);
  assert.match(text, /3x best combo/);
  assert.match(text, /4-day streak/);
  assert.match(text, /18m studied today/);
});
