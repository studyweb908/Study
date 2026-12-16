"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Loader2, RotateCw, Shuffle, Sparkles } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/charts/lazy-charts";
import { FlashcardFlipCard } from "@/components/flashcards/flashcard-flip-card";
import {
  aiApi,
  flashcardsApi,
  workspacesApi,
  type FlashcardSetRecord,
} from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import { cn } from "@/lib/utils";

const cardVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 32 : -32,
    opacity: 0,
    scale: 0.98,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -32 : 32,
    opacity: 0,
    scale: 0.98,
  }),
};

export default function FlashcardsPage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [sets, setSets] = useState<FlashcardSetRecord[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [activeSet, setActiveSet] = useState<FlashcardSetRecord | null>(null);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [showAnswer, setShowAnswer] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      workspacesApi.list({ archived: "active" }),
      flashcardsApi.list().catch(() => ({ sets: [] as FlashcardSetRecord[] })),
    ])
      .then(([wsRes, setsRes]) => {
        if (!active) return;
        setWorkspaces(wsRes.workspaces);
        setSets(setsRes.sets);
        if (setsRes.sets.length > 0) {
          setActiveSet((prev) => prev ?? setsRes.sets[0]);
        }
        if (wsRes.workspaces.length > 0) {
          const preferred =
            wsRes.workspaces.find(
              (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
            ) ?? wsRes.workspaces[0];
          setWorkspaceId((prev) => prev || preferred.id);
        }
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Failed to load flashcards");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = activeSet?.cards || [];
  const card = cards[index];

  const goPrev = useCallback(() => {
    if (cards.length === 0) return;
    setDirection(-1);
    setIndex((i) => Math.max(i - 1, 0));
    setShowAnswer(false);
  }, [cards.length]);

  const goNext = useCallback(() => {
    if (cards.length === 0) return;
    setDirection(1);
    setIndex((i) => Math.min(i + 1, cards.length - 1));
    setShowAnswer(false);
  }, [cards.length]);

  const toggleFlip = useCallback(() => {
    if (!card) return;
    setShowAnswer((v) => !v);
  }, [card]);

  useEffect(() => {
    if (!card) return;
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
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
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
  }, [card, goNext, goPrev, toggleFlip]);

  async function generate() {
    if (!workspaceId) {
      setError("Select a workspace first.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const { set } = await aiApi.generateFlashcards({ workspaceId });
      setActiveSet(set);
      setSets((prev) => [set, ...prev.filter((s) => s._id !== set._id)]);
      setDirection(1);
      setIndex(0);
      setShowAnswer(false);
      setShuffleKey((k) => k + 1);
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
    setDirection(1);
    setIndex(0);
    setShowAnswer(false);
    setShuffleKey((k) => k + 1);
  }

  function selectSet(set: FlashcardSetRecord) {
    setActiveSet(set);
    setDirection(1);
    setIndex(0);
    setShowAnswer(false);
    setShuffleKey((k) => k + 1);
    setError("");
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Flashcards"
          subtitle="Active recall decks with 3D frosted flip cards"
        />
      }
    >
      <div className="space-y-4 pb-3 sm:pb-2">
        <GlassCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            {workspaces.length > 0 ? (
              <div className="w-full sm:max-w-xs sm:flex-1">
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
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
            ) : (
              <p className="text-sm text-muted">
                Create a workspace with study materials to generate your first deck.{" "}
                <Link
                  href="/workspace"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Open Workspaces
                </Link>
              </p>
            )}
            <Button
              className="w-full whitespace-nowrap sm:w-auto"
              onClick={() => void generate()}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate flashcards
                </>
              )}
            </Button>
          </div>
        </GlassCard>

        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <div className="grid min-w-0 gap-5 lg:grid-cols-3 lg:items-start">
          <div className="flex min-w-0 flex-col items-center gap-4 lg:col-span-2">
            {card ? (
              <>
                <div className="w-full overflow-hidden">
                  <AnimatePresence mode="wait" initial={false} custom={direction}>
                    <motion.div
                      key={`${activeSet?._id ?? "deck"}-${index}-${shuffleKey}`}
                      custom={direction}
                      variants={cardVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full"
                    >
                      <FlashcardFlipCard
                        question={card.question}
                        answer={card.answer}
                        index={index}
                        total={cards.length}
                        flipped={showAnswer}
                        onFlip={toggleFlip}
                        deckName={activeSet?.name}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                <GlassCard className="w-full p-2.5 sm:p-3">
                  <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goPrev}
                      disabled={index === 0}
                      className="whitespace-nowrap"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Prev
                    </Button>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={toggleFlip}
                        className="whitespace-nowrap"
                      >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        {showAnswer ? "Show question" : "Flip card"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={shuffle}
                        disabled={cards.length < 2}
                        className="whitespace-nowrap"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                        Shuffle
                      </Button>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={goNext}
                      disabled={index >= cards.length - 1}
                      className="whitespace-nowrap"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </GlassCard>

                <p className="text-[11px] text-muted">
                  Keyboard: ← / → to navigate · Space to flip
                </p>
              </>
            ) : (
              <GlassCard className="min-h-[300px] w-full p-6 text-center sm:min-h-[360px]">
                <div className="flex flex-1 flex-col items-center justify-center">
                  <p className="text-sm text-muted">
                    {loading
                      ? "Loading your flashcard decks…"
                      : workspaceId
                        ? "Click Generate flashcards to start studying."
                        : "Select a workspace, then generate flashcards."}
                  </p>
                </div>
              </GlassCard>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            <GlassCard className="min-w-0 p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Decks</h2>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {sets.length}
                </span>
              </div>
              {sets.length > 0 ? (
                <div className="space-y-1.5">
                  {sets.map((set) => {
                    const isActive = activeSet?._id === set._id;
                    return (
                      <button
                        key={set._id}
                        type="button"
                        onClick={() => selectSet(set)}
                        className={cn(
                          "relative flex w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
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

            <GlassCard className="p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Session progress</h2>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {cards.length ? `${index + 1}/${cards.length}` : "0/0"}
                </span>
              </div>
              <div className="flex justify-center">
                <ProgressRing
                  value={
                    cards.length
                      ? Math.round(((index + 1) / cards.length) * 100)
                      : 0
                  }
                  label="Reviewed"
                />
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
