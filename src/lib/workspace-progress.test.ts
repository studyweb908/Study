import test from "node:test";
import assert from "node:assert/strict";
import { computeNextFlashcardReview, computeWorkspaceProgress } from "./workspace-progress";

test("empty workspace has strictly 0 overall progress and zero mastery", () => {
  const result = computeWorkspaceProgress({
    notes: [],
    summaries: [],
    quizzes: [],
    flashcardDecks: [],
    plannerTasks: [],
    mindMaps: [],
    history: [],
  });

  assert.equal(result.overallProgress, 0);
  assert.equal(result.masteryBreakdown.quizPerformance, null);
  assert.equal(result.masteryBreakdown.taskCompletion, null);
  assert.equal(result.masteryBreakdown.flashcardMastery, null);
  assert.equal(result.activityCounts.studySessionsCount, 0);
});

test("creating a quiz counts as activity without inflating mastery until attempted", () => {
  const now = new Date("2026-12-11T10:00:00Z");
  const result = computeWorkspaceProgress(
    {
      notes: [],
      summaries: [],
      quizzes: [
        {
          id: "q1",
          workspaceId: "w1",
          title: "Thermodynamics Quiz",
          difficulty: "Medium",
          questions: [],
          attempts: [],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
      flashcardDecks: [],
      plannerTasks: [],
      mindMaps: [],
      history: [
        {
          id: "h1",
          workspaceId: "w1",
          activityType: "quiz_created",
          title: "Thermodynamics Quiz",
          action: "Quiz created",
          resourceType: "quizzes",
          resourceId: "q1",
          createdAt: now.toISOString(),
        },
      ],
    },
    now
  );

  assert.equal(result.activityCounts.quizzesCount, 1);
  assert.equal(result.activityCounts.quizAttemptsCount, 0);
  assert.equal(result.activityCounts.studySessionsCount, 1);
  assert.equal(result.overallProgress, 0);
});

test("weighted mastery reflects real quiz scores, completed tasks, and known flashcards", () => {
  const now = new Date("2026-12-11T10:00:00Z");
  const result = computeWorkspaceProgress(
    {
      notes: [],
      summaries: [],
      quizzes: [
        {
          id: "q1",
          workspaceId: "w1",
          title: "Cell Quiz",
          difficulty: "Medium",
          questions: [],
          attempts: [
            {
              id: "a1",
              score: 80,
              correctCount: 4,
              totalQuestions: 5,
              answers: [],
              results: [],
              takenAt: now.toISOString(),
            },
          ],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
      flashcardDecks: [
        {
          id: "d1",
          workspaceId: "w1",
          name: "Bio Deck",
          subject: "Biology",
          cards: [
            {
              id: "c1",
              question: "Q1",
              answer: "A1",
              difficulty: "easy",
              status: "known",
              repetitions: 2,
              intervalDays: 3,
            },
            {
              id: "c2",
              question: "Q2",
              answer: "A2",
              difficulty: "medium",
              status: "difficult",
              repetitions: 1,
              intervalDays: 1,
            },
          ],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
      plannerTasks: [
        {
          id: "t1",
          workspaceId: "w1",
          title: "Read chapter 1",
          description: "",
          status: "Completed",
          priority: "High",
          dueDate: now.toISOString(),
          scheduledTime: "09:00 AM",
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
        {
          id: "t2",
          workspaceId: "w1",
          title: "Practice problems",
          description: "",
          status: "To Do",
          priority: "Medium",
          dueDate: now.toISOString(),
          scheduledTime: "11:00 AM",
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
      mindMaps: [],
      history: [],
    },
    now
  );

  // quiz=80*0.45 (36) + tasks=50*0.30 (15) + flashcards=50*0.25 (12.5) = 63.5 -> 64
  assert.equal(result.masteryBreakdown.quizPerformance, 80);
  assert.equal(result.masteryBreakdown.taskCompletion, 50);
  assert.equal(result.masteryBreakdown.flashcardMastery, 50);
  assert.equal(result.overallProgress, 64);
});

test("spaced-repetition increases interval for known cards and resets to 1 day for difficult cards", () => {
  const now = new Date("2026-12-11T10:00:00Z");
  const firstKnown = computeNextFlashcardReview({ repetitions: 0, intervalDays: 0 }, "known", now);
  assert.equal(firstKnown.intervalDays, 1);
  assert.equal(firstKnown.status, "known");

  const secondKnown = computeNextFlashcardReview(
    { repetitions: 1, intervalDays: 1 },
    "known",
    now
  );
  assert.equal(secondKnown.intervalDays, 3);

  const difficult = computeNextFlashcardReview(
    { repetitions: 3, intervalDays: 6 },
    "difficult",
    now
  );
  assert.equal(difficult.intervalDays, 1);
  assert.equal(difficult.status, "difficult");
});
