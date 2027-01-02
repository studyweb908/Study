"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  FolderKanban,
  Layers,
  Lightbulb,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  RotateCw,
  Shuffle,
  Sparkles,
  Target,
  Trash2,
  WifiOff,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MobileActionSheet } from "@/components/ui/mobile-action-sheet";
import {
  SlidingTabContent,
  SlidingTabs,
  useSlidingTabState,
} from "@/components/ui/sliding-tabs";
import { SplitFlapCounter } from "@/components/ui/split-flap-counter";
import {
  SwipeableFlashcardStack,
  type SwipeableFlashcardStackHandle,
} from "@/components/flashcards/swipeable-flashcard-stack";
import { useAuth } from "@/components/providers/auth-provider";
import {
  aiApi,
  flashcardsApi,
  invalidateApiCache,
  studyQueueApi,
  workspacesApi,
  type FlashcardSetRecord,
  type UnifiedStudyQueue,
} from "@/lib/api";
import {
  applyOptimisticReviewToQueue,
  applyQueuedReviewsToSnapshot,
  enqueueOfflineFlashcardReview,
  flushOfflineFlashcardQueue,
  getOfflineFlashcardQueue,
  isOfflineOrNetworkError,
  loadOfflineDecksSnapshot,
  saveOfflineDecksSnapshot,
  toApiFlashcardRating,
  type FlashcardReviewRating,
  type OfflineFlashcardReviewItem,
} from "@/lib/offline-flashcards";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import type { WeakTopicItem } from "@/lib/weak-topics";
import { buildWeakTopicTutorHref } from "@/lib/weak-topics";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import {
  StudyMomentumMeter,
  SessionXpRecapStrip,
} from "@/components/study/study-momentum-meter";
import type { ExplainConceptInput } from "@/lib/study-engagement";
import { computeFlashcardSessionXp } from "@/lib/study-momentum";
import { cn } from "@/lib/utils";

const CircularMilestoneRing = dynamic(
  () =>
    import("@/components/ui/circular-milestone-ring").then(
      (m) => m.CircularMilestoneRing
    ),
  { ssr: false }
);

const FannedRecapEmblem = dynamic(
  () =>
    import("@/components/ui/circular-milestone-ring").then(
      (m) => m.FannedRecapEmblem
    ),
  { ssr: false }
);

const StaggeredRecapStatsGrid = dynamic(
  () =>
    import("@/components/ui/circular-milestone-ring").then(
      (m) => m.StaggeredRecapStatsGrid
    ),
  { ssr: false }
);

const ExplainBottomSheet = dynamic(
  () =>
    import("@/components/study/explain-bottom-sheet").then(
      (m) => m.ExplainBottomSheet
    ),
  { ssr: false }
);

const MilestoneShareCard = dynamic(
  () =>
    import("@/components/study/milestone-share-card").then(
      (m) => m.MilestoneShareCard
    ),
  { ssr: false }
);

const FLASHCARD_MODES = ["due", "decks"] as const;

function formatNextDueLabel(iso: string | null): string {
  if (!iso) return "No upcoming reviews scheduled";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Scheduled soon";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function FlashcardsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const initialWorkspaces = workspacesApi.peekList({ archived: "active" })?.workspaces ?? [];
  const initialSets = flashcardsApi.peekList()?.sets ?? [];
  const initialQueue = studyQueueApi.peek() ?? null;
  const initialMode: "due" | "decks" =
    initialQueue && initialQueue.dueCount === 0 && initialSets.length > 0 ? "decks" : "due";

  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>(initialWorkspaces);
  const [sets, setSets] = useState<FlashcardSetRecord[]>(initialSets);
  const [queue, setQueue] = useState<UnifiedStudyQueue | null>(initialQueue);
  const [viewMode, viewDirection, setViewMode] = useSlidingTabState<"due" | "decks">(
    initialMode,
    FLASHCARD_MODES
  );
  const [dueIndex, setDueIndex] = useState(0);
  const [dueFlipped, setDueFlipped] = useState(false);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionKnown, setSessionKnown] = useState(0);
  const [knownStreak, setKnownStreak] = useState(0);
  const [bestKnownStreak, setBestKnownStreak] = useState(0);
  const [showMobileGenerator, setShowMobileGenerator] = useState(false);
  const [deckSheetOpen, setDeckSheetOpen] = useState(false);
  const [explainConcept, setExplainConcept] = useState<ExplainConceptInput | null>(
    null
  );
  const [lastDifficultCard, setLastDifficultCard] = useState<{
    question: string;
    answer: string;
    workspaceId: string;
    deckName: string;
  } | null>(null);
  const [drillingQuizId, setDrillingQuizId] = useState<string | null>(null);

  const [workspaceId, setWorkspaceId] = useState("");
  const [activeSet, setActiveSet] = useState<FlashcardSetRecord | null>(
    () => initialSets[0] ?? null
  );
  const [index, setIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FlashcardSetRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(() => !initialSets.length && !initialQueue);
  const [error, setError] = useState("");
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [pendingReviews, setPendingReviews] = useState<OfflineFlashcardReviewItem[]>(() =>
    getOfflineFlashcardQueue(user?.id)
  );
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");
  const dueStackRef = useRef<SwipeableFlashcardStackHandle | null>(null);
  const deckStackRef = useRef<SwipeableFlashcardStackHandle | null>(null);
  const isFlushingRef = useRef(false);

  const applyLoadedState = useCallback(
    (
      nextWorkspaces: WorkspaceCardSummary[],
      nextSets: FlashcardSetRecord[],
      nextQueue: UnifiedStudyQueue | null,
      requestedDueMode: boolean
    ) => {
      setWorkspaces(nextWorkspaces);
      setSets(nextSets);
      if (nextQueue) {
        setQueue(nextQueue);
        if (requestedDueMode || nextQueue.dueCount > 0 || nextSets.length === 0) {
          setViewMode("due");
        } else {
          setViewMode("decks");
        }
      } else if (nextSets.length > 0 && !requestedDueMode) {
        setViewMode("decks");
      }
      if (nextSets.length > 0) {
        setActiveSet((prev) => {
          if (prev && nextSets.some((s) => s._id === prev._id)) {
            return nextSets.find((s) => s._id === prev._id) ?? nextSets[0];
          }
          return nextSets[0];
        });
      } else {
        setActiveSet(null);
      }
      if (nextWorkspaces.length > 0) {
        const preferred =
          nextWorkspaces.find(
            (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
          ) ?? nextWorkspaces[0];
        setWorkspaceId((prev) => prev || preferred.id);
      }
    },
    [setViewMode]
  );

  const refreshQueue = useCallback(async () => {
    try {
      const nextQueue = await studyQueueApi.get();
      setQueue(nextQueue);
      setDueIndex((prev) =>
        nextQueue.dueCards.length > 0 ? Math.min(prev, nextQueue.dueCards.length - 1) : 0
      );
      return nextQueue;
    } catch {
      // Keep page functional even if queue endpoint fails transiently
      return null;
    }
  }, []);

  const loadFlashcardsData = useCallback(
    async (options?: { background?: boolean }) => {
      const requestedDueMode =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("mode") === "due";
      const queuedItems = getOfflineFlashcardQueue(user?.id);
      setPendingReviews(queuedItems);

      const loadFromCache = (): boolean => {
        const cached = loadOfflineDecksSnapshot(user?.id);
        if (!cached) return false;
        const hydrated = applyQueuedReviewsToSnapshot(cached, queuedItems);
        applyLoadedState(
          hydrated.workspaces,
          hydrated.sets,
          hydrated.queue,
          requestedDueMode
        );
        setUsingOfflineCache(true);
        setError("");
        return true;
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
        loadFromCache();
        if (!options?.background) setLoading(false);
        return;
      }

      const [wsRes, setsRes, queueRes] = await Promise.allSettled([
        workspacesApi.list({ archived: "active" }),
        flashcardsApi.list(),
        studyQueueApi.get(),
      ]);

      const wsFailed = wsRes.status === "rejected";
      const setsFailed = setsRes.status === "rejected";
      const queueFailed = queueRes.status === "rejected";

      const networkError =
        (wsFailed && isOfflineOrNetworkError(wsRes.reason)) ||
        (setsFailed && isOfflineOrNetworkError(setsRes.reason)) ||
        (queueFailed && isOfflineOrNetworkError(queueRes.reason));

      if (networkError && (wsFailed || setsFailed)) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          setIsOnline(false);
        }
        const restored = loadFromCache();
        if (!restored && !options?.background) {
          setError("You're offline and no cached flashcard decks were saved yet.");
        }
        if (!options?.background) setLoading(false);
        return;
      }

      if (wsFailed && setsFailed && queueFailed) {
        const restored = loadFromCache();
        if (!restored && !options?.background) {
          const reason = setsRes.reason || wsRes.reason;
          setError(reason instanceof Error ? reason.message : "Failed to load flashcards");
        }
        if (!options?.background) setLoading(false);
        return;
      }

      const nextWorkspaces =
        wsRes.status === "fulfilled" ? wsRes.value.workspaces : [];
      const nextSets = setsRes.status === "fulfilled" ? setsRes.value.sets : [];
      const nextQueue = queueRes.status === "fulfilled" ? queueRes.value : null;

      setUsingOfflineCache(false);
      saveOfflineDecksSnapshot(user?.id, {
        sets: nextSets,
        queue: nextQueue,
        workspaces: nextWorkspaces,
      });

      const hydratedQueue =
        queuedItems.length > 0 && nextQueue
          ? applyQueuedReviewsToSnapshot(
              {
                sets: nextSets,
                queue: nextQueue,
                workspaces: nextWorkspaces,
                savedAt: new Date().toISOString(),
              },
              queuedItems
            ).queue
          : nextQueue;

      applyLoadedState(nextWorkspaces, nextSets, hydratedQueue, requestedDueMode);
      if (!options?.background) setLoading(false);
    },
    [user?.id, applyLoadedState]
  );

  const flushPendingReviews = useCallback(async () => {
    if (isFlushingRef.current) return;
    const queued = getOfflineFlashcardQueue(user?.id);
    setPendingReviews(queued);
    if (queued.length === 0) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      return;
    }

    isFlushingRef.current = true;
    setSyncingQueue(true);
    try {
      const result = await flushOfflineFlashcardQueue(user?.id, (item) =>
        workspacesApi.reviewFlashcard(
          item.workspaceId,
          item.deckId,
          item.cardId,
          item.apiRating
        )
      );
      setPendingReviews(result.remaining);
      if (result.syncedCount > 0) {
        invalidateApiCache("/flashcards");
        invalidateApiCache("/study-queue");
        setSyncNotice(
          `Synced ${result.syncedCount} offline ${
            result.syncedCount === 1 ? "review" : "reviews"
          }`
        );
        setUsingOfflineCache(false);
        setError("");
        await loadFlashcardsData({ background: true });
      } else if (result.failedCount > 0 && result.errors[0]) {
        if (
          isOfflineOrNetworkError(new Error(result.errors[0])) &&
          typeof navigator !== "undefined" &&
          !navigator.onLine
        ) {
          setIsOnline(false);
        }
      }
    } finally {
      isFlushingRef.current = false;
      setSyncingQueue(false);
    }
  }, [user?.id, loadFlashcardsData]);

  useEffect(() => {
    if (!syncNotice) return;
    const timer = window.setTimeout(() => setSyncNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [syncNotice]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await loadFlashcardsData();
      if (!active) return;
      if (
        (typeof navigator === "undefined" || navigator.onLine) &&
        getOfflineFlashcardQueue(user?.id).length > 0
      ) {
        await flushPendingReviews();
      }
    })();
    return () => {
      active = false;
    };
  }, [loadFlashcardsData, flushPendingReviews, user?.id]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setError("");
      void (async () => {
        await flushPendingReviews();
        await loadFlashcardsData({ background: true });
      })();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushPendingReviews, loadFlashcardsData]);

  const dueCards = queue?.dueCards || [];
  const safeDueIndex = dueCards.length > 0 ? Math.min(dueIndex, dueCards.length - 1) : 0;
  const activeDueCard = viewMode === "due" ? dueCards[safeDueIndex] ?? null : null;

  const cards = activeSet?.cards || [];
  const card = viewMode === "decks" ? cards[index] : undefined;

  const goPrev = useCallback(() => {
    if (viewMode === "due") {
      if (dueCards.length === 0) return;
      setDueIndex((i) => Math.max(i - 1, 0));
      setDueFlipped(false);
      return;
    }
    if (cards.length === 0) return;
    setIndex((i) => Math.max(i - 1, 0));
    setShowAnswer(false);
  }, [viewMode, dueCards.length, cards.length]);

  const goNext = useCallback(() => {
    if (viewMode === "due") {
      if (dueCards.length === 0) return;
      setDueIndex((i) => Math.min(i + 1, dueCards.length - 1));
      setDueFlipped(false);
      return;
    }
    if (cards.length === 0) return;
    setIndex((i) => Math.min(i + 1, cards.length - 1));
    setShowAnswer(false);
  }, [viewMode, dueCards.length, cards.length]);

  const toggleFlip = useCallback(() => {
    if (viewMode === "due") {
      if (!activeDueCard) return;
      setDueFlipped((v) => !v);
      return;
    }
    if (!card) return;
    setShowAnswer((v) => !v);
  }, [viewMode, activeDueCard, card]);

  const goPrevAnimated = useCallback(() => {
    if (viewMode === "due") {
      if (safeDueIndex <= 0) return;
      if (dueStackRef.current) {
        dueStackRef.current.swipeOut("left", goPrev, { hideStamps: true });
      } else {
        goPrev();
      }
      return;
    }
    if (index <= 0) return;
    if (deckStackRef.current) {
      deckStackRef.current.swipeOut("left", goPrev, { hideStamps: true });
    } else {
      goPrev();
    }
  }, [viewMode, safeDueIndex, index, goPrev]);

  const goNextAnimated = useCallback(() => {
    if (viewMode === "due") {
      if (safeDueIndex >= dueCards.length - 1) return;
      if (dueStackRef.current) {
        dueStackRef.current.swipeOut("right", goNext, { hideStamps: true });
      } else {
        goNext();
      }
      return;
    }
    if (index >= cards.length - 1) return;
    if (deckStackRef.current) {
      deckStackRef.current.swipeOut("right", goNext, { hideStamps: true });
    } else {
      goNext();
    }
  }, [viewMode, safeDueIndex, dueCards.length, index, cards.length, goNext]);

  useEffect(() => {
    if (!card && !activeDueCard) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrevAnimated();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNextAnimated();
      } else if (
        e.key === " " &&
        target?.tagName !== "BUTTON" &&
        target?.getAttribute("role") !== "button"
      ) {
        e.preventDefault();
        toggleFlip();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, activeDueCard, goNextAnimated, goPrevAnimated, toggleFlip]);

  async function handleRateDueCard(rating: FlashcardReviewRating) {
    if (!activeDueCard || ratingLoading) return;
    const ratedCard = activeDueCard;
    const apiRating = toApiFlashcardRating(rating);
    const previousQueue = queue;
    const previousIndex = dueIndex;
    const previousStreak = knownStreak;
    const previousBestStreak = bestKnownStreak;

    setRatingLoading(true);
    setError("");
    setDueFlipped(false);
    setSessionReviewed((c) => c + 1);

    const optimisticQueue = applyOptimisticReviewToQueue(queue, {
      workspaceId: ratedCard.workspaceId,
      deckId: ratedCard.deckId,
      cardId: ratedCard.id,
      rating,
    });
    if (optimisticQueue) {
      setQueue(optimisticQueue);
      setDueIndex(
        optimisticQueue.dueCards.length > 0
          ? Math.min(safeDueIndex, optimisticQueue.dueCards.length - 1)
          : 0
      );
    }

    if (apiRating === "known") {
      setLastDifficultCard(null);
      setSessionKnown((c) => c + 1);
      const nextStreak = knownStreak + 1;
      setKnownStreak(nextStreak);
      setBestKnownStreak((prev) => Math.max(prev, nextStreak));
    } else {
      setKnownStreak(0);
      setLastDifficultCard({
        question: ratedCard.question,
        answer: ratedCard.answer,
        workspaceId: ratedCard.workspaceId,
        deckName: ratedCard.deckName,
      });
    }

    const queueLocally = () => {
      const nextQueued = enqueueOfflineFlashcardReview(user?.id, {
        workspaceId: ratedCard.workspaceId,
        deckId: ratedCard.deckId,
        cardId: ratedCard.id,
        rating,
      });
      setPendingReviews(nextQueued);
      saveOfflineDecksSnapshot(user?.id, {
        sets,
        queue: optimisticQueue ?? queue,
        workspaces,
      });
    };

    const browserOffline =
      !isOnline || (typeof navigator !== "undefined" && !navigator.onLine);
    if (browserOffline) {
      queueLocally();
      setRatingLoading(false);
      return;
    }

    try {
      await workspacesApi.reviewFlashcard(
        ratedCard.workspaceId,
        ratedCard.deckId,
        ratedCard.id,
        apiRating
      );
      const updatedQueue = await refreshQueue();
      saveOfflineDecksSnapshot(user?.id, {
        sets,
        queue: updatedQueue ?? optimisticQueue ?? queue,
        workspaces,
      });
    } catch (e) {
      if (isOfflineOrNetworkError(e)) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          setIsOnline(false);
        }
        setUsingOfflineCache(true);
        queueLocally();
      } else {
        setQueue(previousQueue);
        setDueIndex(previousIndex);
        setSessionReviewed((c) => Math.max(0, c - 1));
        setKnownStreak(previousStreak);
        setBestKnownStreak(previousBestStreak);
        if (apiRating === "known") {
          setSessionKnown((c) => Math.max(0, c - 1));
        }
        setError(e instanceof Error ? e.message : "Could not record review rating.");
      }
    } finally {
      setRatingLoading(false);
    }
  }

  async function handlePracticeWeakTopic(topic: WeakTopicItem) {
    if (drillingQuizId) return;
    if (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setError("You're offline — reconnect to generate a focused practice drill.");
      return;
    }
    setDrillingQuizId(topic.quizId);
    setError("");
    try {
      const { quiz } = await aiApi.practiceWeakTopic({
        quizId: topic.quizId,
        topic: topic.topic,
        workspaceId: topic.workspaceId,
        score: topic.score,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not create a focused practice drill right now."
      );
    } finally {
      setDrillingQuizId(null);
    }
  }

  async function generate() {
    if (!workspaceId) {
      setError("Select a workspace first.");
      return;
    }
    if (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setError("You're offline — reconnect to generate new AI flashcards.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const { set } = await aiApi.generateFlashcards({ workspaceId });
      const nextSets = [set, ...sets.filter((s) => s._id !== set._id)];
      setActiveSet(set);
      setSets(nextSets);
      setViewMode("decks");
      setIndex(0);
      setShowAnswer(false);
      setShuffleKey((k) => k + 1);
      const updatedQueue = await refreshQueue();
      saveOfflineDecksSnapshot(user?.id, {
        sets: nextSets,
        queue: updatedQueue ?? queue,
        workspaces,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function shuffle() {
    if (!activeSet) return;
    const shuffled = [...activeSet.cards].sort(() => Math.random() - 0.5);
    setActiveSet({ ...activeSet, cards: shuffled });
    setIndex(0);
    setShowAnswer(false);
    setShuffleKey((k) => k + 1);
  }

  function selectSet(set: FlashcardSetRecord) {
    setViewMode("decks");
    setActiveSet(set);
    setIndex(0);
    setShowAnswer(false);
    setShuffleKey((k) => k + 1);
    setError("");
  }

  async function confirmDeleteDeck() {
    if (!deleteTarget) return;
    if (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setDeleteTarget(null);
      setError("You're offline — reconnect to delete flashcard decks.");
      return;
    }
    const target = deleteTarget;
    setDeleting(true);
    setError("");
    try {
      await flashcardsApi.delete(target._id);
      const remaining = sets.filter((s) => s._id !== target._id);
      setSets(remaining);
      if (activeSet?._id === target._id) {
        setActiveSet(remaining[0] ?? null);
        setIndex(0);
        setShowAnswer(false);
      }
      setDeleteTarget(null);
      const updatedQueue = await refreshQueue();
      saveOfflineDecksSnapshot(user?.id, {
        sets: remaining,
        queue: updatedQueue ?? queue,
        workspaces,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete flashcard deck");
    } finally {
      setDeleting(false);
    }
  }

  const weakTopics = queue?.weakTopics ?? [];
  const showOfflineBadge = !isOnline || usingOfflineCache;

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Flashcards"
          subtitle="Spaced-repetition due queue and active recall decks"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-3 pb-2">
        <GlassCard className="p-3 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="flex w-full items-center gap-1.5 sm:w-auto sm:gap-2">
              <SlidingTabs<"due" | "decks">
                layoutId="flashcards-mode-pill"
                value={viewMode}
                onChange={setViewMode}
                size="sm"
                ariaLabel="Flashcards view mode"
                className="flex-1 sm:flex-none"
                items={[
                  {
                    value: "due",
                    label: "Due Queue",
                    icon: CalendarClock,
                    count: queue?.dueCount ?? 0,
                    testId: "flashcards-mode-due",
                  },
                  {
                    value: "decks",
                    label: "Decks",
                    icon: Layers,
                    count: sets.length,
                    testId: "flashcards-mode-decks",
                  },
                ]}
              />
              {sets.length > 0 ? (
                <button
                  type="button"
                  data-testid="flashcards-mobile-decks-sheet-trigger"
                  aria-label="Manage or switch flashcard decks"
                  onClick={() => setDeckSheetOpen(true)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] sm:hidden"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              ) : null}
              {dueCards.length + sets.length > 0 ? (
                <button
                  type="button"
                  data-testid="flashcards-mobile-new-toggle"
                  aria-expanded={showMobileGenerator}
                  onClick={() => setShowMobileGenerator((prev) => !prev)}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold transition sm:hidden",
                    showMobileGenerator
                      ? "border-[var(--primary)]/50 bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground"
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  New
                </button>
              ) : null}
            </div>

            <div
              className={cn(
                "flex-col gap-2 sm:flex sm:flex-row sm:flex-wrap sm:items-end",
                showMobileGenerator || dueCards.length + sets.length === 0 ? "flex" : "hidden"
              )}
            >
              {workspaces.length > 0 ? (
                <div className="w-full sm:w-56">
                  <label className="mb-1 block text-[10px] font-medium uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                    Source workspace
                  </label>
                  <WorkspaceSelect
                    workspaces={workspaces}
                    value={workspaceId}
                    onChange={(id) => {
                      setWorkspaceId(id);
                      setError("");
                    }}
                    placeholder="Select workspace"
                    testId="flashcards-workspace-select"
                  />
                </div>
              ) : null}
              <Button
                size="sm"
                className="h-11 w-full whitespace-nowrap px-4 text-xs sm:h-10 sm:w-auto sm:px-3.5"
                onClick={() => void generate()}
                disabled={generating || !workspaceId}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate flashcards
                  </>
                )}
              </Button>
            </div>
          </div>

          {showOfflineBadge || pendingReviews.length > 0 || syncNotice ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--panel-divider)] pt-2.5">
              {showOfflineBadge ? (
                <span
                  data-testid="flashcards-offline-badge"
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                >
                  <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Offline Mode · Cached Decks Ready
                </span>
              ) : null}
              {pendingReviews.length > 0 ? (
                <>
                  <span
                    data-testid="flashcards-pending-sync-badge"
                    className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300"
                  >
                    <CloudUpload className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Pending Sync ({pendingReviews.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="flashcards-sync-now"
                    disabled={syncingQueue}
                    onClick={() => void flushPendingReviews()}
                    className="h-11 rounded-full px-3.5 text-xs font-semibold sm:h-8 sm:px-3 sm:text-[11px]"
                  >
                    <RefreshCw
                      className={cn("h-3 w-3", syncingQueue && "animate-spin")}
                      aria-hidden="true"
                    />
                    {syncingQueue ? "Syncing…" : "Sync Now"}
                  </Button>
                </>
              ) : null}
              {syncNotice ? (
                <span
                  data-testid="flashcards-sync-notice"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {syncNotice}
                </span>
              ) : null}
            </div>
          ) : null}
        </GlassCard>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300"
          >
            {error}
          </div>
        ) : null}

        <div className="grid min-w-0 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="flex min-w-0 flex-col items-center gap-4 lg:col-span-8">
            <SlidingTabContent
              activeKey={viewMode}
              direction={viewDirection}
              className="w-full [&>div]:flex [&>div]:w-full [&>div]:flex-col [&>div]:items-center [&>div]:gap-4"
            >
            {viewMode === "due" ? (
              activeDueCard ? (
                <>
                  {/* Clean mobile progress bar + Desktop split-flap depletion header */}
                  <div className="w-full space-y-2 md:rounded-2xl md:border md:border-[var(--panel-border)] md:bg-[var(--panel-subtle)] md:px-4 md:py-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Link
                          href={`/workspace/${activeDueCard.workspaceId}?tab=flashcards&item=${activeDueCard.deckId}`}
                          prefetch={false}
                          className="inline-flex items-center gap-1.5 truncate font-semibold text-foreground hover:text-[var(--primary)]"
                        >
                          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                          <span className="truncate">{activeDueCard.workspaceName}</span>
                        </Link>
                        <span className="hidden text-muted sm:inline">/</span>
                        <span className="hidden truncate text-muted sm:inline">{activeDueCard.deckName}</span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                        <span className="font-semibold text-foreground md:hidden">
                          {safeDueIndex + 1} / {dueCards.length}
                        </span>
                        <div className="hidden items-center gap-1.5 text-foreground md:flex">
                          <span className="text-[11px] font-medium text-muted">Card</span>
                          <SplitFlapCounter value={safeDueIndex + 1} variant="flap" size="sm" />
                          <span className="font-mono text-[11px] tabular-nums text-muted">
                            of {dueCards.length}
                          </span>
                        </div>
                        <span aria-hidden="true" className="text-muted">·</span>
                        <span className="font-semibold text-emerald-700 md:hidden dark:text-emerald-300">
                          {sessionKnown} known
                        </span>
                        <div className="hidden items-center gap-1.5 text-emerald-700 md:flex dark:text-emerald-300">
                          <span className="text-[11px] font-medium">Known</span>
                          <SplitFlapCounter value={sessionKnown} variant="flap" size="sm" />
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const dueXp = computeFlashcardSessionXp({
                        reviewedCount: sessionReviewed,
                        knownCount: sessionKnown,
                        bestStreak: bestKnownStreak,
                      });
                      const dueStatus = `${activeDueCard.dueReason}${
                        activeDueCard.overdueHours > 0
                          ? ` · ${activeDueCard.overdueHours}h overdue`
                          : ""
                      }`;
                      const dueTone =
                        activeDueCard.dueReason === "Needs review"
                          ? "text-amber-800 dark:text-amber-300"
                          : activeDueCard.dueReason === "Due for review"
                            ? "text-blue-700 dark:text-blue-300"
                            : "text-emerald-700 dark:text-emerald-300";
                      return (
                        <StudyMomentumMeter
                          testId="flashcards-due-momentum"
                          current={safeDueIndex + 1}
                          total={dueCards.length}
                          streak={knownStreak}
                          xpEarned={dueXp.totalXp}
                          trailingLabel={dueStatus}
                          trailingToneClass={dueTone}
                        />
                      );
                    })()}
                  </div>

                  {/* Swypn Spatial 3-Layer Swipeable Stack */}
                  <SwipeableFlashcardStack
                    ref={dueStackRef}
                    cards={dueCards.map((c) => ({
                      id: `${c.deckId}-${c.id}`,
                      question: c.question,
                      answer: c.answer,
                      deckName: `${c.workspaceName} · ${c.deckName}`,
                    }))}
                    currentIndex={safeDueIndex}
                    flipped={dueFlipped}
                    onFlip={toggleFlip}
                    onSwipeRight={() => void handleRateDueCard("known")}
                    onSwipeLeft={() => void handleRateDueCard("difficult")}
                    rightLabel="KNOWN"
                    leftLabel="REVIEW"
                    disabled={ratingLoading}
                  />

                  {/* Swypn Rounded Floating Action Dock */}
                  <GlassCard className="w-full max-w-xl rounded-2xl p-2.5 lg:w-auto lg:min-w-[28rem] sm:rounded-full sm:px-4 sm:py-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:items-center sm:gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={goPrevAnimated}
                          disabled={safeDueIndex === 0}
                          className="h-11 rounded-xl px-2.5 text-xs sm:h-9 sm:rounded-full sm:px-3"
                          aria-label="Previous due card"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          Prev
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={toggleFlip}
                          className="h-11 rounded-xl px-3 text-xs sm:h-9 sm:rounded-full sm:px-3.5"
                        >
                          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                          {dueFlipped ? "Question" : "Flip"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={goNextAnimated}
                          disabled={safeDueIndex >= dueCards.length - 1}
                          className="h-11 rounded-xl px-2.5 text-xs sm:h-9 sm:rounded-full sm:px-3"
                          aria-label="Next due card"
                        >
                          Next
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>

                      <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:items-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          data-testid="due-queue-rate-difficult"
                          disabled={ratingLoading}
                          onClick={() => {
                            if (dueStackRef.current) {
                              dueStackRef.current.swipeOut("left", () =>
                                void handleRateDueCard("difficult")
                              );
                            } else {
                              void handleRateDueCard("difficult");
                            }
                          }}
                          className="h-11 rounded-xl border-amber-500/40 px-3 text-xs text-amber-800 hover:bg-amber-500/10 sm:h-9 sm:rounded-full sm:px-3.5 dark:text-amber-300"
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>Review (12h)</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          data-testid="due-queue-rate-known"
                          disabled={ratingLoading}
                          onClick={() => {
                            if (dueStackRef.current) {
                              dueStackRef.current.swipeOut("right", () =>
                                void handleRateDueCard("known")
                              );
                            } else {
                              void handleRateDueCard("known");
                            }
                          }}
                          className="h-11 rounded-xl px-3 text-xs shadow-sm sm:h-9 sm:rounded-full sm:px-4"
                        >
                          {ratingLoading ? (
                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>Mark Known</span>
                        </Button>
                      </div>
                    </div>
                  </GlassCard>

                  <div
                    className="grid w-full max-w-xl grid-cols-4 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-center"
                    role="group"
                    aria-label="SM-2 Recall Rating"
                  >
                    {(
                      [
                        {
                          id: "again",
                          label: "Again",
                          hint: "12h",
                          tone: "border-rose-500/35 bg-rose-500/10 text-rose-700 hover:bg-rose-500/18 dark:text-rose-300",
                        },
                        {
                          id: "hard",
                          label: "Hard",
                          hint: "12h",
                          tone: "border-amber-500/35 bg-amber-500/10 text-amber-800 hover:bg-amber-500/18 dark:text-amber-300",
                        },
                        {
                          id: "good",
                          label: "Good",
                          hint: "1-3d",
                          tone: "border-sky-500/35 bg-sky-500/10 text-sky-700 hover:bg-sky-500/18 dark:text-sky-300",
                        },
                        {
                          id: "easy",
                          label: "Easy",
                          hint: "3-6d",
                          tone: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/18 dark:text-emerald-300",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`due-queue-rate-${opt.id}`}
                        disabled={ratingLoading}
                        onClick={() => {
                          const dir =
                            opt.id === "again" || opt.id === "hard" ? "left" : "right";
                          if (dueStackRef.current) {
                            dueStackRef.current.swipeOut(dir, () =>
                              void handleRateDueCard(opt.id)
                            );
                          } else {
                            void handleRateDueCard(opt.id);
                          }
                        }}
                        className={cn(
                          "inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-1 text-xs font-semibold transition disabled:opacity-50 sm:min-h-8 sm:flex-row sm:gap-1 sm:rounded-full sm:px-3 sm:py-0 sm:text-[11px]",
                          opt.tone
                        )}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono text-[10px] opacity-75">{opt.hint}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-center">
                    <p className="text-[11px] text-muted">
                      Drag right for Known, left for 12h Review · ← / → navigate · Space flips
                    </p>
                    {dueFlipped || lastDifficultCard ? (
                      <button
                        type="button"
                        data-testid="flashcard-tell-me-more"
                        onClick={() => {
                          if (dueFlipped) {
                            setExplainConcept({
                              mode: "flashcard",
                              prompt: activeDueCard.question,
                              expectedAnswer: activeDueCard.answer,
                              sourceTitle: activeDueCard.deckName,
                            });
                          } else if (lastDifficultCard) {
                            setExplainConcept({
                              mode: "flashcard",
                              prompt: lastDifficultCard.question,
                              expectedAnswer: lastDifficultCard.answer,
                              sourceTitle: lastDifficultCard.deckName,
                            });
                          }
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/18 sm:min-h-8 sm:px-2.5 sm:text-[11px] dark:text-amber-300"
                      >
                        <Lightbulb className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                        {dueFlipped ? "Tell Me More" : "Explain missed card"}
                      </button>
                    ) : null}
                  </div>
                </>
              ) : (
                <GlassCard
                  data-testid="due-queue-empty"
                  className="flex min-h-[240px] w-full flex-col items-center justify-center p-5 text-center sm:min-h-[300px]"
                >
                  {sessionReviewed > 0 ? (
                    <div className="flex w-full max-w-md flex-col items-center">
                      <FannedRecapEmblem className="mb-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Queue Complete
                        </span>
                      </FannedRecapEmblem>
                      <CircularMilestoneRing
                        value={100}
                        centerLabel="Due Cleared"
                        ringColor="var(--success)"
                        thresholds={[25, 50, 75, 100]}
                        size="md"
                        className="my-3"
                      />
                      <h2 className="text-sm font-semibold text-foreground sm:text-base">
                        All caught up for today!
                      </h2>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                        {queue && queue.upcomingCount > 0
                          ? `${queue.upcomingCount} scheduled ${
                              queue.upcomingCount === 1 ? "card" : "cards"
                            } waiting for later review. Next due: ${formatNextDueLabel(queue.nextDueAt)}.`
                          : "Your active spaced-repetition queue is clear."}
                      </p>
                      <StaggeredRecapStatsGrid
                        className="mt-4"
                        items={[
                          {
                            id: "reviewed",
                            label: "Reviewed",
                            value: sessionReviewed,
                            icon: <Layers className="h-4 w-4 text-[var(--primary)]" />,
                            cardClassName:
                              "border-[var(--panel-border)] bg-[var(--panel-subtle)]",
                            valueClassName: "text-foreground",
                            labelClassName: "text-muted",
                          },
                          {
                            id: "known",
                            label: "Known",
                            value: sessionKnown,
                            icon: (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ),
                            cardClassName:
                              "border-emerald-500/25 bg-emerald-500/10",
                            valueClassName: "text-foreground",
                            labelClassName: "text-emerald-700 dark:text-emerald-300",
                          },
                          {
                            id: "scheduled",
                            label: "Scheduled",
                            value: queue?.upcomingCount ?? 0,
                            icon: (
                              <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                            ),
                            cardClassName: "border-sky-500/25 bg-sky-500/10",
                            valueClassName: "text-foreground",
                            labelClassName: "text-sky-700 dark:text-sky-300",
                          },
                        ]}
                      />
                      {(() => {
                        const recapXp = computeFlashcardSessionXp({
                          reviewedCount: sessionReviewed,
                          knownCount: sessionKnown,
                          bestStreak: bestKnownStreak,
                        });
                        return (
                          <div className="mt-3.5 w-full space-y-3">
                            <SessionXpRecapStrip
                              testId="flashcards-xp-recap"
                              title={`${recapXp.tierLabel} · ${recapXp.masteryPercent}% Known`}
                              totalXp={recapXp.totalXp}
                              bestStreak={bestKnownStreak}
                              breakdown={[
                                { id: "recall", label: "Active recall", xp: recapXp.baseXp },
                                { id: "streak", label: "Streak bonus", xp: recapXp.streakBonusXp },
                              ]}
                            />
                            <MilestoneShareCard
                              testId="flashcards-milestone-share"
                              sessionTitle="Due Queue Cleared"
                              xpEarned={recapXp.totalXp}
                              bestCombo={bestKnownStreak}
                              accuracyPercent={recapXp.masteryPercent}
                              nextActionLabel="Start Quick Quiz"
                              nextActionHref="/quizzes"
                              secondaryActionLabel="Drill Weak Topics"
                              secondaryActionHref="/progress/weak-topics"
                            />
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <>
                      <CheckCircle2 className="h-9 w-9 text-emerald-600 dark:text-emerald-400" />
                      <h2 className="mt-2.5 text-sm font-semibold text-foreground sm:text-base">
                        {loading
                          ? "Loading your spaced-repetition queue…"
                          : queue && queue.totalCards > 0
                            ? "All caught up for today!"
                            : "No workspace flashcards queued yet"}
                      </h2>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                        {queue && queue.upcomingCount > 0
                          ? `${queue.upcomingCount} scheduled ${
                              queue.upcomingCount === 1 ? "card" : "cards"
                            } waiting for later review. Next due: ${formatNextDueLabel(queue.nextDueAt)}.`
                          : "Generate a Study Pack from any workspace material or create flashcards to start your daily SM-2 queue."}
                      </p>
                    </>
                  )}
                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                    {sets.length > 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setViewMode("decks")}
                      >
                        Browse {sets.length} {sets.length === 1 ? "Deck" : "Decks"}
                      </Button>
                    ) : null}
                    <Button asChild size="sm">
                      <Link href="/workspace" prefetch={false}>Open Workspaces</Link>
                    </Button>
                  </div>
                </GlassCard>
              )
            ) : card ? (
              <>
                {sets.length > 1 ? (
                  <div
                    aria-label="Quick switch deck"
                    className="scrollbar-none flex w-full items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden"
                  >
                    {sets.map((set) => {
                      const isCurrent = activeSet?._id === set._id;
                      return (
                        <button
                          key={set._id}
                          type="button"
                          onClick={() => selectSet(set)}
                          className={cn(
                            "inline-flex min-h-11 max-w-[14rem] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
                            isCurrent
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                          )}
                        >
                          <span className="truncate">{set.name}</span>
                          <span className="font-mono text-[10px] opacity-80">
                            {set.cards.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Clean mobile Deck progress header + Desktop split-flap header */}
                <div className="w-full space-y-2 md:rounded-2xl md:border md:border-[var(--panel-border)] md:bg-[var(--panel-subtle)] md:px-4 md:py-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-semibold text-foreground">
                      {activeSet?.name ?? "Study Deck"}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="shrink-0 font-semibold tabular-nums text-foreground md:hidden">
                        {index + 1} / {cards.length}
                      </span>
                      <div className="hidden items-center gap-1.5 text-foreground md:flex">
                        <span className="text-[11px] font-medium text-muted">Card</span>
                        <SplitFlapCounter value={index + 1} variant="flap" size="sm" />
                        <span className="font-mono text-[11px] tabular-nums text-muted">
                          of {cards.length}
                        </span>
                      </div>
                      {activeSet ? (
                        <button
                          type="button"
                          data-testid="flashcard-active-deck-delete"
                          aria-label={`Delete deck ${activeSet.name}`}
                          title="Delete deck"
                          onClick={() => setDeleteTarget(activeSet)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted transition hover:bg-red-500/10 hover:text-red-600 sm:h-8 sm:w-8 sm:rounded-lg dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <StudyMomentumMeter
                    testId="flashcards-deck-momentum"
                    current={index + 1}
                    total={cards.length}
                    trailingLabel={`Card ${index + 1}/${cards.length}`}
                  />
                </div>

                {/* Swypn Spatial Card Stack in Deck Mode */}
                <SwipeableFlashcardStack
                  ref={deckStackRef}
                  cards={cards.map((c, cIdx) => ({
                    id: `${activeSet?._id ?? "deck"}-${cIdx}-${shuffleKey}`,
                    question: c.question,
                    answer: c.answer,
                    deckName: activeSet?.name,
                  }))}
                  currentIndex={index}
                  flipped={showAnswer}
                  onFlip={toggleFlip}
                  onSwipeRight={goNext}
                  onSwipeLeft={goPrev}
                  rightLabel="NEXT"
                  leftLabel="PREV"
                  disableSwipeRight={index >= cards.length - 1}
                  disableSwipeLeft={index <= 0}
                />

                {/* Swypn Pill Action Dock */}
                <GlassCard className="w-full max-w-xl rounded-2xl p-2.5 lg:w-auto lg:min-w-[24rem] sm:rounded-full sm:px-4 sm:py-2">
                  <div className="grid w-full grid-cols-2 gap-1.5 min-[380px]:grid-cols-4 sm:flex sm:items-center sm:justify-between sm:gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={goPrevAnimated}
                      disabled={index === 0}
                      className="h-11 rounded-xl whitespace-nowrap px-3 text-xs sm:h-9 sm:rounded-full"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Prev
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={toggleFlip}
                      className="h-11 rounded-xl whitespace-nowrap px-3.5 text-xs sm:h-9 sm:rounded-full"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      {showAnswer ? "Question" : "Flip"}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={shuffle}
                      disabled={cards.length < 2}
                      className="h-11 rounded-xl whitespace-nowrap px-3 text-xs sm:h-9 sm:rounded-full"
                    >
                      <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      Shuffle
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goNextAnimated}
                      disabled={index >= cards.length - 1}
                      className="h-11 rounded-xl whitespace-nowrap px-3.5 text-xs sm:h-9 sm:rounded-full"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </GlassCard>

                <div className="flex flex-wrap items-center justify-center gap-2 text-center">
                  <p className="text-[11px] text-muted">
                    Drag card to navigate deck · Space to flip · ← / → keys supported
                  </p>
                  {showAnswer ? (
                    <button
                      type="button"
                      data-testid="flashcard-deck-tell-me-more"
                      onClick={() =>
                        setExplainConcept({
                          mode: "flashcard",
                          prompt: card.question,
                          expectedAnswer: card.answer,
                          sourceTitle: activeSet?.name,
                        })
                      }
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/18 sm:min-h-8 sm:px-2.5 sm:text-[11px] dark:text-amber-300"
                    >
                      <Lightbulb className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                      Tell Me More
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <GlassCard className="min-h-[200px] w-full p-5 text-center sm:min-h-[280px]">
                <div className="flex flex-1 flex-col items-center justify-center">
                  <p className="text-xs text-muted sm:text-sm">
                    {loading
                      ? "Loading your flashcard decks…"
                      : workspaceId
                        ? "Click Generate flashcards to start studying."
                        : "Select a workspace, then generate flashcards."}
                  </p>
                </div>
              </GlassCard>
            )}
            </SlidingTabContent>
          </div>

          <div className="min-w-0 space-y-3 lg:col-span-4">
            <GlassCard className="min-w-0 p-3.5 sm:p-4 lg:h-full">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                  Spaced-Repetition Status
                </h2>
                <span className="font-mono text-xs tabular-nums text-[var(--primary)]">
                  {queue?.dueCount ?? 0} due
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2">
                  <p className="font-mono text-sm font-bold tabular-nums text-amber-700 sm:text-base dark:text-amber-300">
                    {queue?.difficultCount ?? 0}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">Needs Review</p>
                </div>
                <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2">
                  <p className="font-mono text-sm font-bold tabular-nums text-foreground sm:text-base">
                    {queue?.newCount ?? 0}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">New Cards</p>
                </div>
                <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2">
                  <p className="font-mono text-sm font-bold tabular-nums text-emerald-700 sm:text-base dark:text-emerald-400">
                    {queue?.upcomingCount ?? 0}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">Scheduled</p>
                </div>
              </div>
            </GlassCard>

            {weakTopics.length > 0 ? (
              <GlassCard className="min-w-0 p-4 sm:p-5 lg:h-full" data-testid="flashcards-weak-topics-panel">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-[var(--primary)]" />
                    <h2 className="text-sm font-semibold text-foreground">Weak Topics to Drill</h2>
                  </div>
                  <Link
                    href="/progress/weak-topics"
                    prefetch={false}
                    className="text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="space-y-2">
                  {weakTopics.slice(0, 4).map((topic) => (
                    <div
                      key={topic.quizId}
                      className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-xs font-semibold text-foreground">
                          {topic.topic}
                        </p>
                        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                          {topic.score}%
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-11 flex-1 gap-1 px-2.5 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                          disabled={drillingQuizId !== null}
                          onClick={() => void handlePracticeWeakTopic(topic)}
                        >
                          {drillingQuizId === topic.quizId ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Building…
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3 w-3" />
                              Practice drill
                            </>
                          )}
                        </Button>
                        <Button
                          asChild
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-11 w-11 px-0 text-xs sm:h-7 sm:w-auto sm:px-2 sm:text-[11px]"
                        >
                          <Link
                            href={buildWeakTopicTutorHref(topic)}
                            prefetch={false}
                            aria-label={`Ask AI Tutor about ${topic.topic}`}
                          >
                            <Bot className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            ) : null}

            <GlassCard className="min-w-0 p-4 sm:p-5 lg:h-full">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Decks</h2>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {sets.length}
                </span>
              </div>
              {sets.length > 0 ? (
                <div className="space-y-1.5">
                  {sets.map((set) => {
                    const isActive = viewMode === "decks" && activeSet?._id === set._id;
                    return (
                      <div key={set._id} className="flex min-w-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => selectSet(set)}
                          className={cn(
                            "relative flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                            isActive
                              ? "font-medium text-[var(--primary-fg)]"
                              : "bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                          )}
                        >
                          {isActive ? (
                            <motion.span
                              layoutId="flashcard-active-deck"
                              transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.7 }}
                              className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--primary)] shadow-sm"
                            />
                          ) : null}
                          <span className="relative z-10 min-w-0 truncate">{set.name}</span>
                          <span
                            className={cn(
                              "relative z-10 shrink-0 font-mono text-xs tabular-nums",
                              isActive ? "opacity-80" : "text-muted"
                            )}
                          >
                            {set.cards.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-flashcard-deck-${set._id}`}
                          aria-label={`Delete deck ${set.name}`}
                          title="Delete deck"
                          onClick={() => setDeleteTarget(set)}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 sm:h-10 sm:w-9 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted">
                  {workspaceId
                    ? "Generate flashcards to see your deck here."
                    : "Select a workspace first."}
                </p>
              )}
            </GlassCard>

            <GlassCard className="min-w-0 p-4 sm:p-5 lg:h-full">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Session progress</h2>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {viewMode === "due"
                    ? dueCards.length
                      ? `${safeDueIndex + 1}/${dueCards.length}`
                      : "0/0"
                    : cards.length
                      ? `${index + 1}/${cards.length}`
                      : "0/0"}
                </span>
              </div>
              <div className="flex justify-center">
                <CircularMilestoneRing
                  size="md"
                  thresholds={[25, 50, 75, 100]}
                  value={
                    viewMode === "due"
                      ? dueCards.length
                        ? Math.round(((safeDueIndex + 1) / dueCards.length) * 100)
                        : 100
                      : cards.length
                        ? Math.round(((index + 1) / cards.length) * 100)
                        : 0
                  }
                  centerLabel={viewMode === "due" ? "Due Queue" : "Reviewed"}
                />
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
      <ExplainBottomSheet
        open={Boolean(explainConcept)}
        concept={explainConcept}
        workspaceId={
          viewMode === "due"
            ? activeDueCard?.workspaceId || lastDifficultCard?.workspaceId || workspaceId
            : workspaceId
        }
        continueLabel="Got it — back to cards"
        onClose={() => setExplainConcept(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete flashcard deck?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" (${deleteTarget.cards.length} cards)? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete deck"
        destructive
        confirming={deleting}
        onConfirm={() => void confirmDeleteDeck()}
        onCancel={() => setDeleteTarget(null)}
      />

      <MobileActionSheet
        open={deckSheetOpen}
        title="Flashcard Decks"
        subtitle={`${sets.length} saved ${sets.length === 1 ? "deck" : "decks"}`}
        testId="flashcards-decks-action-sheet"
        onClose={() => setDeckSheetOpen(false)}
        items={[
          ...sets.map((set) => ({
            id: `select-${set._id}`,
            label: set.name,
            description: `${set.cards.length} ${set.cards.length === 1 ? "card" : "cards"}`,
            icon: Layers,
            tone: (viewMode === "decks" && activeSet?._id === set._id
              ? "primary"
              : "default") as "primary" | "default",
            onSelect: () => selectSet(set),
          })),
          ...(activeSet
            ? [
                {
                  id: "delete-active-deck",
                  label: `Delete "${activeSet.name}"`,
                  description: "Permanently remove this flashcard deck",
                  icon: Trash2,
                  tone: "danger" as const,
                  onSelect: () => setDeleteTarget(activeSet),
                },
              ]
            : []),
        ]}
      />
    </PageShell>
  );
}
