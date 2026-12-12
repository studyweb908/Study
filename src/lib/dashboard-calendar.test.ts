import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCalendarMonthGrid,
  buildDayActivityMap,
  computeStreakSummary,
  getTimeGreeting,
  toLocalDateKey,
} from "./dashboard-calendar";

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
