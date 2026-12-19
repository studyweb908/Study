import type {
  WorkspaceFlashcardDeck,
  WorkspaceFlashcardItem,
} from "./workspace-types";
import type { WeakTopicItem } from "./weak-topics";

export type FlashcardDueReason =
  | "Needs review"
  | "Due for review"
  | "New card"
  | "Scheduled later";

export type DueFlashcardQueueItem = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  deckId: string;
  deckName: string;
  question: string;
  answer: string;
  difficulty: "easy" | "medium" | "hard";
  status: "new" | "known" | "difficult";
  repetitions: number;
  intervalDays: number;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  dueReason: Exclude<FlashcardDueReason, "Scheduled later">;
  overdueHours: number;
};

export type UnifiedStudyQueue = {
  dueCards: DueFlashcardQueueItem[];
  dueCount: number;
  totalCards: number;
  difficultCount: number;
  newCount: number;
  upcomingCount: number;
  decksCount: number;
  nextDueAt: string | null;
  weakTopics: WeakTopicItem[];
};

function parseTimestamp(value?: string): number | null {
  if (!value) return null;
  const ts = new Date(value).getTime();
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Determines whether a flashcard should appear in the active spaced-repetition
 * review queue right now.
 */
export function isFlashcardDue(
  card: Pick<WorkspaceFlashcardItem, "status" | "nextReviewAt">,
  now: Date = new Date()
): boolean {
  if (card.status === "difficult") return true;
  const nextTs = parseTimestamp(card.nextReviewAt);
  if (nextTs === null) return true;
  return nextTs <= now.getTime();
}

export function getFlashcardDueReason(
  card: Pick<WorkspaceFlashcardItem, "status" | "nextReviewAt">,
  now: Date = new Date()
): FlashcardDueReason {
  if (card.status === "difficult") return "Needs review";
  const nextTs = parseTimestamp(card.nextReviewAt);
  if (nextTs === null) return "New card";
  if (nextTs <= now.getTime()) return "Due for review";
  return "Scheduled later";
}

function cardPriorityBucket(
  card: Pick<WorkspaceFlashcardItem, "status" | "nextReviewAt">,
  now: Date
): number {
  const reason = getFlashcardDueReason(card, now);
  if (reason === "Needs review") return 0;
  if (reason === "Due for review") return 1;
  if (reason === "New card") return 2;
  return 3;
}

/**
 * Orders flashcards for optimal spaced repetition:
 * 1) Difficult ("Needs review") cards first
 * 2) Overdue cards (oldest scheduled time first)
 * 3) Unreviewed ("New") cards
 * 4) Upcoming scheduled cards (earliest nextReviewAt first)
 */
export function sortFlashcardsForSpacedRepetition<
  T extends Pick<WorkspaceFlashcardItem, "status" | "nextReviewAt">
>(cards: readonly T[], now: Date = new Date()): T[] {
  return [...cards].sort((a, b) => {
    const bucketA = cardPriorityBucket(a, now);
    const bucketB = cardPriorityBucket(b, now);
    if (bucketA !== bucketB) return bucketA - bucketB;

    const tsA = parseTimestamp(a.nextReviewAt) ?? 0;
    const tsB = parseTimestamp(b.nextReviewAt) ?? 0;
    return tsA - tsB;
  });
}

export function countDueFlashcardsInDeck(
  deck: Pick<WorkspaceFlashcardDeck, "cards">,
  now: Date = new Date()
): number {
  return deck.cards.filter((card) => isFlashcardDue(card, now)).length;
}

/**
 * Builds the unified daily spaced-repetition queue across all workspace flashcard
 * decks and low-scoring quiz weak topics.
 */
export function buildStudyQueue(input: {
  decks: readonly WorkspaceFlashcardDeck[];
  workspaceNames?: Record<string, string>;
  weakTopics?: readonly WeakTopicItem[];
  now?: Date;
}): UnifiedStudyQueue {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const workspaceNames = input.workspaceNames ?? {};

  let totalCards = 0;
  let difficultCount = 0;
  let newCount = 0;
  let upcomingCount = 0;
  let earliestFutureMs: number | null = null;
  const dueEntries: DueFlashcardQueueItem[] = [];

  for (const deck of input.decks) {
    const workspaceName = workspaceNames[deck.workspaceId] || "Workspace";
    for (const card of deck.cards) {
      totalCards += 1;
      const reason = getFlashcardDueReason(card, now);

      if (reason === "Scheduled later") {
        upcomingCount += 1;
        const nextTs = parseTimestamp(card.nextReviewAt);
        if (nextTs !== null && (earliestFutureMs === null || nextTs < earliestFutureMs)) {
          earliestFutureMs = nextTs;
        }
        continue;
      }

      if (reason === "Needs review") {
        difficultCount += 1;
      } else if (reason === "New card") {
        newCount += 1;
      }

      const nextTs = parseTimestamp(card.nextReviewAt);
      const overdueHours =
        nextTs !== null && nextTs < nowMs
          ? Math.max(1, Math.round((nowMs - nextTs) / (60 * 60 * 1000)))
          : 0;

      dueEntries.push({
        id: card.id,
        workspaceId: deck.workspaceId,
        workspaceName,
        deckId: deck.id,
        deckName: deck.name,
        question: card.question,
        answer: card.answer,
        difficulty: card.difficulty,
        status: card.status,
        repetitions: card.repetitions,
        intervalDays: card.intervalDays,
        lastReviewedAt: card.lastReviewedAt,
        nextReviewAt: card.nextReviewAt,
        dueReason: reason,
        overdueHours,
      });
    }
  }

  const dueCards = sortFlashcardsForSpacedRepetition(dueEntries, now);

  return {
    dueCards,
    dueCount: dueCards.length,
    totalCards,
    difficultCount,
    newCount,
    upcomingCount,
    decksCount: input.decks.length,
    nextDueAt: earliestFutureMs !== null ? new Date(earliestFutureMs).toISOString() : null,
    weakTopics: [...(input.weakTopics ?? [])],
  };
}
