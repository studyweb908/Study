import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCalendarMonthGrid,
  buildDayActivityMap,
  computeDailyGoalProgress,
  computeStreakMilestoneProgress,
  computeStreakSummary,
  formatStudyDuration,
  getTimeGreeting,
  normalizeDailyStudyGoalMinutes,
  resolveDefaultStreakGoal,
  toLocalDateKey,
} from "./dashboard-calendar";
import {
  buildDuolingoCheckmarkResolveNotes,
  buildDuolingoStreakIgnitionNotes,
} from "./streak-sound";

test("toLocalDateKey formats local year-month-day deterministically", () => {
  const d = new Date(2026, 11, 11, 15, 30, 0);
  assert.equal(toLocalDateKey(d), "2026-12-11");
  assert.equal(toLocalDateKey("not-a-date"), null);
});

test("getTimeGreeting returns morning, afternoon, and evening accurately", () => {
  assert.equal(getTimeGreeting(new Date(2026, 11, 11, 8, 0)), "Good morning");
  assert.equal(getTimeGreeting(new Date(2026, 11, 11, 14, 0)), "Good afternoon");
  assert.equal(getTimeGreeting(new Date(2026, 11, 11, 20, 0)), "Good evening");
});

test("computeStreakSummary counts consecutive study days including today or ending yesterday", () => {
  const now = new Date(2026, 11, 11, 12, 0, 0); // Fri Dec 11, 2026
  const map = buildDayActivityMap({
    activities: [
      { action: "Completed quiz", subject: "ATP", time: new Date(2026, 11, 11, 9, 0).toISOString() },
      { action: "Reviewed cards", subject: "Bio", time: new Date(2026, 11, 10, 18, 0).toISOString() },
      { action: "Uploaded notes", subject: "Algo", time: new Date(2026, 11, 9, 10, 0).toISOString() },
      { action: "Created note", subject: "Old", time: new Date(2026, 11, 2, 10, 0).toISOString() },
      { action: "Created note", subject: "Old2", time: new Date(2026, 11, 3, 10, 0).toISOString() },
    ],
  });

  const streak = computeStreakSummary(map, now);
  assert.equal(streak.activeToday, true);
  assert.equal(streak.currentStreak, 3);
  assert.equal(streak.longestStreak, 3);
  assert.equal(streak.activeDaysThisMonth, 5);
  assert.equal(streak.weekDays.length, 7);
  assert.equal(streak.weekDays[4].isToday, true); // Friday
  assert.equal(streak.weekDays[4].active, true);
});

test("computeStreakSummary preserves streak before first session of today", () => {
  const now = new Date(2026, 11, 11, 9, 0, 0);
  const map = buildDayActivityMap({
    activities: [
      { action: "Reviewed cards", subject: "Bio", time: new Date(2026, 11, 10, 18, 0).toISOString() },
      { action: "Uploaded notes", subject: "Algo", time: new Date(2026, 11, 9, 10, 0).toISOString() },
    ],
  });

  const streak = computeStreakSummary(map, now);
  assert.equal(streak.activeToday, false);
  assert.equal(streak.currentStreak, 2);
});

test("buildCalendarMonthGrid builds Monday-first 35 or 42 day grid with intensity levels", () => {
  const now = new Date(2026, 11, 11, 12, 0, 0);
  const map = buildDayActivityMap({
    activities: [
      { action: "Quiz", subject: "1", time: new Date(2026, 11, 11, 9, 0).toISOString() },
      { action: "Notes", subject: "2", time: new Date(2026, 11, 11, 10, 0).toISOString() },
      { action: "Cards", subject: "3", time: new Date(2026, 11, 11, 11, 0).toISOString() },
      { action: "Summary", subject: "4", time: new Date(2026, 11, 11, 12, 0).toISOString() },
    ],
  });

  const grid = buildCalendarMonthGrid(2026, 11, map, now);
  assert.ok(grid.length === 35 || grid.length === 42);
  // Dec 1, 2026 is Tuesday, so index 0 is Monday Nov 30
  assert.equal(grid[0].inCurrentMonth, false);
  assert.equal(grid[1].inCurrentMonth, true);
  assert.equal(grid[1].dayNumber, 1);

  const todayCell = grid.find((c) => c.isToday);
  assert.ok(todayCell);
  assert.equal(todayCell.dateKey, "2026-12-11");
  assert.equal(todayCell.activityCount, 4);
  assert.equal(todayCell.intensity, 3);
});

test("computeDailyGoalProgress and computeStreakMilestoneProgress calculate bounds accurately", () => {
  assert.deepEqual(computeDailyGoalProgress(2, 4), {
    doneCount: 2,
    totalCount: 4,
    percent: 50,
    isComplete: false,
  });
  assert.deepEqual(computeDailyGoalProgress(8, 3), {
    doneCount: 3,
    totalCount: 3,
    percent: 100,
    isComplete: true,
  });

  assert.equal(resolveDefaultStreakGoal(0), 7);
  assert.equal(resolveDefaultStreakGoal(7), 14);
  assert.equal(resolveDefaultStreakGoal(32), 50);

  assert.deepEqual(computeStreakMilestoneProgress(5, 7), {
    targetDays: 7,
    currentDays: 5,
    remainingDays: 2,
    percent: 71,
    reached: false,
  });
  assert.deepEqual(computeStreakMilestoneProgress(14, 14), {
    targetDays: 14,
    currentDays: 14,
    remainingDays: 0,
    percent: 100,
    reached: true,
  });
});

test("strictDailyGoalForToday requires daily study goal time to increment streak (+1)", () => {
  const now = new Date(2026, 11, 11, 12, 0, 0); // 2026-12-11
  const todayKey = toLocalDateKey(now)!;

  assert.equal(normalizeDailyStudyGoalMinutes(undefined), 15);
  assert.equal(normalizeDailyStudyGoalMinutes(0), 15);
  assert.equal(normalizeDailyStudyGoalMinutes(5), 5);
  assert.equal(normalizeDailyStudyGoalMinutes(999), 240);
  assert.equal(formatStudyDuration(65), "1m 05s");

  // 3 past active days (Dec 8, 9, 10) + non-goal activity today (Dec 11) before goal completed
  const beforeGoalMap = buildDayActivityMap({
    activities: [
      { action: "Completed quiz", subject: "1", time: new Date(2026, 11, 8, 9, 0).toISOString() },
      { action: "Completed quiz", subject: "2", time: new Date(2026, 11, 9, 9, 0).toISOString() },
      { action: "Completed quiz", subject: "3", time: new Date(2026, 11, 10, 9, 0).toISOString() },
      { action: "Scheduled task", subject: "Read notes", time: new Date(2026, 11, 11, 8, 0).toISOString() },
    ],
    studyTimeByDate: { [todayKey]: 180 }, // 3m studied
    dailyGoalMinutes: 5, // 5m goal
    todayKey,
    strictDailyGoalForToday: true,
  });

  const beforeStreak = computeStreakSummary(beforeGoalMap, now);
  assert.equal(beforeStreak.currentStreak, 3);
  assert.equal(beforeStreak.activeToday, false);

  // Reaching 5 minutes (300s) extends streak from 3 to 4 (+1)
  const completedGoalMap = buildDayActivityMap({
    activities: [
      { action: "Completed quiz", subject: "1", time: new Date(2026, 11, 8, 9, 0).toISOString() },
      { action: "Completed quiz", subject: "2", time: new Date(2026, 11, 9, 9, 0).toISOString() },
      { action: "Completed quiz", subject: "3", time: new Date(2026, 11, 10, 9, 0).toISOString() },
    ],
    studyTimeByDate: { [todayKey]: 300 },
    streakCompletedDates: [todayKey],
    dailyGoalMinutes: 5,
    todayKey,
    strictDailyGoalForToday: true,
  });

  const afterStreak = computeStreakSummary(completedGoalMap, now);
  assert.equal(afterStreak.currentStreak, 4);
  assert.equal(afterStreak.activeToday, true);

  // Duolingo audio note schedules exist in F# Major
  const ignitionNotes = buildDuolingoStreakIgnitionNotes();
  const resolveNotes = buildDuolingoCheckmarkResolveNotes();
  assert.ok(ignitionNotes.length >= 10);
  assert.ok(resolveNotes.length >= 3);
});
