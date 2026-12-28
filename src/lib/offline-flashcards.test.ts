import test from "node:test";
import assert from "node:assert/strict";
import {
  applyOptimisticReviewToQueue,
  applyQueuedReviewsToSnapshot,
  clearOfflineFlashcardQueue,
  computeOptimisticSm2Grade,
  enqueueOfflineFlashcardReview,
  flushOfflineFlashcardQueue,
  getOfflineDecksStorageKey,
  getOfflineFlashcardQueue,
  getOfflineFlashcardQueueStorageKey,
  getOfflineSummariesStorageKey,
  isOfflineOrNetworkError,
  loadOfflineDecksSnapshot,
  loadOfflineSummariesSnapshot,
  saveOfflineDecksSnapshot,
  saveOfflineSummariesSnapshot,
  toApiFlashcardRating,
  type StorageLike,
} from "./offline-flashcards";
import type { UnifiedStudyQueue } from "./spaced-repetition";
import type { SavedAiSummaryItem } from "./summariser-history";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeSampleQueue(): UnifiedStudyQueue {
  return {
    dueCards: [
      {
        id: "card-1",
        workspaceId: "ws-1",
        workspaceName: "Biology",
        deckId: "deck-1",
        deckName: "Cell Respiration",
        question: "Where does glycolysis occur?",
        answer: "Cytosol",
        difficulty: "easy",
        status: "new",
        repetitions: 0,
        intervalDays: 0,
        dueReason: "New card",
        overdueHours: 0,
      },
      {
        id: "card-2",
        workspaceId: "ws-1",
        workspaceName: "Biology",
        deckId: "deck-1",
        deckName: "Cell Respiration",
        question: "Main electron carrier in Krebs cycle?",
        answer: "NADH and FADH2",
        difficulty: "medium",
        status: "difficult",
        repetitions: 1,
        intervalDays: 1,
        dueReason: "Needs review",
        overdueHours: 3,
      },
    ],
    dueCount: 2,
    totalCards: 3,
    difficultCount: 1,
    newCount: 1,
    upcomingCount: 1,
    decksCount: 1,
    nextDueAt: "2026-12-30T10:00:00.000Z",
    weakTopics: [],
  };
}

test("storage keys are user-scoped and isolate users cleanly", () => {
  assert.equal(getOfflineDecksStorageKey("u1"), "studyweb_offline_decks_v1:u1");
  assert.equal(getOfflineDecksStorageKey(null), "studyweb_offline_decks_v1:default");
  assert.equal(getOfflineSummariesStorageKey("u2"), "studyweb_offline_summaries_v1:u2");
  assert.equal(
    getOfflineFlashcardQueueStorageKey("u1"),
    "studyweb_offline_flashcard_queue_v1:u1"
  );
});

test("saveOfflineDecksSnapshot and loadOfflineDecksSnapshot round-trip sets, queue, and workspaces", () => {
  const storage = createMemoryStorage();
  const queue = makeSampleQueue();

  saveOfflineDecksSnapshot(
    "user-1",
    {
      sets: [
        {
          _id: "deck-1",
          name: "Cell Respiration",
          cards: [
            { question: "Where does glycolysis occur?", answer: "Cytosol", difficulty: "easy" },
          ],
        },
      ],
      queue,
      savedAt: "2026-12-28T08:00:00.000Z",
    },
    storage
  );

  const loaded = loadOfflineDecksSnapshot("user-1", storage);
  assert.ok(loaded);
  assert.equal(loaded.sets.length, 1);
  assert.equal(loaded.sets[0]?.name, "Cell Respiration");
  assert.equal(loaded.queue?.dueCount, 2);
  assert.equal(loaded.savedAt, "2026-12-28T08:00:00.000Z");

  // Other user does not see user-1 snapshot
  assert.equal(loadOfflineDecksSnapshot("user-2", storage), null);

  // Corrupt JSON returns null gracefully
  storage.setItem(getOfflineDecksStorageKey("user-bad"), "{not-json");
  assert.equal(loadOfflineDecksSnapshot("user-bad", storage), null);
});

test("saveOfflineSummariesSnapshot and loadOfflineSummariesSnapshot deduplicate and persist briefs", () => {
  const storage = createMemoryStorage();
  const items: SavedAiSummaryItem[] = [
    {
      id: "sum-1",
      title: "Mitosis Brief",
      summary: "Cell division overview",
      keyPoints: ["Prophase", "Metaphase"],
      definitions: [{ term: "Spindle", meaning: "Microtubule structure" }],
      examTips: ["Know phases in order"],
      formatLabel: "Study Brief",
      createdAt: "2026-12-28T07:00:00.000Z",
    },
    {
      id: "sum-1",
      title: "Duplicate Brief",
      summary: "Ignored duplicate",
      keyPoints: [],
      definitions: [],
      examTips: [],
      formatLabel: "Study Brief",
      createdAt: "2026-12-28T07:00:00.000Z",
    },
  ];

  const saved = saveOfflineSummariesSnapshot("user-1", items, storage);
  assert.equal(saved.summaries.length, 1);

  const loaded = loadOfflineSummariesSnapshot("user-1", storage);
  assert.ok(loaded);
  assert.equal(loaded.summaries.length, 1);
  assert.equal(loaded.summaries[0]?.title, "Mitosis Brief");

  storage.setItem(getOfflineSummariesStorageKey("user-corrupt"), "bad json");
  assert.equal(loadOfflineSummariesSnapshot("user-corrupt", storage), null);
});

test("computeOptimisticSm2Grade and toApiFlashcardRating handle Again/Hard/Good/Easy and known/difficult", () => {
  const now = new Date("2026-12-28T10:00:00.000Z");

  assert.equal(toApiFlashcardRating("again"), "difficult");
  assert.equal(toApiFlashcardRating("hard"), "difficult");
  assert.equal(toApiFlashcardRating("difficult"), "difficult");
  assert.equal(toApiFlashcardRating("good"), "known");
  assert.equal(toApiFlashcardRating("easy"), "known");
  assert.equal(toApiFlashcardRating("known"), "known");

  const again = computeOptimisticSm2Grade({ repetitions: 3, intervalDays: 6 }, "again", now);
  assert.equal(again.status, "difficult");
  assert.equal(again.repetitions, 0);
  assert.equal(again.intervalDays, 1);
  assert.equal(again.nextReviewAt, "2026-12-28T22:00:00.000Z");

  const hard = computeOptimisticSm2Grade({ repetitions: 1, intervalDays: 1 }, "hard", now);
  assert.equal(hard.status, "difficult");
  assert.equal(hard.repetitions, 2);

  const good = computeOptimisticSm2Grade({ repetitions: 1, intervalDays: 1 }, "good", now);
  assert.equal(good.status, "known");
  assert.equal(good.repetitions, 2);
  assert.equal(good.intervalDays, 3);

  const easy = computeOptimisticSm2Grade({ repetitions: 0, intervalDays: 0 }, "easy", now);
  assert.equal(easy.status, "known");
  assert.equal(easy.repetitions, 1);
  assert.equal(easy.intervalDays, 3);
  assert.ok(easy.easeFactor >= 2.5);
});

test("applyOptimisticReviewToQueue updates local queue immediately for known and difficult ratings", () => {
  const now = new Date("2026-12-28T10:00:00.000Z");
  const queue = makeSampleQueue();

  // Marking card-1 as "good" removes it from dueCards and updates counts
  const afterGood = applyOptimisticReviewToQueue(queue, {
    workspaceId: "ws-1",
    deckId: "deck-1",
    cardId: "card-1",
    rating: "good",
    now,
  });
  assert.ok(afterGood);
  assert.equal(afterGood.dueCount, 1);
  assert.equal(afterGood.newCount, 0);
  assert.equal(afterGood.upcomingCount, 2);
  assert.deepEqual(
    afterGood.dueCards.map((c) => c.id),
    ["card-2"]
  );
  // 1-day interval (2026-12-29) is earlier than existing 2026-12-30
  assert.equal(afterGood.nextDueAt, "2026-12-29T10:00:00.000Z");

  // Marking card-1 as "again" moves it to end of dueCards and marks it Needs review
  const afterAgain = applyOptimisticReviewToQueue(queue, {
    workspaceId: "ws-1",
    deckId: "deck-1",
    cardId: "card-1",
    rating: "again",
    now,
  });
  assert.ok(afterAgain);
  assert.equal(afterAgain.dueCount, 2);
  assert.equal(afterAgain.difficultCount, 2);
  assert.equal(afterAgain.newCount, 0);
  assert.deepEqual(
    afterAgain.dueCards.map((c) => c.id),
    ["card-2", "card-1"]
  );
  assert.equal(afterAgain.dueCards[1]?.dueReason, "Needs review");
});

test("enqueueOfflineFlashcardReview and flushOfflineFlashcardQueue pop succeeded items and retain failed items", async () => {
  const storage = createMemoryStorage();

  enqueueOfflineFlashcardReview(
    "user-1",
    {
      id: "q1",
      workspaceId: "ws-1",
      deckId: "deck-1",
      cardId: "card-1",
      rating: "good",
      queuedAt: "2026-12-28T10:00:00.000Z",
    },
    storage
  );
  enqueueOfflineFlashcardReview(
    "user-1",
    {
      id: "q2",
      workspaceId: "ws-1",
      deckId: "deck-1",
      cardId: "card-2",
      rating: "again",
      queuedAt: "2026-12-28T10:01:00.000Z",
    },
    storage
  );
  enqueueOfflineFlashcardReview(
    "user-1",
    {
      id: "q3",
      workspaceId: "ws-1",
      deckId: "deck-1",
      cardId: "card-3",
      rating: "easy",
      queuedAt: "2026-12-28T10:02:00.000Z",
    },
    storage
  );

  assert.equal(getOfflineFlashcardQueue("user-1", storage).length, 3);

  const replayedIds: string[] = [];
  const firstFlush = await flushOfflineFlashcardQueue(
    "user-1",
    async (item) => {
      replayedIds.push(item.id);
      if (item.id === "q2") {
        throw new Error("Transient network timeout");
      }
      // Simulate a concurrent enqueue during async replay of q3
      if (item.id === "q3") {
        enqueueOfflineFlashcardReview(
          "user-1",
          {
            id: "q4",
            workspaceId: "ws-1",
            deckId: "deck-1",
            cardId: "card-4",
            rating: "hard",
            queuedAt: "2026-12-28T10:03:00.000Z",
          },
          storage
        );
      }
    },
    storage
  );

  assert.deepEqual(replayedIds, ["q1", "q2", "q3"]);
  assert.equal(firstFlush.syncedCount, 2);
  assert.equal(firstFlush.failedCount, 1);
  assert.equal(firstFlush.remaining.length, 2);
  assert.equal(firstFlush.remaining[0]?.id, "q2");
  assert.equal(firstFlush.remaining[0]?.attempts, 1);
  assert.equal(firstFlush.remaining[0]?.lastError, "Transient network timeout");
  assert.equal(firstFlush.remaining[1]?.id, "q4");

  // Second flush succeeds for all remaining items
  const secondFlush = await flushOfflineFlashcardQueue("user-1", async () => ({ ok: true }), storage);
  assert.equal(secondFlush.syncedCount, 2);
  assert.equal(secondFlush.failedCount, 0);
  assert.equal(secondFlush.remaining.length, 0);
  assert.equal(getOfflineFlashcardQueue("user-1", storage).length, 0);

  clearOfflineFlashcardQueue("user-1", storage);
  assert.equal(getOfflineFlashcardQueue("user-1", storage).length, 0);
});

test("applyQueuedReviewsToSnapshot replays pending reviews onto cached snapshot", () => {
  const storage = createMemoryStorage();
  const snapshot = saveOfflineDecksSnapshot(
    "user-1",
    { sets: [], queue: makeSampleQueue() },
    storage
  );
  const queued = enqueueOfflineFlashcardReview(
    "user-1",
    {
      id: "q1",
      workspaceId: "ws-1",
      deckId: "deck-1",
      cardId: "card-1",
      rating: "known",
      queuedAt: "2026-12-28T10:05:00.000Z",
    },
    storage
  );

  const hydrated = applyQueuedReviewsToSnapshot(snapshot, queued);
  assert.equal(hydrated.queue?.dueCount, 1);
  assert.equal(hydrated.queue?.dueCards[0]?.id, "card-2");
});

test("isOfflineOrNetworkError detects network errors while ignoring HTTP ApiErrors", () => {
  assert.equal(
    isOfflineOrNetworkError(
      new Error("Cannot reach the StudyWeb API right now. Please refresh the page and try again.")
    ),
    true
  );
  assert.equal(isOfflineOrNetworkError(new TypeError("Failed to fetch")), true);

  const apiErr = Object.assign(new Error("Bad Request"), { name: "ApiError", status: 400 });
  assert.equal(isOfflineOrNetworkError(apiErr), false);
});
