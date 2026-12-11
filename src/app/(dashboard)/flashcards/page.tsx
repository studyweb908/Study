"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCw, Shuffle } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/charts/lazy-charts";
import { FlashcardFlipCard } from "@/components/flashcards/flashcard-flip-card";
import {
  aiApi,
  flashcardsApi,
  notesApi,
  type FlashcardSetRecord,
  type NoteRecord,
} from "@/lib/api";
import { NoteSelect } from "@/components/notes/note-select";
import { cn } from "@/lib/utils";

export default function FlashcardsPage() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [sets, setSets] = useState<FlashcardSetRecord[]>([]);
  const [noteId, setNoteId] = useState("");
  const [activeSet, setActiveSet] = useState<FlashcardSetRecord | null>(null);
  const [index, setIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      notesApi.list(),
      flashcardsApi.list().catch(() => ({ sets: [] as FlashcardSetRecord[] })),
    ])
      .then(([noteRes, setsRes]) => {
        if (!active) return;
        setNotes(noteRes.notes);
        setSets(setsRes.sets);
        if (setsRes.sets.length > 0) {
          setActiveSet((prev) => prev ?? setsRes.sets[0]);
        }
        if (noteRes.notes.length > 0) {
          setNoteId((prev) => prev || noteRes.notes[0]._id);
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
    setIndex((i) => Math.max(i - 1, 0));
    setShowAnswer(false);
  }, [cards.length]);

  const goNext = useCallback(() => {
    if (cards.length === 0) return;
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
    if (!noteId) {
      setError("Select a note first.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const { set } = await aiApi.generateFlashcards(noteId);
      setActiveSet(set);
      setSets((prev) => [set, ...prev.filter((s) => s._id !== set._id)]);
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
    setIndex(0);
    setShowAnswer(false);
    setShuffleKey((k) => k + 1);
  }

  function selectSet(set: FlashcardSetRecord) {
    setActiveSet(set);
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
          subtitle="Smart revision with interactive 3D flip cards"
        />
      }
    >
      <div className="space-y-5 pb-3 sm:pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          {notes.length > 0 ? (
            <NoteSelect
              notes={notes}
              value={noteId}
              onChange={(id) => {
                setNoteId(id);
                setError("");
              }}
              placeholder="Select note"
              className="w-full sm:max-w-xs"
              triggerClassName="h-10 rounded-xl"
            />
          ) : null}
          <Button
            className="w-full whitespace-nowrap sm:w-auto"
            onClick={generate}
            disabled={generating}
          >
            {generating ? "Generating..." : "Generate Flashcards"}
          </Button>
        </div>

        {error ? <p className="text-sm text-red-500 dark:text-red-400">{error}</p> : null}

        <div className="grid min-w-0 gap-5 lg:grid-cols-3 lg:items-start">
          <div className="flex min-w-0 flex-col items-center gap-6 lg:col-span-2">
            {card ? (
              <>
                <FlashcardFlipCard
                  key={`${activeSet?._id ?? "deck"}-${index}-${shuffleKey}`}
                  question={card.question}
                  answer={card.answer}
                  index={index}
                  total={cards.length}
                  flipped={showAnswer}
                  onFlip={toggleFlip}
                  deckName={activeSet?.name}
                />

                <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 pt-2">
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
                      {showAnswer ? "Question" : "Flip Card"}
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
              </>
            ) : (
              <GlassCard className="flex min-h-[300px] w-full flex-col items-center justify-center p-6 text-center sm:min-h-[360px]">
                <p className="text-sm text-muted">
                  {loading
                    ? "Loading your flashcard decks..."
                    : noteId
                      ? "Click Generate Flashcards to start studying."
                      : "Select a note, then generate flashcards."}
                </p>
              </GlassCard>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            <GlassCard className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Sets</h2>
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
                          "flex w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                          isActive
                            ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)]"
                            : "bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                        )}
                      >
                        <span className="min-w-0 truncate">{set.name}</span>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-xs tabular-nums",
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
                  {noteId
                    ? "Generate flashcards to see your deck here."
                    : "Select a note first."}
                </p>
              )}
            </GlassCard>

            <GlassCard>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Progress</h2>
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
                />
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
