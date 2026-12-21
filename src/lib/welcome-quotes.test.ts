import test from "node:test";
import assert from "node:assert/strict";
import {
  getDailyCelebrationCopy,
  getDailyWelcomeQuote,
  STUDY_WELCOME_QUOTES,
} from "./welcome-quotes";

test("getDailyWelcomeQuote returns deterministic day-seeded quotes and cycles cleanly", () => {
  const day = new Date("2026-12-21T10:00:00.000Z");
  const first = getDailyWelcomeQuote(day, 0);
  const repeat = getDailyWelcomeQuote(day, 0);
  const next = getDailyWelcomeQuote(day, 1);
  const wrapped = getDailyWelcomeQuote(day, STUDY_WELCOME_QUOTES.length);

  assert.equal(first.id, repeat.id);
  assert.notEqual(first.id, next.id);
  assert.equal(first.id, wrapped.id);
  assert.ok(first.text.length > 10 && first.author.length > 2);
});

test("getDailyCelebrationCopy celebrates showing up today across streak tiers", () => {
  const day = new Date("2026-12-21T10:00:00.000Z");
  const dayZero = getDailyCelebrationCopy({
    firstName: "Aarav",
    currentStreak: 0,
    activeToday: false,
    pendingCount: 2,
    date: day,
  });
  assert.match(dayZero.headlinePrefix, /came in today/i);
  assert.equal(dayZero.headlineHighlight, "Aarav.");
  assert.match(dayZero.streakBanner, /Day 1/i);

  const highStreak = getDailyCelebrationCopy({
    firstName: "Aarav",
    currentStreak: 7,
    activeToday: true,
    pendingCount: 0,
    date: day,
  });
  assert.match(highStreak.celebrationNote, /7 days unbroken/i);
  assert.match(highStreak.streakBanner, /7-Day Streak/i);
});
