import type { FlashcardSetRecord, UnifiedStudyQueue } from "./api";
import type { DueFlashcardQueueItem } from "./spaced-repetition";
import {
  MAX_SAVED_AI_SUMMARIES,
  sanitizeSavedAiSummaryItem,
  type SavedAiSummaryItem,
} from "./summariser-history";
import type { WorkspaceCardSummary } from "./workspace-types";

export const OFFLINE_DECKS_STORAGE_PREFIX = "studyweb_offline_decks_v1";
export const OFFLINE_SUMMARIES_STORAGE_PREFIX = "studyweb_offline_summaries_v1";
export const OFFLINE_FLASHCARD_QUEUE_PREFIX = "studyweb_offline_flashcard_queue_v1";
export const MAX_OFFLINE_FLASHCARD_QUEUE = 200;

export type Sm2Rating = "again" | "hard" | "good" | "easy";
export type FlashcardReviewRating = Sm2Rating | "known" | "difficult";

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type OfflineDecksSnapshot = {
  sets: FlashcardSetRecord[];
  queue: UnifiedStudyQueue | null;
  workspaces: WorkspaceCardSummary[];
  savedAt: string;
};

export type OfflineDecksSnapshotInput = {
  sets: FlashcardSetRecord[];
  queue?: UnifiedStudyQueue | null;
  workspaces?: WorkspaceCardSummary[];
  savedAt?: string;
};

export type OfflineSummariesSnapshot = {
  summaries: SavedAiSummaryItem[];
  savedAt: string;
};

export type OfflineFlashcardReviewItem = {
  id: string;
  workspaceId: string;
  deckId: string;
  cardId: string;
  rating: FlashcardReviewRating;
  apiRating: "known" | "difficult";
  queuedAt: string;
  attempts: number;
  lastError?: string;
};

export type OptimisticSm2Grade = {
  status: "known" | "difficult";
  apiRating: "known" | "difficult";
  quality: number;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lastReviewedAt: string;
  nextReviewAt: string;
};

export type FlushOfflineQueueResult = {
  syncedCount: number;
  failedCount: number;
  remaining: OfflineFlashcardReviewItem[];
  errors: string[];
};

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== "undefined") {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeUserSegment(userId?: string | null): string {
  const clean = (userId || "").trim();
  return clean || "default";
}

export function getOfflineDecksStorageKey(userId?: string | null): string {
  return `${OFFLINE_DECKS_STORAGE_PREFIX}:${normalizeUserSegment(userId)}`;
}

export function getOfflineSummariesStorageKey(userId?: string | null): string {
  return `${OFFLINE_SUMMARIES_STORAGE_PREFIX}:${normalizeUserSegment(userId)}`;
}

export function getOfflineFlashcardQueueStorageKey(userId?: string | null): string {
  return `${OFFLINE_FLASHCARD_QUEUE_PREFIX}:${normalizeUserSegment(userId)}`;
}

export function toApiFlashcardRating(rating: FlashcardReviewRating): "known" | "difficult" {
  if (rating === "again" || rating === "hard" || rating === "difficult") {
    return "difficult";
  }
  return "known";
}

export function toSm2Quality(rating: FlashcardReviewRating): number {
  switch (rating) {
    case "again":
      return 1;
    case "hard":
    case "difficult":
      return 3;
    case "good":
    case "known":
      return 4;
    case "easy":
      return 5;
  }
}

function sanitizeFlashcardSet(raw: unknown): FlashcardSetRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj._id === "string" && obj._id.trim() ? obj._id.trim() : "";
  const name = typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : "Study Deck";
  if (!id) return null;
  const cards = Array.isArray(obj.cards)
    ? obj.cards
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
        .map((c) => ({
          question: String(c.question || "").trim(),
          answer: String(c.answer || "").trim(),
          difficulty: typeof c.difficulty === "string" && c.difficulty.trim() ? c.difficulty : "medium",
        }))
        .filter((c) => c.question && c.answer)
    : [];
  return { _id: id, name, cards };
}

function sanitizeStudyQueue(raw: unknown): UnifiedStudyQueue | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.dueCards)) return null;

  const dueCards: DueFlashcardQueueItem[] = obj.dueCards
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
    .map((c): DueFlashcardQueueItem | null => {
      const id = typeof c.id === "string" ? c.id.trim() : "";
      const workspaceId = typeof c.workspaceId === "string" ? c.workspaceId.trim() : "";
      const deckId = typeof c.deckId === "string" ? c.deckId.trim() : "";
      const question = typeof c.question === "string" ? c.question.trim() : "";
      const answer = typeof c.answer === "string" ? c.answer.trim() : "";
      if (!id || !workspaceId || !deckId || !question || !answer) return null;
      const difficulty =
        c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium";
      const status =
        c.status === "known" || c.status === "difficult" ? c.status : "new";
      const dueReason =
        c.dueReason === "Needs review" || c.dueReason === "Due for review"
          ? c.dueReason
          : "New card";
      return {
        id,
        workspaceId,
        workspaceName:
          typeof c.workspaceName === "string" && c.workspaceName.trim()
            ? c.workspaceName
            : "Workspace",
        deckId,
        deckName:
          typeof c.deckName === "string" && c.deckName.trim() ? c.deckName : "Flashcards",
        question,
        answer,
        difficulty,
        status,
        repetitions: Number.isFinite(Number(c.repetitions)) ? Number(c.repetitions) : 0,
        intervalDays: Number.isFinite(Number(c.intervalDays)) ? Number(c.intervalDays) : 0,
        ...(typeof c.lastReviewedAt === "string" ? { lastReviewedAt: c.lastReviewedAt } : {}),
        ...(typeof c.nextReviewAt === "string" ? { nextReviewAt: c.nextReviewAt } : {}),
        dueReason,
        overdueHours: Number.isFinite(Number(c.overdueHours)) ? Number(c.overdueHours) : 0,
      };
    })
    .filter((c): c is DueFlashcardQueueItem => Boolean(c));

  return {
    dueCards,
    dueCount: Number.isFinite(Number(obj.dueCount)) ? Number(obj.dueCount) : dueCards.length,
    totalCards: Number.isFinite(Number(obj.totalCards)) ? Number(obj.totalCards) : dueCards.length,
    difficultCount: Number.isFinite(Number(obj.difficultCount)) ? Number(obj.difficultCount) : 0,
    newCount: Number.isFinite(Number(obj.newCount)) ? Number(obj.newCount) : 0,
    upcomingCount: Number.isFinite(Number(obj.upcomingCount)) ? Number(obj.upcomingCount) : 0,
    decksCount: Number.isFinite(Number(obj.decksCount)) ? Number(obj.decksCount) : 0,
    nextDueAt: typeof obj.nextDueAt === "string" ? obj.nextDueAt : null,
    weakTopics: Array.isArray(obj.weakTopics) ? obj.weakTopics : [],
  };
}

export function saveOfflineDecksSnapshot(
  userId: string | null | undefined,
  snapshot: OfflineDecksSnapshotInput,
  storage?: StorageLike | null
): OfflineDecksSnapshot {
  const cleanSets = (Array.isArray(snapshot.sets) ? snapshot.sets : [])
    .map((s) => sanitizeFlashcardSet(s))
    .filter((s): s is FlashcardSetRecord => Boolean(s));
  const cleanQueue = snapshot.queue ? sanitizeStudyQueue(snapshot.queue) : null;
  const cleanWorkspaces = Array.isArray(snapshot.workspaces) ? snapshot.workspaces : [];
  const payload: OfflineDecksSnapshot = {
    sets: cleanSets,
    queue: cleanQueue,
    workspaces: cleanWorkspaces,
    savedAt: snapshot.savedAt || new Date().toISOString(),
  };

  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(getOfflineDecksStorageKey(userId), JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return payload;
}

export function loadOfflineDecksSnapshot(
  userId?: string | null,
  storage?: StorageLike | null
): OfflineDecksSnapshot | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(getOfflineDecksStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.sets)) {
      return null;
    }
    const sets = parsed.sets
      .map((s) => sanitizeFlashcardSet(s))
      .filter((s): s is FlashcardSetRecord => Boolean(s));
    const queue = parsed.queue ? sanitizeStudyQueue(parsed.queue) : null;
    const workspaces = Array.isArray(parsed.workspaces)
      ? (parsed.workspaces as WorkspaceCardSummary[])
      : [];
    return {
      sets,
      queue,
      workspaces,
      savedAt:
        typeof parsed.savedAt === "string" && parsed.savedAt.trim()
          ? parsed.savedAt
          : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveOfflineSummariesSnapshot(
  userId: string | null | undefined,
  summaries: SavedAiSummaryItem[],
  storage?: StorageLike | null
): OfflineSummariesSnapshot {
  const seen = new Set<string>();
  const clean: SavedAiSummaryItem[] = [];
  for (const entry of Array.isArray(summaries) ? summaries : []) {
    const item = sanitizeSavedAiSummaryItem(entry);
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      clean.push(item);
    }
  }
  const payload: OfflineSummariesSnapshot = {
    summaries: clean.slice(0, MAX_SAVED_AI_SUMMARIES),
    savedAt: new Date().toISOString(),
  };

  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(getOfflineSummariesStorageKey(userId), JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return payload;
}

export function loadOfflineSummariesSnapshot(
  userId?: string | null,
  storage?: StorageLike | null
): OfflineSummariesSnapshot | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(getOfflineSummariesStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.summaries)) {
      return null;
    }
    const seen = new Set<string>();
    const summaries: SavedAiSummaryItem[] = [];
    for (const entry of parsed.summaries) {
      const item = sanitizeSavedAiSummaryItem(entry);
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        summaries.push(item);
      }
    }
    return {
      summaries: summaries.slice(0, MAX_SAVED_AI_SUMMARIES),
      savedAt:
        typeof parsed.savedAt === "string" && parsed.savedAt.trim()
          ? parsed.savedAt
          : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function computeOptimisticSm2Grade(
  current: { repetitions?: number; intervalDays?: number; easeFactor?: number },
  rating: FlashcardReviewRating,
  now: Date = new Date()
): OptimisticSm2Grade {
  const quality = toSm2Quality(rating);
  const prevEase =
    typeof current.easeFactor === "number" && Number.isFinite(current.easeFactor)
      ? Math.max(1.3, current.easeFactor)
      : 2.5;
  const nextEase = Math.max(
    1.3,
    Number((prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2))
  );
  const nowIso = now.toISOString();

  if (rating === "again" || rating === "hard" || rating === "difficult") {
    const nextReps = rating === "again" ? 0 : (current.repetitions || 0) + 1;
    const nextReview = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    return {
      status: "difficult",
      apiRating: "difficult",
      quality,
      repetitions: nextReps,
      intervalDays: 1,
      easeFactor: nextEase,
      lastReviewedAt: nowIso,
      nextReviewAt: nextReview.toISOString(),
    };
  }

  const nextReps = (current.repetitions || 0) + 1;
  let nextInterval: number;
  if (rating === "easy") {
    if (nextReps <= 1) nextInterval = 3;
    else if (nextReps === 2) nextInterval = 6;
    else nextInterval = Math.min(30, Math.round((current.intervalDays || 3) * nextEase));
  } else {
    nextInterval =
      nextReps <= 1
        ? 1
        : nextReps === 2
          ? 3
          : Math.min(30, Math.round((current.intervalDays || 3) * 2));
  }
  const nextReview = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);
  return {
    status: "known",
    apiRating: "known",
    quality,
    repetitions: nextReps,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    lastReviewedAt: nowIso,
    nextReviewAt: nextReview.toISOString(),
  };
}

export function applyOptimisticReviewToQueue(
  queue: UnifiedStudyQueue | null,
  input: {
    workspaceId: string;
    deckId: string;
    cardId: string;
    rating: FlashcardReviewRating;
    now?: Date;
  }
): UnifiedStudyQueue | null {
  if (!queue) return null;
  const targetIndex = queue.dueCards.findIndex(
    (c) =>
      c.deckId === input.deckId &&
      c.id === input.cardId &&
      (!input.workspaceId || c.workspaceId === input.workspaceId)
  );
  if (targetIndex === -1) return queue;

  const target = queue.dueCards[targetIndex];
  const grade = computeOptimisticSm2Grade(
    { repetitions: target.repetitions, intervalDays: target.intervalDays },
    input.rating,
    input.now ?? new Date()
  );

  if (grade.status === "known") {
    const remaining = queue.dueCards.filter((_, idx) => idx !== targetIndex);
    const nextDueMs = new Date(grade.nextReviewAt).getTime();
    const currentNextDueMs = queue.nextDueAt ? new Date(queue.nextDueAt).getTime() : null;
    const updatedNextDueAt =
      currentNextDueMs === null || !Number.isFinite(currentNextDueMs) || nextDueMs < currentNextDueMs
        ? grade.nextReviewAt
        : queue.nextDueAt;

    return {
      ...queue,
      dueCards: remaining,
      dueCount: Math.max(0, queue.dueCount - 1),
      upcomingCount: queue.upcomingCount + 1,
      difficultCount:
        target.dueReason === "Needs review"
          ? Math.max(0, queue.difficultCount - 1)
          : queue.difficultCount,
      newCount:
        target.dueReason === "New card" ? Math.max(0, queue.newCount - 1) : queue.newCount,
      nextDueAt: updatedNextDueAt,
    };
  }

  const updatedCard: DueFlashcardQueueItem = {
    ...target,
    status: "difficult",
    dueReason: "Needs review",
    repetitions: grade.repetitions,
    intervalDays: grade.intervalDays,
    lastReviewedAt: grade.lastReviewedAt,
    nextReviewAt: grade.nextReviewAt,
  };
  const reordered = [
    ...queue.dueCards.slice(0, targetIndex),
    ...queue.dueCards.slice(targetIndex + 1),
    updatedCard,
  ];
  return {
    ...queue,
    dueCards: reordered,
    difficultCount:
      target.dueReason === "Needs review" ? queue.difficultCount : queue.difficultCount + 1,
    newCount: target.dueReason === "New card" ? Math.max(0, queue.newCount - 1) : queue.newCount,
  };
}

function isValidRating(value: unknown): value is FlashcardReviewRating {
  return (
    value === "again" ||
    value === "hard" ||
    value === "good" ||
    value === "easy" ||
    value === "known" ||
    value === "difficult"
  );
}

function sanitizeQueueItem(raw: unknown): OfflineFlashcardReviewItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
  const workspaceId =
    typeof obj.workspaceId === "string" && obj.workspaceId.trim() ? obj.workspaceId.trim() : "";
  const deckId = typeof obj.deckId === "string" && obj.deckId.trim() ? obj.deckId.trim() : "";
  const cardId = typeof obj.cardId === "string" && obj.cardId.trim() ? obj.cardId.trim() : "";
  if (!id || !workspaceId || !deckId || !cardId || !isValidRating(obj.rating)) {
    return null;
  }
  return {
    id,
    workspaceId,
    deckId,
    cardId,
    rating: obj.rating,
    apiRating: toApiFlashcardRating(obj.rating),
    queuedAt:
      typeof obj.queuedAt === "string" && obj.queuedAt.trim()
        ? obj.queuedAt
        : new Date().toISOString(),
    attempts: Number.isFinite(Number(obj.attempts)) ? Math.max(0, Number(obj.attempts)) : 0,
    ...(typeof obj.lastError === "string" && obj.lastError.trim()
      ? { lastError: obj.lastError.trim() }
      : {}),
  };
}

export function getOfflineFlashcardQueue(
  userId?: string | null,
  storage?: StorageLike | null
): OfflineFlashcardReviewItem[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(getOfflineFlashcardQueueStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => sanitizeQueueItem(entry))
      .filter((entry): entry is OfflineFlashcardReviewItem => Boolean(entry))
      .slice(0, MAX_OFFLINE_FLASHCARD_QUEUE);
  } catch {
    return [];
  }
}

function writeOfflineFlashcardQueue(
  userId: string | null | undefined,
  items: OfflineFlashcardReviewItem[],
  storage?: StorageLike | null
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const key = getOfflineFlashcardQueueStorageKey(userId);
    if (items.length === 0) {
      store.removeItem(key);
    } else {
      store.setItem(key, JSON.stringify(items.slice(0, MAX_OFFLINE_FLASHCARD_QUEUE)));
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function enqueueOfflineFlashcardReview(
  userId: string | null | undefined,
  input: {
    workspaceId: string;
    deckId: string;
    cardId: string;
    rating: FlashcardReviewRating;
    queuedAt?: string;
    id?: string;
  },
  storage?: StorageLike | null
): OfflineFlashcardReviewItem[] {
  const existing = getOfflineFlashcardQueue(userId, storage);
  const nextItem: OfflineFlashcardReviewItem = {
    id:
      input.id ||
      `rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    workspaceId: input.workspaceId,
    deckId: input.deckId,
    cardId: input.cardId,
    rating: input.rating,
    apiRating: toApiFlashcardRating(input.rating),
    queuedAt: input.queuedAt || new Date().toISOString(),
    attempts: 0,
  };
  const next = [...existing, nextItem].slice(-MAX_OFFLINE_FLASHCARD_QUEUE);
  writeOfflineFlashcardQueue(userId, next, storage);
  return next;
}

export function clearOfflineFlashcardQueue(
  userId?: string | null,
  storage?: StorageLike | null
): void {
  writeOfflineFlashcardQueue(userId, [], storage);
}

export async function flushOfflineFlashcardQueue(
  userId: string | null | undefined,
  replay: (item: OfflineFlashcardReviewItem) => Promise<unknown>,
  storage?: StorageLike | null
): Promise<FlushOfflineQueueResult> {
  const initialQueue = getOfflineFlashcardQueue(userId, storage);
  if (initialQueue.length === 0) {
    return { syncedCount: 0, failedCount: 0, remaining: [], errors: [] };
  }

  const succeededIds = new Set<string>();
  const failedMap = new Map<string, OfflineFlashcardReviewItem>();
  const errors: string[] = [];

  for (const item of initialQueue) {
    try {
      await replay(item);
      succeededIds.add(item.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to sync flashcard review";
      errors.push(message);
      failedMap.set(item.id, {
        ...item,
        attempts: item.attempts + 1,
        lastError: message,
      });
    }
  }

  // Merge against latest queue in case reviews were enqueued during async replay
  const latestQueue = getOfflineFlashcardQueue(userId, storage);
  const remaining = latestQueue
    .filter((item) => !succeededIds.has(item.id))
    .map((item) => failedMap.get(item.id) ?? item);

  writeOfflineFlashcardQueue(userId, remaining, storage);

  return {
    syncedCount: succeededIds.size,
    failedCount: failedMap.size,
    remaining,
    errors,
  };
}

export function applyQueuedReviewsToSnapshot(
  snapshot: OfflineDecksSnapshot,
  queueItems: OfflineFlashcardReviewItem[]
): OfflineDecksSnapshot {
  if (!snapshot.queue || queueItems.length === 0) {
    return snapshot;
  }
  let nextQueue: UnifiedStudyQueue | null = snapshot.queue;
  for (const item of queueItems) {
    nextQueue = applyOptimisticReviewToQueue(nextQueue, {
      workspaceId: item.workspaceId,
      deckId: item.deckId,
      cardId: item.cardId,
      rating: item.rating,
      now: new Date(item.queuedAt),
    });
  }
  return {
    ...snapshot,
    queue: nextQueue,
  };
}

export function isOfflineOrNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!error || typeof error !== "object") {
    return false;
  }
  const errObj = error as { name?: string; status?: number; message?: string };
  if (errObj.name === "ApiError" && typeof errObj.status === "number" && errObj.status > 0) {
    return false;
  }
  const message = typeof errObj.message === "string" ? errObj.message : "";
  return /cannot reach|failed to fetch|networkerror|network request failed|load failed|offline|internet/i.test(
    message
  );
}
