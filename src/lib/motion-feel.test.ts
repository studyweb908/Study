import test from "node:test";
import assert from "node:assert/strict";
import { getFeelTransition, MOTION_FEEL } from "./motion-feel";

test("MOTION_FEEL defines consistent calibrated springs, 0.97 press scale, 200ms threshold, and 12deg tilt cap", () => {
  assert.equal(MOTION_FEEL.pressScale, 0.97);
  assert.equal(MOTION_FEEL.skeletonDelayMs, 200);
  assert.equal(MOTION_FEEL.skeletonCrossfadeSec, 0.2);
  assert.equal(MOTION_FEEL.skeletonStaggerSec, 0.05);
  assert.equal(MOTION_FEEL.maxTiltDeg, 12);
  assert.equal(MOTION_FEEL.holdConfirmMs, 1000);

  assert.equal((MOTION_FEEL.springSnappy as { visualDuration?: number }).visualDuration, 0.3);
  assert.equal((MOTION_FEEL.springSheet as { visualDuration?: number }).visualDuration, 0.48);
});

test("getFeelTransition collapses spatial springs to short fade when reduced motion is enabled", () => {
  const reduced = getFeelTransition(true, "sheet");
  assert.deepEqual(reduced, { duration: 0.14, ease: "easeOut" });

  const sheet = getFeelTransition(false, "sheet");
  assert.equal(sheet, MOTION_FEEL.springSheet);

  const snappy = getFeelTransition(false, "snappy");
  assert.equal(snappy, MOTION_FEEL.springSnappy);
});
