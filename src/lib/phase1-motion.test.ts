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

import {
  clampVelocityTilt,
  computeDiffRollTokens,
  findClosestDetentIndex,
} from "./phase1-motion";

test("computeDiffRollTokens only marks changed digits while holding unchanged digits steady", () => {
  const sameTens = computeDiffRollTokens("$19", "$15");
  assert.equal(sameTens.length, 3);
  assert.deepEqual(
    sameTens.map((t) => ({ char: t.char, changed: t.changed })),
    [
      { char: "$", changed: false },
      { char: "1", changed: false },
      { char: "5", changed: true },
    ]
  );
  assert.equal(sameTens[2].direction, -1);

  const growDigits = computeDiffRollTokens("₹299", "₹2,499");
  assert.deepEqual(
    growDigits.map((t) => ({ char: t.char, changed: t.changed })),
    [
      { char: "₹", changed: false },
      { char: "2", changed: true },
      { char: ",", changed: false },
      { char: "4", changed: true },
      { char: "9", changed: false },
      { char: "9", changed: false },
    ]
  );
  assert.equal(growDigits[1].direction, 1);
});

test("clampVelocityTilt maps pointer speed safely within 12deg max tilt and 6px follow bounds", () => {
  const rest = clampVelocityTilt(0, 0, 12);
  assert.equal(rest.rotateX, 0);
  assert.equal(rest.rotateY, 0);
  assert.equal(rest.followX, 0);
  assert.equal(rest.followY, 0);

  const fastSwipe = clampVelocityTilt(3000, -3000, 18);
  assert.equal(fastSwipe.rotateY, 12);
  assert.equal(fastSwipe.rotateX, 12);
  assert.equal(fastSwipe.followX, 6);
  assert.equal(fastSwipe.followY, -6);

  const mildMove = clampVelocityTilt(-550, 220, 12);
  assert.equal(mildMove.rotateY, -5);
  assert.equal(mildMove.rotateX, -2);
});

test("findClosestDetentIndex selects nearest detent center cleanly", () => {
  assert.equal(findClosestDetentIndex(0, 200, [40, 100, 180, 260]), 1);
  assert.equal(findClosestDetentIndex(140, 200, [40, 100, 180, 260]), 3);
  assert.equal(findClosestDetentIndex(0, 200, []), 0);
});

