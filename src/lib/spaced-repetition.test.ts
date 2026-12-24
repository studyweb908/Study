import test from "node:test";
import assert from "node:assert/strict";
import { isUpperStudyGroupBoundary, mainNav } from "./navigation";
import {
  buildStudyQueue,
  countDueFlashcardsInDeck,
  getFlashcardDueReason,
  isFlashcardDue,
  sortFlashcardsForSpacedRepetition,
} from "./spaced-repetition";
import type { WorkspaceFlashcardDeck } from "./workspace-types";

const NOW = new Date("2026-12-18T12:00:00.000Z");

test("isUpperStudyGroupBoundary marks Voice Tutor as the cutoff with Mind Maps inside the upper study section", () => {
  const cutoffIndex = mainNav.findIndex((item) => isUpperStudyGroupBoundary(item.href));
  const mindMapsIndex = mainNav.findIndex((item) => item.href === "/mind-maps");
  assert.equal(cutoffIndex, 7);
  assert.ok(mindMapsIndex >= 0 && mindMapsIndex < cutoffIndex);
  assert.equal(mainNav[cutoffIndex]?.href, "/voice-tutor");
  assert.equal(isUpperStudyGroupBoundary("/dashboard"), false);
  assert.equal(isUpperStudyGroupBoundary("/planner"), false);
});

test("isFlashcardDue and getFlashcardDueReason classify new, difficult, overdue, and future cards", () => {
  assert.equal(isFlashcardDue({ status: "new", nextReviewAt: undefined }, NOW), true);
  assert.equal(getFlashcardDueReason({ status: "new", nextReviewAt: undefined }, NOW), "New card");

  assert.equal(
    isFlashcardDue(
      { status: "difficult", nextReviewAt: "2026-12-19T12:00:00.000Z" },
      NOW
    ),
    true
  );
  assert.equal(
    getFlashcardDueReason(
      { status: "difficult", nextReviewAt: "2026-12-19T12:00:00.000Z" },
      NOW
    ),
    "Needs review"
  );

  assert.equal(
    isFlashcardDue(
      { status: "known", nextReviewAt: "2026-12-18T06:00:00.000Z" },
      NOW
    ),
    true
  );
  assert.equal(
    getFlashcardDueReason(
      { status: "known", nextReviewAt: "2026-12-18T06:00:00.000Z" },
      NOW
    ),
    "Due for review"
  );

  assert.equal(
    isFlashcardDue(
      { status: "known", nextReviewAt: "2026-12-20T12:00:00.000Z" },
      NOW
    ),
    false
  );
  assert.equal(
    getFlashcardDueReason(
      { status: "known", nextReviewAt: "2026-12-20T12:00:00.000Z" },
      NOW
    ),
    "Scheduled later"
  );
});

test("sortFlashcardsForSpacedRepetition puts difficult cards first, then overdue known, then new, then future", () => {
  const ordered = sortFlashcardsForSpacedRepetition(
    [
      { id: "future", status: "known" as const, nextReviewAt: "2026-12-21T12:00:00.000Z" },
      { id: "new-card", status: "new" as const, nextReviewAt: undefined },
      { id: "overdue", status: "known" as const, nextReviewAt: "2026-12-18T04:00:00.000Z" },
      { id: "diff", status: "difficult" as const, nextReviewAt: "2026-12-19T00:00:00.000Z" },
    ],
    NOW
  );

  assert.deepEqual(
    ordered.map((c) => c.id),
    ["diff", "overdue", "new-card", "future"]
  );
});

test("buildStudyQueue aggregates due cards across decks, computes nextDueAt, and preserves weak topics", () => {
  const decks: WorkspaceFlashcardDeck[] = [
    {
      id: "deck-1",
      workspaceId: "ws-bio",
      name: "Cell Biology",
      subject: "Biology",
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-18T10:00:00.000Z",
      cards: [
        {
          id: "c1",
          question: "Where does glycolysis occur?",
          answer: "Cytosol",
          difficulty: "easy",
          status: "known",
          repetitions: 2,
          intervalDays: 3,
          nextReviewAt: "2026-12-20T09:00:00.000Z",
        },
        {
          id: "c2",
          question: "Final electron acceptor in aerobic respiration?",
          answer: "Oxygen",
          difficulty: "medium",
          status: "difficult",
          repetitions: 1,
          intervalDays: 1,
          nextReviewAt: "2026-12-18T22:00:00.000Z",
        },
      ],
    },
    {
      id: "deck-2",
      workspaceId: "ws-chem",
      name: "Thermodynamics",
      subject: "Chemistry",
      createdAt: "2026-12-11T10:00:00.000Z",
      updatedAt: "2026-12-18T10:00:00.000Z",
      cards: [
        {
          id: "c3",
          question: "What does negative delta G indicate?",
          answer: "Spontaneous exergonic reaction",
          difficulty: "medium",
          status: "new",
          repetitions: 0,
          intervalDays: 0,
        },
        {
          id: "c4",
          question: "First law of thermodynamics?",
          answer: "Energy is conserved",
          difficulty: "easy",
          status: "known",
          repetitions: 1,
          intervalDays: 1,
          nextReviewAt: "2026-12-18T06:00:00.000Z",
        },
      ],
    },
  ];

  assert.equal(countDueFlashcardsInDeck(decks[0], NOW), 1);
  assert.equal(countDueFlashcardsInDeck(decks[1], NOW), 2);

  const queue = buildStudyQueue({
    decks,
    workspaceNames: { "ws-bio": "Biology 101", "ws-chem": "Chem 201" },
    weakTopics: [
      {
        quizId: "q-1",
        topic: "Krebs Cycle",
        score: 52,
        attemptCount: 2,
        difficulty: "Medium",
        workspaceId: "ws-bio",
        workspaceName: "Biology 101",
      },
    ],
    now: NOW,
  });

  assert.equal(queue.totalCards, 4);
  assert.equal(queue.dueCount, 3);
  assert.equal(queue.difficultCount, 1);
  assert.equal(queue.newCount, 1);
  assert.equal(queue.upcomingCount, 1);
  assert.equal(queue.nextDueAt, "2026-12-20T09:00:00.000Z");
  assert.deepEqual(
    queue.dueCards.map((c) => c.id),
    ["c2", "c4", "c3"]
  );
  assert.equal(queue.dueCards[1]?.overdueHours, 6);
  assert.equal(queue.dueCards[0]?.workspaceName, "Biology 101");
  assert.equal(queue.weakTopics.length, 1);
});
