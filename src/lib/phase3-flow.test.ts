import test from "node:test";
import assert from "node:assert/strict";
import {
  angleFromMinutes,
  angleFromPointer,
  computeEndTimeLabel,
  computeRingProgress,
  createInitialFocusTimer,
  describeArcPath,
  formatFocusClock,
  minutesFromAngle,
  pauseFocusTimer,
  resetFocusTimer,
  setFocusDuration,
  startFocusTimer,
  switchFocusMode,
  tickFocusTimer,
  toggleDockShortcutMode,
} from "./phase3-flow";

test("angleFromPointer aligns 12 o'clock to 0 degrees clockwise", () => {
  assert.equal(Math.round(angleFromPointer(100, 100, 100, 20)), 0);
  assert.equal(Math.round(angleFromPointer(100, 100, 180, 100)), 90);
  assert.equal(Math.round(angleFromPointer(100, 100, 100, 180)), 180);
  assert.equal(Math.round(angleFromPointer(100, 100, 20, 100)), 270);
});

test("minutesFromAngle snaps cleanly and prevents 12 o'clock wrap teleport", () => {
  assert.equal(minutesFromAngle(0, { min: 5, max: 90, step: 5 }), 5);
  assert.equal(minutesFromAngle(356, { min: 5, max: 90, step: 5 }), 90);
  assert.equal(
    minutesFromAngle(10, { min: 5, max: 90, step: 5, previousMinutes: 85 }),
    90
  );
  assert.equal(
    minutesFromAngle(340, { min: 5, max: 90, step: 5, previousMinutes: 10 }),
    5
  );
  const midAngle = angleFromMinutes(45, 5, 90);
  assert.equal(minutesFromAngle(midAngle, { min: 5, max: 90, step: 5 }), 45);
});

test("formatFocusClock and computeRingProgress stay bounded", () => {
  assert.equal(formatFocusClock(1500), "25:00");
  assert.equal(formatFocusClock(65), "01:05");
  assert.equal(formatFocusClock(-10), "00:00");
  assert.equal(computeRingProgress(750, 1500), 0.5);
  assert.equal(computeRingProgress(2000, 1500), 1);
  assert.equal(computeRingProgress(0, 0), 0);
});

test("describeArcPath handles empty and non-empty arcs", () => {
  assert.equal(describeArcPath(100, 100, 80, 0, 0), "");
  const path = describeArcPath(100, 100, 80, 0, 180);
  assert.match(path, /^M /);
  assert.match(path, / A 80 80 0 0 1 /);
});

test("focus timer lifecycle runs, pauses, completes, resets, and switches mode", () => {
  const initial = createInitialFocusTimer("focus", 25, 1);
  assert.equal(initial.status, "idle");
  assert.equal(initial.remainingSeconds, 1500);

  const edited = setFocusDuration(initial, 40);
  assert.equal(edited.durationMinutes, 40);
  assert.equal(edited.remainingSeconds, 2400);

  const t0 = 1_700_000_000_000;
  const running = startFocusTimer(edited, t0);
  assert.equal(running.status, "running");
  assert.equal(running.targetEndMs, t0 + 2400_000);

  // Duration cannot be scrubbed while actively running
  assert.equal(setFocusDuration(running, 15).durationMinutes, 40);

  const paused = pauseFocusTimer(running, t0 + 600_000);
  assert.equal(paused.status, "paused");
  assert.equal(paused.remainingSeconds, 1800);

  const resumed = startFocusTimer(paused, t0 + 700_000);
  const doneTick = tickFocusTimer(resumed, t0 + 700_000 + 1800_000);
  assert.equal(doneTick.justCompleted, true);
  assert.equal(doneTick.next.status, "complete");
  assert.equal(doneTick.next.completedSessions, 2);

  const reset = resetFocusTimer(doneTick.next);
  assert.equal(reset.status, "idle");
  assert.equal(reset.remainingSeconds, 2400);

  const brk = switchFocusMode(reset, "break");
  assert.equal(brk.mode, "break");
  assert.equal(brk.durationMinutes, 5);
  assert.equal(brk.completedSessions, 2);
});

test("computeEndTimeLabel and toggleDockShortcutMode behave deterministically", () => {
  const base = new Date(2026, 0, 1, 14, 15, 0).getTime();
  assert.equal(computeEndTimeLabel(25 * 60, base), "2:40 PM");
  assert.equal(toggleDockShortcutMode("collapsed"), "actions");
  assert.equal(toggleDockShortcutMode("actions"), "collapsed");
  assert.equal(toggleDockShortcutMode("timer"), "collapsed");
});
