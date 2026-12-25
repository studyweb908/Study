import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCounterFlipDirection,
  computeFlameVitality,
  computeHoldProgress,
  evaluateCardDrag,
  resolveHoldCommitStatus,
  resolveSwipeCommit,
  splitCounterDigits,
} from "./phase1-motion";

test("evaluateCardDrag stays inside deadzone for small jitter and scales smoothly", () => {
  const neutral = evaluateCardDrag(8);
  assert.equal(neutral.side, "neutral");
  assert.equal(neutral.tiltDeg, 0);
  assert.equal(neutral.progress, 0);
  assert.equal(neutral.nextCardScale, 0.945);

  const right = evaluateCardDrag(120, 116);
  assert.equal(right.side, "right");
  assert.equal(right.progress, 1);
  assert.equal(right.rightOpacity, 1);
  assert.equal(right.leftOpacity, 0);
  assert.ok(right.tiltDeg > 10 && right.tiltDeg <= 13);
  assert.equal(right.nextCardScale, 1);
  assert.equal(right.nextCardLiftY, 0);

  const leftHalf = evaluateCardDrag(-64, 116);
  assert.equal(leftHalf.side, "left");
  assert.ok(leftHalf.leftOpacity > 0.4 && leftHalf.leftOpacity < 0.6);
  assert.equal(leftHalf.rightOpacity, 0);
  assert.ok(leftHalf.tiltDeg < 0);
});

test("resolveSwipeCommit requires threshold distance or flick velocity", () => {
  assert.equal(resolveSwipeCommit(80, 100), null);
  assert.equal(resolveSwipeCommit(120, 0), "right");
  assert.equal(resolveSwipeCommit(-120, 0), "left");
  assert.equal(resolveSwipeCommit(50, 620), "right");
  assert.equal(resolveSwipeCommit(-50, -620), "left");
  assert.equal(resolveSwipeCommit(12, 900), null);
});

test("split-flap counter helpers compute direction and preserve digits", () => {
  assert.equal(computeCounterFlipDirection(4, 5), 1);
  assert.equal(computeCounterFlipDirection(10, 9), -1);
  assert.deepEqual(splitCounterDigits(7, 2), ["0", "7"]);
  assert.deepEqual(splitCounterDigits(142, 2), ["1", "4", "2"]);
  assert.deepEqual(splitCounterDigits(-5, 1), ["0"]);
});

test("hold-to-complete clamps progress and toggles target status", () => {
  assert.equal(computeHoldProgress(-50, 560), 0);
  assert.equal(computeHoldProgress(280, 560), 0.5);
  assert.equal(computeHoldProgress(900, 560), 1);

  assert.equal(resolveHoldCommitStatus("Pending"), "Done");
  assert.equal(resolveHoldCommitStatus("In Progress"), "Done");
  assert.equal(resolveHoldCommitStatus("Done"), "Pending");
});

test("computeFlameVitality transitions cleanly across dormant, kindled, blazing, and radiant", () => {
  assert.equal(computeFlameVitality(0, false).tier, "dormant");
  assert.equal(computeFlameVitality(5, false).tier, "dormant");
  assert.equal(computeFlameVitality(2, true).tier, "kindled");
  assert.equal(computeFlameVitality(7, true).tier, "blazing");
  assert.equal(computeFlameVitality(21, true).tier, "radiant");
});
