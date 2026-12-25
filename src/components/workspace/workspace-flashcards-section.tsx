/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  SwipeableFlashcardStack,
  type SwipeableFlashcardStackHandle,
} from "@/components/flashcards/swipeable-flashcard-stack";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Textarea } from "@/components/ui/input";
import { formatRelativeTime, formatShortDate } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import {
  countDueFlashcardsInDeck,
  getFlashcardDueReason,
  isFlashcardDue,
  sortFlashcardsForSpacedRepetition,
} from "@/lib/spaced-repetition";
import type {
  WorkspaceFlashcardDeck,
  WorkspaceFlashcardItem,
  WorkspaceNoteRecord,
  WorkspaceSummaryRecord,
} from "@/lib/workspace-types";

export function WorkspaceFlashcardsSection({
  workspaceId,
  notes,
  summaries,
  decks,
  initialSelectedDeckId,
  prefillSource,
  onClearPrefill,
  onWorkspaceMutated,
}: {
  workspaceId: string;
  notes: WorkspaceNoteRecord[];
  summaries: WorkspaceSummaryRecord[];
  decks: WorkspaceFlashcardDeck[];
  initialSelectedDeckId?: string;
  prefillSource?: { noteId?: string; summaryId?: string } | null;
  onClearPrefill?: () => void;
  onWorkspaceMutated: () => Promise<void>;
}) {
  const [creatorMode, setCreatorMode] = useState<"closed" | "ai" | "manual">(
    prefillSource ? "ai" : decks.length === 0 ? "ai" : "closed"
  );

  // AI generation
  const [sourceKind, setSourceKind] = useState<"notes" | "summary" | "text">(
    prefillSource?.summaryId
      ? "summary"
      : notes.length > 0
        ? "notes"
        : summaries.length > 0
          ? "summary"
          : "text"
  );
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    prefillSource?.noteId ? [prefillSource.noteId] : notes.map((n) => n.id)
  );
  const [selectedSummaryId, setSelectedSummaryId] = useState<string>(
    prefillSource?.summaryId || summaries[0]?.id || ""
  );
  const [customText, setCustomText] = useState("");
  const [deckNameInput, setDeckNameInput] = useState("");
  const [cardCount, setCardCount] = useState(8);
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");

  // Manual deck creation
  const [manualName, setManualName] = useState("");
  const [manualCards, setManualCards] = useState<
    { question: string; answer: string; difficulty: "easy" | "medium" | "hard" }[]
  >([{ question: "", answer: "", difficulty: "medium" }]);
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState("");

  // Study mode state
  const [activeDeckId, setActiveDeckId] = useState<string>(
    initialSelectedDeckId || decks[0]?.id || ""
  );
  const [queueMode, setQueueMode] = useState<"due" | "all">(() => {
    const initial = decks.find((d) => d.id === (initialSelectedDeckId || decks[0]?.id));
    return initial && countDueFlashcardsInDeck(initial) > 0 ? "due" : "all";
  });
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [studyError, setStudyError] = useState("");
  const wsStackRef = useRef<SwipeableFlashcardStackHandle | null>(null);

  // Edit cards panel
  const [editingDeck, setEditingDeck] = useState(false);
  const [editDeckName, setEditDeckName] = useState("");
  const [editCards, setEditCards] = useState<WorkspaceFlashcardItem[]>([]);
  const [savingDeckEdit, setSavingDeckEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<WorkspaceFlashcardDeck | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!prefillSource) return;
    setCreatorMode("ai");
    if (prefillSource.summaryId) {
      setSourceKind("summary");
      setSelectedSummaryId(prefillSource.summaryId);
    } else if (prefillSource.noteId) {
      setSourceKind("notes");
      setSelectedNoteIds([prefillSource.noteId]);
    }
    onClearPrefill?.();
  }, [prefillSource, onClearPrefill]);

  const notesIdKey = notes.map((n) => n.id).join(",");

  useEffect(() => {
    const allIds = notesIdKey ? notesIdKey.split(",") : [];
    setSelectedNoteIds((prev) => {
      const validPrev = prev.filter((id) => allIds.includes(id));
      return validPrev.length > 0 ? validPrev : allIds;
    });
  }, [notesIdKey]);

  useEffect(() => {
    if (initialSelectedDeckId && decks.some((d) => d.id === initialSelectedDeckId)) {
      setActiveDeckId(initialSelectedDeckId);
    }
  }, [initialSelectedDeckId, decks]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || decks[0] || null,
    [decks, activeDeckId]
  );

  const dueCount = useMemo(
    () => (activeDeck ? countDueFlashcardsInDeck(activeDeck) : 0),
    [activeDeck]
  );

  const orderedCards = useMemo(() => {
    if (!activeDeck) return [];
    const baseCards =
      queueMode === "due"
        ? activeDeck.cards.filter((c) => isFlashcardDue(c))
        : activeDeck.cards;
    if (!shuffledOrder) return sortFlashcardsForSpacedRepetition(baseCards);
    const map = new Map(baseCards.map((c) => [c.id, c]));
    const mapped = shuffledOrder
      .map((id) => map.get(id))
      .filter((c): c is WorkspaceFlashcardItem => Boolean(c));
    return mapped.length === baseCards.length
      ? mapped
      : sortFlashcardsForSpacedRepetition(baseCards);
  }, [activeDeck, queueMode, shuffledOrder]);

  const safeIndex = orderedCards.length > 0 ? Math.min(cardIndex, orderedCards.length - 1) : 0;
  const currentCard = orderedCards[safeIndex] || null;

  const selectDeck = (id: string) => {
    const target = decks.find((d) => d.id === id);
    setActiveDeckId(id);
    setQueueMode(target && countDueFlashcardsInDeck(target) > 0 ? "due" : "all");
    setCardIndex(0);
    setFlipped(false);
    setShuffledOrder(null);
    setEditingDeck(false);
    setStudyError("");
  };

  const handleGenerate = async () => {
    setAiError("");
    if (sourceKind === "notes" && notes.length === 0) {
      setAiError("Add materials to this workspace first to generate flashcards.");
      return;
    }
    if (sourceKind === "summary" && !selectedSummaryId) {
      setAiError("Select a workspace summary.");
      return;
    }
    if (sourceKind === "text" && customText.trim().length < 20) {
      setAiError("Enter at least a short paragraph of study text.");
      return;
    }
    setGenerating(true);
    try {
      const validSelectedIds = selectedNoteIds.filter((id) => notes.some((n) => n.id === id));
      const res = await workspacesApi.generateFlashcards(workspaceId, {
        noteIds: sourceKind === "notes" && validSelectedIds.length > 0 ? validSelectedIds : undefined,
        summaryId: sourceKind === "summary" ? selectedSummaryId : undefined,
        customText: sourceKind === "text" ? customText.trim() : undefined,
        name: deckNameInput.trim() || undefined,
        cardCount,
      });
      await onWorkspaceMutated();
      selectDeck(res.deck.id);
      setDeckNameInput("");
      setCreatorMode("closed");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Flashcard generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManualDeck = async () => {
    setManualError("");
    const valid = manualCards.filter((c) => c.question.trim() && c.answer.trim());
    if (!manualName.trim()) {
      setManualError("Enter a deck name.");
      return;
    }
    if (valid.length === 0) {
      setManualError("Add at least one card with both question and answer.");
      return;
    }
    setSavingManual(true);
    try {
      const res = await workspacesApi.createFlashcardDeck(workspaceId, {
        name: manualName.trim(),
        cards: valid.map((c) => ({
          question: c.question.trim(),
          answer: c.answer.trim(),
          difficulty: c.difficulty,
        })),
      });
      await onWorkspaceMutated();
      selectDeck(res.deck.id);
      setManualName("");
      setManualCards([{ question: "", answer: "", difficulty: "medium" }]);
      setCreatorMode("closed");
    } catch (err) {
      setManualError(err instanceof Error ? err.message : "Could not create deck");
    } finally {
      setSavingManual(false);
    }
  };

  const handleRateCard = async (rating: "known" | "difficult") => {
    if (!activeDeck || !currentCard) return;
    setReviewing(true);
    setStudyError("");
    try {
      await workspacesApi.reviewFlashcard(workspaceId, activeDeck.id, currentCard.id, rating);
      await onWorkspaceMutated();
      setFlipped(false);
      if (orderedCards.length > 1 && (queueMode === "all" || rating === "difficult")) {
        setCardIndex((prev) => (prev + 1) % orderedCards.length);
      }
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : "Could not save review");
    } finally {
      setReviewing(false);
    }
  };

  const openEditDeck = () => {
    if (!activeDeck) return;
    setEditDeckName(activeDeck.name);
    setEditCards(activeDeck.cards.map((c) => ({ ...c })));
    setEditingDeck(true);
  };

  const handleSaveDeckEdit = async () => {
    if (!activeDeck) return;
    const valid = editCards.filter((c) => c.question.trim() && c.answer.trim());
    if (valid.length === 0) {
      setStudyError("A deck needs at least one card.");
      return;
    }
    setSavingDeckEdit(true);
    try {
      await workspacesApi.updateFlashcardDeck(workspaceId, activeDeck.id, {
        name: editDeckName.trim() || activeDeck.name,
        cards: valid,
      });
      await onWorkspaceMutated();
      setEditingDeck(false);
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : "Could not update deck");
    } finally {
      setSavingDeckEdit(false);
    }
  };

  const handleDeleteDeck = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteFlashcardDeck(workspaceId, confirmDelete.id);
      if (activeDeckId === confirmDelete.id) {
        const rest = decks.filter((d) => d.id !== confirmDelete.id);
        setActiveDeckId(rest[0]?.id || "");
      }
      setConfirmDelete(null);
      setEditingDeck(false);
      await onWorkspaceMutated();
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const handleShuffle = () => {
    if (!activeDeck) return;
    const ids = activeDeck.cards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setFlipped(false);
  };

  const knownCount = activeDeck ? activeDeck.cards.filter((c) => c.status === "known").length : 0;
  const difficultCount = activeDeck
    ? activeDeck.cards.filter((c) => c.status === "difficult").length
    : 0;
  const deckMastery =
    activeDeck && activeDeck.cards.length > 0
      ? Math.round((knownCount / activeDeck.cards.length) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Generator / Creator Header */}
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Workspace Flashcards</h2>
            <p className="text-xs text-muted">
              Review with 3D flip cards and SM-2 spaced repetition, or generate decks from your uploaded workspace materials and summaries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "ai" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "ai" ? "closed" : "ai")}
              className="h-10 sm:h-8"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Generate Deck
            </Button>
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "manual" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "manual" ? "closed" : "manual")}
              className="h-10 sm:h-8"
            >
              <Plus className="h-3.5 w-3.5" /> New Manual Deck
            </Button>
          </div>
        </div>

        {creatorMode === "ai" ? (
          <div className="mt-4 space-y-4 border-t border-[var(--panel-divider)] pt-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "notes", label: `Workspace Materials (${notes.length})` },
                  { id: "summary", label: `Summaries (${summaries.length})` },
                  { id: "text", label: "Pasted Text" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSourceKind(src.id)}
                  className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                    sourceKind === src.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {sourceKind === "notes" ? (
              notes.length === 0 ? (
                <p className="text-xs text-muted">No workspace materials yet. Upload a file, image, or link in the Workspace tab, or paste text.</p>
              ) : (
                <div className="grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {notes.map((n) => {
                    const checked = selectedNoteIds.includes(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() =>
                          setSelectedNoteIds((prev) =>
                            prev.includes(n.id) ? prev.filter((x) => x !== n.id) : [...prev, n.id]
                          )
                        }
                        className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                          checked
                            ? "border-foreground/40 bg-[var(--surface-solid)] font-medium text-foreground"
                            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-foreground bg-foreground text-background"
                              : "border-[var(--panel-border)]"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="truncate">{n.title}</span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : sourceKind === "summary" ? (
              summaries.length === 0 ? (
                <p className="text-xs text-muted">No summaries yet.</p>
              ) : (
                <select
                  value={selectedSummaryId}
                  onChange={(e) => setSelectedSummaryId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-10 sm:text-xs"
                >
                  {summaries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.format})
                    </option>
                  ))}
                </select>
              )
            ) : (
              <Textarea
                rows={3}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Paste concepts or study notes to turn into flashcards..."
              />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Deck Name (optional)
                </label>
                <Input
                  value={deckNameInput}
                  onChange={(e) => setDeckNameInput(e.target.value)}
                  placeholder="Auto-named if blank"
                  className="h-11 text-base sm:h-9 sm:text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Number of cards ({cardCount})
                </label>
                <input
                  type="range"
                  min={4}
                  max={16}
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="mt-2 h-8 w-full accent-foreground"
                />
              </div>
            </div>

            <Button type="button" disabled={generating} onClick={() => void handleGenerate()} className="h-11 w-full sm:h-10 sm:w-auto">
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating Flashcards...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate Deck
                </>
              )}
            </Button>

            {aiError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleGenerate()}
                  disabled={generating}
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {creatorMode === "manual" ? (
          <div className="mt-4 space-y-3 border-t border-[var(--panel-divider)] pt-4">
            <Input
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Deck name (e.g. Organic Reactions)"
            />
            {manualCards.map((c, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 sm:grid-cols-[1fr_1fr_auto]"
              >
                <Input
                  value={c.question}
                  onChange={(e) =>
                    setManualCards((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, question: e.target.value } : item))
                    )
                  }
                  placeholder={`Card ${idx + 1} question`}
                  className="h-9 text-xs"
                />
                <Input
                  value={c.answer}
                  onChange={(e) =>
                    setManualCards((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, answer: e.target.value } : item))
                    )
                  }
                  placeholder={`Card ${idx + 1} answer`}
                  className="h-9 text-xs"
                />
                {manualCards.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setManualCards((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg p-2 text-muted hover:text-red-500"
                    aria-label="Remove card"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ))}
            {manualError ? (
              <p className="text-xs text-red-600 dark:text-red-400">{manualError}</p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setManualCards((prev) => [
                    ...prev,
                    { question: "", answer: "", difficulty: "medium" },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Card
              </Button>
              <Button
                type="button"
                disabled={savingManual}
                onClick={() => void handleCreateManualDeck()}
              >
                {savingManual ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Deck
              </Button>
            </div>
          </div>
        ) : null}
      </GlassCard>

      {/* Decks + 3D Study Area */}
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <GlassCard className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">Decks ({decks.length})</h3>
          {decks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--panel-border)] p-6 text-center">
              <Layers className="mx-auto h-6 w-6 text-muted" />
              <p className="mt-2 text-xs font-medium text-foreground">No flashcard decks yet</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Generate a deck with AI or add your own cards above.
              </p>
            </div>
          ) : (
            <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[480px]">
              {decks.map((deck) => {
                const known = deck.cards.filter((c) => c.status === "known").length;
                const pct = deck.cards.length ? Math.round((known / deck.cards.length) * 100) : 0;
                const deckDue = countDueFlashcardsInDeck(deck);
                return (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => selectDeck(deck.id)}
                    className={`flex w-full min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition ${
                      activeDeck?.id === deck.id
                        ? "border-foreground/30 bg-[var(--surface-solid)] shadow-xs"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] hover:bg-[var(--panel-hover)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="line-clamp-1 text-xs font-semibold text-foreground">
                        {deck.name}
                      </span>
                      {deckDue > 0 ? (
                        <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                          {deckDue} due
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span>{deck.cards.length} cards</span>
                      <span className="font-semibold text-foreground">{pct}% known</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--panel-border)]">
                      <div
                        className="h-full rounded-full bg-foreground transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        <GlassCard className="min-w-0">
          {!activeDeck ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
              <Layers className="h-8 w-8 text-muted" />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Select or create a flashcard deck
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Mark cards as Known or Needs Review to drive SM-2 spaced repetition and real workspace mastery.
              </p>
            </div>
          ) : editingDeck ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Input
                  value={editDeckName}
                  onChange={(e) => setEditDeckName(e.target.value)}
                  className="max-w-sm font-semibold"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingDeck(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingDeckEdit}
                    onClick={() => void handleSaveDeckEdit()}
                  >
                    {savingDeckEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    Save Deck
                  </Button>
                </div>
              </div>
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {editCards.map((c, idx) => (
                  <div
                    key={c.id}
                    className="grid gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <Input
                      value={c.question}
                      onChange={(e) =>
                        setEditCards((prev) =>
                          prev.map((item) =>
                            item.id === c.id ? { ...item, question: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`Question ${idx + 1}`}
                      className="h-9 text-xs"
                    />
                    <Input
                      value={c.answer}
                      onChange={(e) =>
                        setEditCards((prev) =>
                          prev.map((item) =>
                            item.id === c.id ? { ...item, answer: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`Answer ${idx + 1}`}
                      className="h-9 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setEditCards((prev) => prev.filter((item) => item.id !== c.id))}
                      className="rounded-lg p-2 text-muted hover:text-red-500"
                      aria-label="Delete card"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setEditCards((prev) => [
                    ...prev,
                    {
                      id: `card-${Date.now()}-${prev.length}`,
                      question: "",
                      answer: "",
                      difficulty: "medium",
                      status: "new",
                      repetitions: 0,
                      intervalDays: 0,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Card
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-foreground">{activeDeck.name}</h3>
                  <p className="text-xs text-muted">
                    {knownCount} known · {difficultCount} needs review · {deckMastery}% mastered
                    {activeDeck.lastReviewedAt
                      ? ` · Last reviewed ${formatRelativeTime(activeDeck.lastReviewedAt)}`
                      : ""}
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                  <div className="inline-flex w-full rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5 sm:w-auto">
                    <button
                      type="button"
                      data-testid="workspace-flashcards-queue-due"
                      onClick={() => {
                        setQueueMode("due");
                        setCardIndex(0);
                        setFlipped(false);
                        setShuffledOrder(null);
                      }}
                      className={`min-h-9 flex-1 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:flex-none ${
                        queueMode === "due"
                          ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      Due Queue ({dueCount})
                    </button>
                    <button
                      type="button"
                      data-testid="workspace-flashcards-queue-all"
                      onClick={() => {
                        setQueueMode("all");
                        setCardIndex(0);
                        setFlipped(false);
                        setShuffledOrder(null);
                      }}
                      className={`min-h-9 flex-1 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:flex-none ${
                        queueMode === "all"
                          ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      All ({activeDeck.cards.length})
                    </button>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={handleShuffle} className="h-9 flex-1 sm:h-8 sm:flex-none">
                    <Shuffle className="h-3.5 w-3.5" /> Shuffle
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={openEditDeck} className="h-9 flex-1 sm:h-8 sm:flex-none">
                    <Edit3 className="h-3.5 w-3.5" /> Edit Cards
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDelete(activeDeck)}
                    className="h-9 w-9 p-0 text-muted hover:text-red-600 dark:hover:text-red-400 sm:h-8 sm:w-8"
                    title="Delete deck"
                    aria-label="Delete deck"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {currentCard ? (
                <>
                  <SwipeableFlashcardStack
                    ref={wsStackRef}
                    cards={orderedCards.map((c) => ({
                      id: c.id,
                      question: c.question,
                      answer: c.answer,
                      deckName: activeDeck.name,
                    }))}
                    currentIndex={safeIndex}
                    flipped={flipped}
                    onFlip={() => setFlipped((f) => !f)}
                    onSwipeRight={() => void handleRateCard("known")}
                    onSwipeLeft={() => void handleRateCard("difficult")}
                    rightLabel="KNOWN"
                    leftLabel="REVIEW"
                    disabled={reviewing}
                  />

                  <div className="flex flex-col gap-2.5 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={orderedCards.length <= 1}
                        onClick={() => {
                          const goPrevCard = () => {
                            setFlipped(false);
                            setCardIndex((prev) =>
                              prev === 0 ? orderedCards.length - 1 : prev - 1
                            );
                          };
                          if (wsStackRef.current) {
                            wsStackRef.current.swipeOut("left", goPrevCard, {
                              hideStamps: true,
                            });
                          } else {
                            goPrevCard();
                          }
                        }}
                        className="h-10 sm:h-8"
                      >
                        <ChevronLeft className="h-4 w-4" /> Prev
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setFlipped((f) => !f)}
                        className="h-10 sm:h-8"
                      >
                        <RotateCw className="h-3.5 w-3.5" /> Flip
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={orderedCards.length <= 1}
                        onClick={() => {
                          const goNextCard = () => {
                            setFlipped(false);
                            setCardIndex((prev) => (prev + 1) % orderedCards.length);
                          };
                          if (wsStackRef.current) {
                            wsStackRef.current.swipeOut("right", goNextCard, {
                              hideStamps: true,
                            });
                          } else {
                            goNextCard();
                          }
                        }}
                        className="h-10 sm:h-8"
                      >
                        Next <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={reviewing}
                        onClick={() => {
                          if (wsStackRef.current) {
                            wsStackRef.current.swipeOut("left", () =>
                              void handleRateCard("difficult")
                            );
                          } else {
                            void handleRateCard("difficult");
                          }
                        }}
                        className="h-11 border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 sm:h-8"
                      >
                        Needs Review
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={reviewing}
                        onClick={() => {
                          if (wsStackRef.current) {
                            wsStackRef.current.swipeOut("right", () =>
                              void handleRateCard("known")
                            );
                          } else {
                            void handleRateCard("known");
                          }
                        }}
                        className="h-11 sm:h-8"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Known
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2 text-[11px] text-muted">
                    <span className="flex items-center gap-2">
                      <span>
                        Status:{" "}
                        <strong className="capitalize text-foreground">{currentCard.status}</strong>
                      </span>
                      <span className="rounded-md bg-[var(--surface-solid)] px-1.5 py-0.5 font-medium text-foreground">
                        {getFlashcardDueReason(currentCard)}
                      </span>
                    </span>
                    <span>
                      Next review:{" "}
                      <strong className="text-foreground">
                        {currentCard.nextReviewAt
                          ? formatShortDate(currentCard.nextReviewAt)
                          : "Ready now"}
                      </strong>
                    </span>
                  </div>
                </>
              ) : queueMode === "due" && activeDeck.cards.length > 0 ? (
                <div
                  data-testid="workspace-flashcards-due-caught-up"
                  className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--panel-border)] p-6 text-center"
                >
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-3 text-sm font-semibold text-foreground">
                    All cards in this deck are caught up!
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted">
                    Every card has a future SM-2 review date scheduled. Switch to All Cards if you want extra practice.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-4"
                    onClick={() => {
                      setQueueMode("all");
                      setCardIndex(0);
                      setFlipped(false);
                    }}
                  >
                    Review All {activeDeck.cards.length} Cards
                  </Button>
                </div>
              ) : null}

              {studyError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{studyError}</p>
              ) : null}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Delete Deck Confirmation */}
      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">Delete flashcard deck?</h3>
            <p className="mt-1.5 text-sm text-muted">
              &ldquo;{confirmDelete.name}&rdquo; ({confirmDelete.cards.length} cards) will be permanently deleted.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleDeleteDeck()}
                disabled={deleting}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Delete Deck
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
