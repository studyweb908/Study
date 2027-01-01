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
  reconcilePersistedFocusTimer,
  resetFocusTimer,
  setFocusDuration,
  startFocusTimer,
  switchFocusMode,
  tickFocusTimer,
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

test("focus timer lifecycle runs, pauses, completes, resets, and preserves each tab on switch", () => {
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

  // Direct pause holds exact remaining seconds, then switching modes saves progress per tab
  const paused = pauseFocusTimer(running, t0 + 300_000);
  assert.equal(paused.status, "paused");
  assert.equal(paused.remainingSeconds, 2100);

  const resumedRun = startFocusTimer(paused, t0 + 310_000);
  // Switching from running focus to break pauses focus cleanly and preserves remaining time
  const brk = switchFocusMode(resumedRun, "break", t0 + 610_000);
  assert.equal(brk.mode, "break");
  assert.equal(brk.status, "idle");
  assert.equal(brk.durationMinutes, 5);
  assert.equal(brk.slots?.focus.status, "paused");
  assert.equal(brk.slots?.focus.durationMinutes, 40);
  assert.equal(brk.slots?.focus.remainingSeconds, 1800);

  // Edit break duration to 15m, start & pause at 10m remaining
  const brkCustom = setFocusDuration(brk, 15);
  const brkRun = startFocusTimer(brkCustom, t0 + 610_000);
  const backToFocus = switchFocusMode(brkRun, "focus", t0 + 610_000 + 300_000);

  // Returning to focus restores 40m paused at 1800s (30:00) instead of resetting!
  assert.equal(backToFocus.mode, "focus");
  assert.equal(backToFocus.status, "paused");
  assert.equal(backToFocus.durationMinutes, 40);
  assert.equal(backToFocus.remainingSeconds, 1800);
  // Break tab stays paused at 10m (600s) and 15m duration
  assert.equal(backToFocus.slots?.break.status, "paused");
  assert.equal(backToFocus.slots?.break.durationMinutes, 15);
  assert.equal(backToFocus.slots?.break.remainingSeconds, 600);

  // Complete focus from saved paused time
  const resumed = startFocusTimer(backToFocus, t0 + 950_000);
  const doneTick = tickFocusTimer(resumed, t0 + 950_000 + 1800_000);
  assert.equal(doneTick.justCompleted, true);
  assert.equal(doneTick.next.status, "complete");
  assert.equal(doneTick.next.completedSessions, 2);

  // Resetting focus keeps break tab's saved progress intact
  const reset = resetFocusTimer(doneTick.next);
  assert.equal(reset.status, "idle");
  assert.equal(reset.remainingSeconds, 2400);
  assert.equal(reset.slots?.break.status, "paused");
  assert.equal(reset.slots?.break.remainingSeconds, 600);
});

test("reconcilePersistedFocusTimer preserves both tabs and counts completed sessions while away", () => {
  const t0 = 1_700_000_000_000;
  const focus = setFocusDuration(createInitialFocusTimer("focus", 25, 2), 30);
  const running = startFocusTimer(focus, t0);
  const onBreak = switchFocusMode(running, "break", t0 + 300_000); // focus paused at 1500s
  const breakRunning = startFocusTimer(setFocusDuration(onBreak, 10), t0 + 305_000);

  // Simulate returning 2 minutes later (break still has 8 minutes left, focus stays paused at 25:00)
  const restored = reconcilePersistedFocusTimer(breakRunning, t0 + 305_000 + 120_000);
  assert.equal(restored.snapshot.mode, "break");
  assert.equal(restored.snapshot.status, "running");
  assert.equal(restored.snapshot.remainingSeconds, 480);
  assert.equal(restored.snapshot.slots?.focus.status, "paused");
  assert.equal(restored.snapshot.slots?.focus.durationMinutes, 30);
  assert.equal(restored.snapshot.slots?.focus.remainingSeconds, 1500);

  // Simulate focus completing while closed/away
  const focusOnly = startFocusTimer(createInitialFocusTimer("focus", 15, 2), t0);
  const afterFinish = reconcilePersistedFocusTimer(focusOnly, t0 + 16 * 60_000);
  assert.equal(afterFinish.completedFocusWhileAway, true);
  assert.equal(afterFinish.snapshot.status, "complete");
  assert.equal(afterFinish.snapshot.completedSessions, 3);
});

test("computeEndTimeLabel behaves deterministically", () => {
  const base = new Date(2026, 0, 1, 14, 15, 0).getTime();
  assert.equal(computeEndTimeLabel(25 * 60, base), "2:40 PM");
});
