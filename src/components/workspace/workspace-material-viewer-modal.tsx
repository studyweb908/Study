"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  FileText,
  Highlighter,
  Layers,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { workspacesApi } from "@/lib/api";
import { MaterialMediaPreviewPane } from "@/components/workspace/material-media-preview";
import { classifyMaterialPreview } from "@/lib/media-preview";
import {
  formatHighlightsForAi,
  removeHighlight,
  splitTextWithHighlights,
  upsertHighlight,
} from "@/lib/material-highlights";
import type {
  WorkspaceHighlightColor,
  WorkspaceMaterialHighlight,
  WorkspaceNoteRecord,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

const HIGHLIGHT_STYLES: Record<
  WorkspaceHighlightColor,
  {
    label: string;
    swatch: string;
    mark: string;
    cardBorder: string;
  }
> = {
  amber: {
    label: "Key Point",
    swatch: "bg-amber-400",
    mark: "bg-amber-300/55 text-foreground dark:bg-amber-500/35",
    cardBorder: "border-l-amber-400",
  },
  blue: {
    label: "Definition",
    swatch: "bg-blue-400",
    mark: "bg-blue-300/50 text-foreground dark:bg-blue-500/35",
    cardBorder: "border-l-blue-400",
  },
  emerald: {
    label: "Example",
    swatch: "bg-emerald-400",
    mark: "bg-emerald-300/50 text-foreground dark:bg-emerald-500/35",
    cardBorder: "border-l-emerald-400",
  },
  violet: {
    label: "Question",
    swatch: "bg-violet-400",
    mark: "bg-violet-300/50 text-foreground dark:bg-violet-500/35",
    cardBorder: "border-l-violet-400",
  },
};

const COLOR_KEYS: WorkspaceHighlightColor[] = ["amber", "blue", "emerald", "violet"];

export function WorkspaceMaterialViewerModal({
  open,
  workspaceId,
  note,
  onClose,
  onWorkspaceMutated,
  onFlashcardsGenerated,
}: {
  open: boolean;
  workspaceId: string;
  note: WorkspaceNoteRecord | null;
  onClose: () => void;
  onWorkspaceMutated: () => Promise<void>;
  onFlashcardsGenerated?: (deckId: string) => void;
}) {
  const [highlights, setHighlights] = useState<WorkspaceMaterialHighlight[]>([]);
  const [selectedQuote, setSelectedQuote] = useState("");
  const [selectedColor, setSelectedColor] = useState<WorkspaceHighlightColor>("amber");
  const [inlineNote, setInlineNote] = useState("");
  const [focusedHighlightId, setFocusedHighlightId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [generatingCards, setGeneratingCards] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [mobilePane, setMobilePane] = useState<"reader" | "highlights">("reader");
  const [readerMode, setReaderMode] = useState<"preview" | "text">("preview");

  const readerRef = useRef<HTMLDivElement>(null);

  const activeNoteId = note?.id ?? "";
  const activeNoteHighlights = note?.highlights;
  const previewInfo = useMemo(() => classifyMaterialPreview(note), [note]);
  const hasRichPreview =
    previewInfo.kind === "image" ||
    previewInfo.kind === "video" ||
    previewInfo.kind === "audio" ||
    previewInfo.kind === "pdf" ||
    previewInfo.kind === "youtube" ||
    previewInfo.kind === "link";

  useEffect(() => {
    if (!open || !activeNoteId) return;
    setSelectedQuote("");
    setInlineNote("");
    setFocusedHighlightId(null);
    setEditingNoteId(null);
    setStatusMessage("");
    setError("");
    setMobilePane("reader");
    setReaderMode(hasRichPreview ? "preview" : "text");
  }, [open, activeNoteId, hasRichPreview]);

  useEffect(() => {
    if (!open || !activeNoteId) return;
    setHighlights(Array.isArray(activeNoteHighlights) ? activeNoteHighlights : []);
  }, [open, activeNoteId, activeNoteHighlights]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const segments = useMemo(
    () => splitTextWithHighlights(note?.content || "", highlights),
    [note?.content, highlights]
  );

  if (!open || !note) return null;

  function captureSelection() {
    if (typeof window === "undefined") return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().replace(/\s+/g, " ").trim();
    if (text.length < 2) return;
    if (readerRef.current && sel.anchorNode && readerRef.current.contains(sel.anchorNode)) {
      setSelectedQuote(text.slice(0, 600));
      setError("");
    }
  }

  async function persistHighlights(next: WorkspaceMaterialHighlight[], message: string) {
    if (!note) return;
    const prev = highlights;
    setHighlights(next);
    setSaving(true);
    setError("");
    setStatusMessage("");
    try {
      await workspacesApi.updateNote(workspaceId, note.id, {
        highlights: next,
        recordHistory: false,
      });
      setStatusMessage(message);
      await onWorkspaceMutated();
    } catch (err) {
      setHighlights(prev);
      setError(err instanceof Error ? err.message : "Could not save highlight.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddHighlight(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const quote = selectedQuote.replace(/\s+/g, " ").trim();
    if (quote.length < 2) {
      setError("Select text in the material or enter a passage to highlight.");
      return;
    }
    const created: WorkspaceMaterialHighlight = {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      quote: quote.slice(0, 600),
      color: selectedColor,
      note: inlineNote.trim().slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    const next = upsertHighlight(highlights, created);
    setSelectedQuote("");
    setInlineNote("");
    setFocusedHighlightId(created.id);
    if (typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges();
    }
    await persistHighlights(next, "Highlight & note saved");
  }

  async function handleSaveEditedNote(hl: WorkspaceMaterialHighlight) {
    const next = upsertHighlight(highlights, {
      ...hl,
      note: editingNoteText.trim().slice(0, 1000),
    });
    setEditingNoteId(null);
    await persistHighlights(next, "Note updated");
  }

  async function handleDeleteHighlight(highlightId: string) {
    const next = removeHighlight(highlights, highlightId);
    if (focusedHighlightId === highlightId) setFocusedHighlightId(null);
    await persistHighlights(next, "Highlight removed");
  }

  async function handleGenerateFlashcardsFromHighlights() {
    if (!note || highlights.length === 0 || generatingCards) return;
    setGeneratingCards(true);
    setError("");
    setStatusMessage("");
    try {
      const customText = formatHighlightsForAi(note.title, highlights);
      const { deck } = await workspacesApi.generateFlashcards(workspaceId, {
        customText,
        name: `${note.title} — Highlights`,
        cardCount: Math.max(4, Math.min(10, highlights.length * 2)),
      });
      await onWorkspaceMutated();
      setStatusMessage("Flashcard deck generated from your highlights!");
      if (onFlashcardsGenerated) {
        onFlashcardsGenerated(deck.id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate flashcards from highlights."
      );
    } finally {
      setGeneratingCards(false);
    }
  }

  const tutorPrompt =
    highlights.length > 0
      ? `Help me review these highlights from "${note.title}":\n${highlights
          .slice(0, 5)
          .map((h) => `- "${h.quote}"${h.note ? ` (My note: ${h.note})` : ""}`)
          .join("\n")}`
      : `Summarize and explain the key concepts in "${note.title}".`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-viewer-title"
      data-testid="material-viewer-modal"
    >
      <div className="flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--panel-divider)] px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="material-viewer-title"
                className="truncate text-base font-bold text-foreground sm:text-lg"
              >
                {note.title}
              </h2>
              <p className="text-xs text-muted">
                Select any passage to highlight and attach inline study notes ·{" "}
                {highlights.length} {highlights.length === 1 ? "highlight" : "highlights"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {statusMessage ? (
              <span className="hidden items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 sm:inline-flex">
                <Check className="h-3 w-3" />
                {statusMessage}
              </span>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Close material viewer"
              onClick={onClose}
              className="h-10 w-10 p-0 sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {error ? (
          <div className="mx-4 mt-3 shrink-0 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300 sm:mx-6">
            {error}
          </div>
        ) : null}

        {/* Mobile/Tablet Pane Switcher */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)] px-4 py-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("reader")}
            className={cn(
              "min-h-10 rounded-xl px-3 text-xs font-semibold transition",
              mobilePane === "reader"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            Material
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("highlights")}
            className={cn(
              "min-h-10 rounded-xl px-3 text-xs font-semibold transition",
              mobilePane === "highlights"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            Highlights ({highlights.length})
          </button>
        </div>

        {/* Split Reader + Highlights Panel */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.95fr)]">
          {/* Left: Material Reading Pane */}
          <div
            className={cn(
              "min-h-0 flex-1 flex-col border-b border-[var(--panel-divider)] lg:flex lg:border-b-0 lg:border-r",
              mobilePane === "reader" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)] px-4 py-2 text-xs text-muted sm:px-6">
              {hasRichPreview ? (
                <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setReaderMode("preview")}
                    className={cn(
                      "min-h-8 rounded-lg px-2.5 text-xs font-semibold transition sm:min-h-7",
                      readerMode === "preview"
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setReaderMode("text")}
                    className={cn(
                      "min-h-8 rounded-lg px-2.5 text-xs font-semibold transition sm:min-h-7",
                      readerMode === "text"
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Text &amp; Notes
                  </button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Highlighter className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Drag across text to highlight &amp; annotate
                </span>
              )}
              <span className="font-mono text-[11px]">
                {previewInfo.label} · {note.pageCount}{" "}
                {note.tags.includes("Video") || note.tags.includes("Audio") ? "segment" : "page"}
                {note.pageCount === 1 ? "" : "s"}
              </span>
            </div>

            {hasRichPreview && readerMode === "preview" ? (
              <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-[var(--panel-subtle)]/30">
                <MaterialMediaPreviewPane note={note} />
              </div>
            ) : (
              <div
                ref={readerRef}
                data-testid="material-viewer-reader"
                onMouseUp={captureSelection}
                onKeyUp={captureSelection}
                onTouchEnd={captureSelection}
                className="scrollbar-thin min-h-0 flex-1 select-text overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] px-4 py-5 font-sans text-sm leading-7 text-foreground/95 sm:px-6"
              >
                {note.content.trim() ? (
                  segments.map((seg, idx) =>
                    seg.highlight ? (
                      <mark
                        key={`${seg.highlight.id}-${idx}`}
                        onClick={() => {
                          setFocusedHighlightId(seg.highlight!.id);
                          setMobilePane("highlights");
                        }}
                        title={seg.highlight.note || "Click to inspect highlight note"}
                        className={cn(
                          "cursor-pointer rounded px-1 py-0.5 transition",
                          HIGHLIGHT_STYLES[seg.highlight.color].mark,
                          focusedHighlightId === seg.highlight.id &&
                            "ring-2 ring-[var(--primary)] ring-offset-1"
                        )}
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={`plain-${idx}`}>{seg.text}</span>
                    )
                  )
                ) : (
                  <p className="text-muted">No text extracted for this material yet.</p>
                )}
              </div>
            )}
          </div>

          {/* Right: Inline Highlights & Notes Inspector */}
          <aside
            className={cn(
              "min-h-0 flex-1 flex-col bg-[var(--panel-subtle)]/55 lg:flex",
              mobilePane === "highlights" ? "flex" : "hidden"
            )}
          >
            <form
              onSubmit={(e) => void handleAddHighlight(e)}
              className="shrink-0 space-y-2.5 border-b border-[var(--panel-divider)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--primary)]" />
                  New Highlight &amp; Inline Note
                </span>
                <div className="flex items-center gap-1.5">
                  {COLOR_KEYS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Highlight color ${HIGHLIGHT_STYLES[color].label}`}
                      title={HIGHLIGHT_STYLES[color].label}
                      onClick={() => setSelectedColor(color)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-[var(--panel-hover)] sm:h-7 sm:w-7"
                    >
                      <span
                        className={cn(
                          "h-4 w-4 rounded-full transition",
                          HIGHLIGHT_STYLES[color].swatch,
                          selectedColor === color
                            ? "ring-2 ring-foreground ring-offset-2 ring-offset-[var(--surface-solid)]"
                            : "opacity-75"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <Input
                value={selectedQuote}
                onChange={(e) => setSelectedQuote(e.target.value)}
                placeholder="Select text in Material or paste excerpt..."
                aria-label="Highlighted passage"
                data-testid="highlight-quote-input"
                className="h-10 text-base sm:h-9 sm:text-xs"
              />
              <Textarea
                rows={2}
                value={inlineNote}
                onChange={(e) => setInlineNote(e.target.value)}
                placeholder="Add your inline study note or reminder (optional)..."
                aria-label="Inline study note"
                data-testid="highlight-note-input"
                className="min-h-[60px] text-base sm:text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">
                  {HIGHLIGHT_STYLES[selectedColor].label} tag
                </span>
                <Button
                  type="submit"
                  size="sm"
                  data-testid="save-highlight-button"
                  disabled={saving || selectedQuote.trim().length < 2}
                  className="h-10 sm:h-8"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Highlighter className="h-3.5 w-3.5" />
                  )}
                  Save Highlight
                </Button>
              </div>
            </form>

            {/* Saved Highlights List */}
            <div className="scrollbar-thin min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
              {highlights.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--panel-border)] px-4 py-8 text-center">
                  <Highlighter className="mx-auto h-6 w-6 text-muted" />
                  <p className="mt-2 text-xs font-semibold text-foreground">No highlights yet</p>
                  <p className="mt-1 text-[11px] text-muted">
                    Select any key sentence in the reader or paste an excerpt above to attach study notes.
                  </p>
                </div>
              ) : (
                highlights.map((hl) => {
                  const style = HIGHLIGHT_STYLES[hl.color];
                  const isEditing = editingNoteId === hl.id;
                  return (
                    <div
                      key={hl.id}
                      data-testid={`highlight-card-${hl.id}`}
                      onClick={() => setFocusedHighlightId(hl.id)}
                      className={cn(
                        "rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3 text-xs transition",
                        focusedHighlightId === hl.id && "ring-1 ring-[var(--primary)]/50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--panel-subtle)] px-2 py-0.5 text-[11px] font-semibold text-muted">
                          <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", style.swatch)} />
                          {style.label}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Edit highlight note"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingNoteId(hl.id);
                              setEditingNoteText(hl.note);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-7 sm:w-7"
                          >
                            <Pencil className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete highlight"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteHighlight(hl.id);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300 sm:h-7 sm:w-7"
                          >
                            <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                          </button>
                        </div>
                      </div>

                      <blockquote className="mt-2 break-words [overflow-wrap:anywhere] rounded-lg bg-[var(--panel-subtle)] px-2.5 py-2 italic leading-relaxed text-foreground">
                        &ldquo;{hl.quote}&rdquo;
                      </blockquote>

                      {isEditing ? (
                        <div className="mt-2 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                          <Textarea
                            rows={2}
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="min-h-[54px] text-base sm:text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-9 px-3 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                              onClick={() => setEditingNoteId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              className="h-9 px-3 text-xs sm:h-7 sm:px-2.5 sm:text-[11px]"
                              onClick={() => void handleSaveEditedNote(hl)}
                            >
                              Save Note
                            </Button>
                          </div>
                        </div>
                      ) : hl.note ? (
                        <p className="mt-2 break-words leading-relaxed text-foreground/90">{hl.note}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingNoteId(hl.id);
                            setEditingNoteText("");
                          }}
                          className="mt-2 inline-flex min-h-8 items-center text-xs font-medium text-[var(--primary)] hover:underline sm:min-h-0 sm:text-[11px]"
                        >
                          + Add note
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom AI Study Actions from Highlights */}
            <div className="shrink-0 space-y-2 border-t border-[var(--panel-divider)] bg-[var(--surface-solid)] p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 flex-1 gap-1.5 text-xs sm:h-8"
                  disabled={highlights.length === 0 || generatingCards}
                  onClick={() => void handleGenerateFlashcardsFromHighlights()}
                >
                  {generatingCards ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating Deck…
                    </>
                  ) : (
                    <>
                      <Layers className="h-3.5 w-3.5 text-[var(--primary)]" />
                      Cards from Highlights
                    </>
                  )}
                </Button>
                <Button asChild size="sm" variant="secondary" className="h-10 gap-1.5 text-xs sm:h-8">
                  <Link
                    href={`/assistant?workspace=${encodeURIComponent(workspaceId)}&prompt=${encodeURIComponent(tutorPrompt)}`}
                    prefetch={false}
                  >
                    <Bot className="h-3.5 w-3.5" />
                    Ask Tutor
                  </Link>
                </Button>
              </div>
              <p className="flex items-center gap-1 text-[10px] text-muted">
                <Sparkles className="h-3 w-3 text-[var(--primary)]" />
                Highlights &amp; notes stay synced and searchable in Global Search (⌘K).
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
