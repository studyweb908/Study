"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Check,
  Columns2,
  FilePlus2,
  FileText,
  Flag,
  HelpCircle,
  Highlighter,
  Loader2,
  Mic,
  PenLine,
  Quote,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { ChatMarkdown } from "@/components/chat/chat-markdown";
import { MaterialMediaPreviewPane } from "@/components/workspace/material-media-preview";

const LectureRecorderPanel = dynamic(
  () => import("@/components/workspace/lecture-recorder-panel").then((m) => m.LectureRecorderPanel),
  { ssr: false }
);
import { ApiError, aiApi, workspacesApi } from "@/lib/api";
import { classifyMaterialPreview } from "@/lib/media-preview";
import { removeHighlight, upsertHighlight } from "@/lib/material-highlights";
import {
  buildTimestampSnippet,
  buildWeakHighlightDrillContext,
  collectWeakHighlights,
  parseSlideOrSectionCards,
} from "@/lib/study-desk";
import type {
  WorkspaceMaterialHighlight,
  WorkspaceNoteRecord,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type DesktopSplitPreset = "reader" | "balanced" | "notes";
type MobilePaneMode = "split" | "reader" | "notes";
type ReaderSubMode = "media" | "sections";

export interface WorkspaceStudyDeskProps {
  workspaceId: string;
  workspaceName: string;
  notes: WorkspaceNoteRecord[];
  initialMaterialId?: string;
  onClearInitialMaterial?: () => void;
  onWorkspaceMutated: () => Promise<void> | void;
}

export function WorkspaceStudyDesk({
  workspaceId,
  workspaceName,
  notes,
  initialMaterialId,
  onClearInitialMaterial,
  onWorkspaceMutated,
}: WorkspaceStudyDeskProps) {
  const router = useRouter();

  // Separate uploaded sources vs editable rich study notes cleanly while keeping any note inspectable
  const sourceMaterials = useMemo(() => {
    const uploads = notes.filter((n) => !n.isRichNote);
    return uploads.length > 0 ? uploads : notes;
  }, [notes]);

  const editableNotes = useMemo(() => {
    const rich = notes.filter((n) => n.isRichNote);
    return rich.length > 0 ? rich : notes;
  }, [notes]);

  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    () =>
      (initialMaterialId && notes.some((n) => n.id === initialMaterialId)
        ? initialMaterialId
        : sourceMaterials[0]?.id || notes[0]?.id || "")
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    () => editableNotes[0]?.id || notes[0]?.id || ""
  );

  const [desktopPreset, setDesktopPreset] = useState<DesktopSplitPreset>("balanced");
  const [mobileMode, setMobileMode] = useState<MobilePaneMode>("reader");
  const [readerSubMode, setReaderSubMode] = useState<ReaderSubMode>("media");
  const [recorderOpen, setRecorderOpen] = useState(false);

  const [noteMode, setNoteMode] = useState<"write" | "preview">("write");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [creatingNote, setCreatingNote] = useState(false);
  const [drillingQuiz, setDrillingQuiz] = useState(false);
  const [highlightSavingId, setHighlightSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [quotaBlocked, setQuotaBlocked] = useState(false);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedSnapshotRef = useRef<{ id: string; title: string; content: string }>({
    id: "",
    title: "",
    content: "",
  });

  // Sync deep-linked material selection
  useEffect(() => {
    if (initialMaterialId && notes.some((n) => n.id === initialMaterialId)) {
      const target = notes.find((n) => n.id === initialMaterialId);
      if (target?.isRichNote) {
        setSelectedNoteId(target.id);
      } else {
        setSelectedSourceId(target?.id || "");
      }
      onClearInitialMaterial?.();
    }
  }, [initialMaterialId, notes, onClearInitialMaterial]);

  // Keep selections valid if materials/notes change
  useEffect(() => {
    if (sourceMaterials.length > 0 && !notes.some((n) => n.id === selectedSourceId)) {
      setSelectedSourceId(sourceMaterials[0]!.id);
    }
  }, [sourceMaterials, notes, selectedSourceId]);

  useEffect(() => {
    if (editableNotes.length > 0 && !notes.some((n) => n.id === selectedNoteId)) {
      setSelectedNoteId(editableNotes[0]!.id);
    }
  }, [editableNotes, notes, selectedNoteId]);

  const selectedSource = useMemo(
    () => notes.find((n) => n.id === selectedSourceId) || sourceMaterials[0] || null,
    [notes, selectedSourceId, sourceMaterials]
  );

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || editableNotes[0] || null,
    [notes, selectedNoteId, editableNotes]
  );

  const previewInfo = useMemo(
    () => classifyMaterialPreview(selectedSource),
    [selectedSource]
  );

  const hasVisualMedia = Boolean(
    previewInfo.canRenderVisualPreview ||
      previewInfo.kind === "pdf" ||
      previewInfo.kind === "video" ||
      previewInfo.kind === "audio" ||
      previewInfo.kind === "image" ||
      previewInfo.kind === "youtube"
  );

  const sectionCards = useMemo(
    () =>
      selectedSource
        ? parseSlideOrSectionCards(selectedSource.content, selectedSource.fileType)
        : [],
    [selectedSource]
  );

  // Pick optimal default reader mode whenever source changes
  useEffect(() => {
    if (!selectedSource) return;
    if (hasVisualMedia) {
      setReaderSubMode("media");
    } else {
      setReaderSubMode("sections");
    }
  }, [selectedSource, hasVisualMedia]);

  // Load draft values when selectedNote switches or is updated externally (e.g. rename or AI lecture)
  useEffect(() => {
    if (!selectedNote) {
      setDraftTitle("");
      setDraftContent("");
      lastSavedSnapshotRef.current = { id: "", title: "", content: "" };
      return;
    }
    const prevSnap = lastSavedSnapshotRef.current;
    const isSameNote = prevSnap.id === selectedNote.id;
    const incomingContent = selectedNote.content || "";
    if (!isSameNote) {
      setDraftTitle(selectedNote.title);
      setDraftContent(incomingContent);
      lastSavedSnapshotRef.current = {
        id: selectedNote.id,
        title: selectedNote.title,
        content: incomingContent,
      };
      setSaveState("idle");
      return;
    }
    if (selectedNote.title !== prevSnap.title) {
      setDraftTitle(selectedNote.title);
      lastSavedSnapshotRef.current = {
        ...lastSavedSnapshotRef.current,
        title: selectedNote.title,
      };
    }
    if (incomingContent !== prevSnap.content && saveState !== "saving") {
      setDraftContent(incomingContent);
      lastSavedSnapshotRef.current = {
        ...lastSavedSnapshotRef.current,
        content: incomingContent,
      };
    }
  }, [selectedNote?.id, selectedNote?.title, selectedNote?.content, selectedNote, saveState]);

  const persistDraftNote = useCallback(
    async (id: string, title: string, content: string) => {
      if (!id) return;
      const snap = lastSavedSnapshotRef.current;
      if (snap.id === id && snap.title === title && snap.content === content) return;
      setSaveState("saving");
      try {
        await workspacesApi.updateNote(workspaceId, id, {
          title: title.trim() || "Study Desk Notes",
          content,
          recordHistory: false,
        });
        lastSavedSnapshotRef.current = { id, title, content };
        setSaveState("saved");
        await onWorkspaceMutated();
      } catch (err) {
        setSaveState("idle");
        setError(err instanceof Error ? err.message : "Could not save Study Desk notes.");
      }
    },
    [onWorkspaceMutated, workspaceId]
  );

  // Debounced auto-save for notes
  useEffect(() => {
    if (!selectedNote) return;
    const snap = lastSavedSnapshotRef.current;
    if (
      snap.id === selectedNote.id &&
      snap.title === draftTitle &&
      snap.content === draftContent
    ) {
      return;
    }
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      void persistDraftNote(selectedNote.id, draftTitle, draftContent);
    }, 900);
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [draftContent, draftTitle, persistDraftNote, selectedNote]);

  async function handleCreateStudyNote(initialBody?: string) {
    if (creatingNote) return;
    setCreatingNote(true);
    setError("");
    try {
      const noteTitle = selectedSource
        ? `${selectedSource.title.slice(0, 42)} — Notes`
        : `${workspaceName} Study Notes`;
      const { note } = await workspacesApi.createNote(workspaceId, {
        title: noteTitle,
        content: initialBody ?? `# ${noteTitle}\n\n- Key takeaway: `,
        tags: ["Study Desk"],
      });
      await onWorkspaceMutated();
      setSelectedNoteId(note.id);
      setNoteMode("write");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a new study note.");
    } finally {
      setCreatingNote(false);
    }
  }

  async function appendToActiveNote(snippet: string) {
    if (!selectedNote) {
      await handleCreateStudyNote(snippet.trimStart());
      return;
    }
    const base = draftContent.trimEnd();
    const next = base ? `${base}\n${snippet.trimStart()}` : snippet.trimStart();
    setDraftContent(next);
    setNoteMode("write");
    await persistDraftNote(selectedNote.id, draftTitle, next);
  }

  async function handleInsertTimestamp(seconds: number) {
    await appendToActiveNote(buildTimestampSnippet(seconds));
  }

  async function handleFlagSectionNeedsReview(quoteText: string, label?: string) {
    if (!selectedSource) return;
    const cleanQuote = quoteText.replace(/\s+/g, " ").trim().slice(0, 320);
    if (!cleanQuote) return;
    setError("");
    setHighlightSavingId("creating");
    try {
      const newHighlight: WorkspaceMaterialHighlight = {
        id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quote: cleanQuote,
        color: "amber",
        note: label ? `Flagged from ${label} for exam review` : "Needs exam review",
        needsReview: true,
        createdAt: new Date().toISOString(),
      };
      const updatedList = upsertHighlight(selectedSource.highlights || [], newHighlight);
      await workspacesApi.updateNote(workspaceId, selectedSource.id, {
        highlights: updatedList,
        recordHistory: false,
      });
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save review highlight.");
    } finally {
      setHighlightSavingId(null);
    }
  }

  async function handleToggleWeakHighlight(
    note: WorkspaceNoteRecord,
    hl: WorkspaceMaterialHighlight
  ) {
    setHighlightSavingId(hl.id);
    setError("");
    try {
      const updated = upsertHighlight(note.highlights || [], {
        ...hl,
        needsReview: !hl.needsReview,
      });
      await workspacesApi.updateNote(workspaceId, note.id, {
        highlights: updated,
        recordHistory: false,
      });
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update highlight.");
    } finally {
      setHighlightSavingId(null);
    }
  }

  async function handleDeleteHighlight(note: WorkspaceNoteRecord, highlightId: string) {
    setHighlightSavingId(highlightId);
    setError("");
    try {
      const updated = removeHighlight(note.highlights || [], highlightId);
      await workspacesApi.updateNote(workspaceId, note.id, {
        highlights: updated,
        recordHistory: false,
      });
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove highlight.");
    } finally {
      setHighlightSavingId(null);
    }
  }

  const weakHighlights = useMemo(() => collectWeakHighlights(notes), [notes]);
  const sourceHighlights = selectedSource?.highlights || [];

  async function handleDrillWeakConcepts() {
    if (drillingQuiz) return;
    setDrillingQuiz(true);
    setError("");
    setQuotaBlocked(false);
    try {
      const context =
        weakHighlights.length > 0
          ? buildWeakHighlightDrillContext(workspaceName, weakHighlights)
          : undefined;
      const { quiz } = await aiApi.generateQuiz({
        workspaceId,
        noteId: selectedSource?.id,
        chatContext: context,
        chatThreadTitle:
          weakHighlights.length > 0
            ? `${workspaceName} Weak Concepts Review`
            : `${selectedSource?.title || workspaceName} Practice Check`,
        difficulty: "Medium",
        questionCount: 5,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Could not build weak-concept quiz.");
    } finally {
      setDrillingQuiz(false);
    }
  }

  const gridColsClass =
    desktopPreset === "reader"
      ? "lg:grid-cols-[1.45fr_0.55fr]"
      : desktopPreset === "notes"
        ? "lg:grid-cols-[0.65fr_1.35fr]"
        : "lg:grid-cols-2";

  return (
    <div data-testid="workspace-study-desk" className="space-y-3.5">
      {/* Top Study Desk Toolbar */}
      <div className="glass-card rounded-2xl p-3.5 sm:rounded-3xl sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                <Columns2 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">Study Desk</h2>
                <p className="text-[11px] text-muted">
                  Read sources side-by-side with live Markdown notes &amp; exam highlights
                </p>
              </div>
            </div>

            {weakHighlights.length > 0 ? (
              <span
                data-testid="study-desk-weak-count"
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
              >
                <Flag className="h-3 w-3" />
                {weakHighlights.length} Needs Review
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Desktop split ratio preset pills */}
            <div
              role="group"
              aria-label="Desktop split layout"
              className="hidden items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 lg:inline-flex"
            >
              {(
                [
                  { id: "reader", label: "Reader Focus" },
                  { id: "balanced", label: "50 / 50" },
                  { id: "notes", label: "Notes Focus" },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`desk-preset-${preset.id}`}
                  onClick={() => setDesktopPreset(preset.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition",
                    desktopPreset === preset.id
                      ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Mobile switcher SlidingTabs (< 1024px) */}
            <div className="w-full lg:hidden">
              <SlidingTabs<MobilePaneMode>
                layoutId="study-desk-mobile-mode"
                value={mobileMode}
                onChange={setMobileMode}
                size="sm"
                ariaLabel="Mobile Study Desk view"
                className="w-full [&>button]:flex-1"
                items={[
                  { value: "reader", label: "Source", testId: "desk-mobile-reader" },
                  { value: "notes", label: "Notes", testId: "desk-mobile-notes" },
                  { value: "split", label: "Split", testId: "desk-mobile-split" },
                ]}
              />
            </div>

            <Button
              type="button"
              size="sm"
              variant={recorderOpen ? "default" : "outline"}
              data-testid="study-desk-record-toggle"
              onClick={() => setRecorderOpen((prev) => !prev)}
              className="h-11 gap-1.5 text-xs sm:h-9"
            >
              <Mic className="h-3.5 w-3.5" />
              {recorderOpen ? "Hide Recorder" : "Record Lecture"}
            </Button>

            <Button
              type="button"
              size="sm"
              data-testid="study-desk-drill-weak"
              disabled={drillingQuiz || notes.length === 0}
              onClick={() => void handleDrillWeakConcepts()}
              className="h-11 gap-1.5 text-xs sm:h-9"
            >
              {drillingQuiz ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Building Quiz…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {weakHighlights.length > 0
                    ? `Drill Weak Concepts (${weakHighlights.length})`
                    : "Quick Practice Quiz"}
                </>
              )}
            </Button>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </span>
            {quotaBlocked ? (
              <Link
                href="/settings#plan-usage"
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Upgrade or Test Pro
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Optional Expandable Audio Lecture Recorder Bar */}
      {recorderOpen ? (
        <LectureRecorderPanel
          workspaceId={workspaceId}
          compact
          onInsertTimestamp={(secs) => void handleInsertTimestamp(secs)}
          onSaved={async (result) => {
            await onWorkspaceMutated();
            if (result.audioNote) setSelectedSourceId(result.audioNote.id);
            if (result.lectureNote) setSelectedNoteId(result.lectureNote.id);
          }}
        />
      ) : null}

      {/* Main Split Workspace Grid */}
      {notes.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--panel-border)] px-5 py-14 text-center sm:rounded-3xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
            <BookOpen className="h-6 w-6" />
          </span>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            Your Study Desk is ready
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
            Upload a PDF, PowerPoint deck, or Word document in Overview, or start a live Audio Lecture Recording right here to view slides alongside structured notes.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setRecorderOpen(true)}
              className="gap-1.5"
            >
              <Mic className="h-3.5 w-3.5" />
              Record Lecture
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCreateStudyNote()}
              className="gap-1.5"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Study Note
            </Button>
          </div>
        </div>
      ) : (
        <div className={cn("grid grid-cols-1 gap-3.5", gridColsClass)}>
          {/* LEFT / TOP: SOURCE READER PANE */}
          <section
            data-testid="study-desk-reader-pane"
            className={cn(
              "glass-card flex min-w-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl",
              mobileMode === "notes" ? "hidden lg:flex" : "flex"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <select
                  aria-label="Select study source material"
                  data-testid="study-desk-source-select"
                  value={selectedSource?.id || ""}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base font-medium text-foreground outline-none focus:border-[var(--primary)] sm:h-9 sm:px-2.5 sm:text-xs"
                >
                  {sourceMaterials.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} ({item.fileType})
                    </option>
                  ))}
                  {sourceMaterials.length < notes.length
                    ? notes
                        .filter((n) => n.isRichNote)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            Note: {item.title}
                          </option>
                        ))
                    : null}
                </select>
              </div>

              {hasVisualMedia && sectionCards.length > 0 ? (
                <div className="inline-flex rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setReaderSubMode("media")}
                    className={cn(
                      "min-h-11 rounded-lg px-3 py-1 text-xs font-medium transition sm:min-h-0 sm:px-2.5 sm:text-[11px]",
                      readerSubMode === "media"
                        ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Visual
                  </button>
                  <button
                    type="button"
                    data-testid="study-desk-sections-tab"
                    onClick={() => setReaderSubMode("sections")}
                    className={cn(
                      "min-h-11 rounded-lg px-3 py-1 text-xs font-medium transition sm:min-h-0 sm:px-2.5 sm:text-[11px]",
                      readerSubMode === "sections"
                        ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Slides / Sections
                  </button>
                </div>
              ) : null}
            </div>

            <div className="min-h-[340px] max-h-[68dvh] flex-1 overflow-y-auto">
              {selectedSource ? (
                readerSubMode === "media" && hasVisualMedia ? (
                  <MaterialMediaPreviewPane note={selectedSource} className="min-h-[360px]" />
                ) : sectionCards.length > 0 ? (
                  <div className="space-y-3 p-3.5 sm:p-4">
                    {sectionCards.map((card) => (
                      <article
                        key={card.index}
                        data-testid={`study-desk-card-${card.index}`}
                        className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5 transition hover:border-[var(--section-border)]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="text-xs font-bold text-foreground sm:text-sm">
                            {card.heading}
                          </h3>
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              data-testid={`insert-quote-${card.index}`}
                              onClick={() =>
                                void appendToActiveNote(
                                  `\n> **${card.heading}:** ${card.body.replace(/\s+/g, " ").trim().slice(0, 240)}\n`
                                )
                              }
                              className="h-11 gap-1 px-3 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                            >
                              <Quote className="h-3 w-3" />
                              Insert quote
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              data-testid={`flag-weak-${card.index}`}
                              disabled={highlightSavingId === "creating"}
                              onClick={() =>
                                void handleFlagSectionNeedsReview(
                                  `${card.heading}: ${card.body}`,
                                  card.heading
                                )
                              }
                              className="h-11 gap-1 px-3 text-xs text-amber-700 hover:bg-amber-500/12 dark:text-amber-300 sm:h-7 sm:px-2 sm:text-[11px]"
                            >
                              <Flag className="h-3 w-3" />
                              Needs Review
                            </Button>
                          </div>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted sm:text-sm">
                          {card.body}
                        </p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-muted">
                    No extracted text sections available for this file yet.
                  </div>
                )
              ) : null}
            </div>
          </section>

          {/* RIGHT / BOTTOM: NOTES & WEAK HIGHLIGHTS PANE */}
          <section
            data-testid="study-desk-notes-pane"
            className={cn(
              "glass-card flex min-w-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl",
              mobileMode === "reader" ? "hidden lg:flex" : "flex"
            )}
          >
            {/* Note selector & Write/Preview controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <PenLine className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <select
                  aria-label="Select study note"
                  data-testid="study-desk-note-select"
                  value={selectedNote?.id || ""}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base font-medium text-foreground outline-none focus:border-[var(--primary)] sm:h-9 sm:px-2.5 sm:text-xs"
                >
                  {editableNotes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="study-desk-new-note"
                  disabled={creatingNote}
                  onClick={() => void handleCreateStudyNote()}
                  className="h-11 shrink-0 gap-1 px-3 text-xs sm:h-9 sm:px-2.5"
                >
                  {creatingNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FilePlus2 className="h-3.5 w-3.5" />
                  )}
                  New
                </Button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5">
                  {(["write", "preview"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNoteMode(m)}
                      className={cn(
                        "min-h-11 rounded-lg px-3 py-1 text-xs font-medium capitalize transition sm:min-h-0 sm:px-2.5 sm:text-[11px]",
                        noteMode === m
                          ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {selectedNote ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    data-testid="study-desk-save-note"
                    disabled={saveState === "saving"}
                    onClick={() =>
                      void persistDraftNote(selectedNote.id, draftTitle, draftContent)
                    }
                    className="h-11 gap-1 px-3 text-xs sm:h-8 sm:px-2.5"
                  >
                    {saveState === "saving" ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Saving…
                      </>
                    ) : saveState === "saved" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save className="h-3 w-3" />
                        Save
                      </>
                    )}
                  </Button>
                ) : null}
              </div>
            </div>

            {selectedNote ? (
              <div className="flex min-h-[340px] max-h-[68dvh] flex-1 flex-col justify-between overflow-y-auto p-3.5 sm:p-4">
                <div className="space-y-3">
                  <Input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Note title…"
                    aria-label="Study note title"
                    className="h-10 font-semibold"
                  />

                  {noteMode === "write" ? (
                    <Textarea
                      data-testid="study-desk-note-editor"
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      placeholder="Write structured study notes, exam traps, or lecture takeaways in Markdown…"
                      className="min-h-[220px] resize-y font-mono text-xs leading-relaxed sm:text-sm"
                    />
                  ) : (
                    <div className="min-h-[220px] rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 p-4 text-sm">
                      {draftContent.trim() ? (
                        <ChatMarkdown content={draftContent} />
                      ) : (
                        <p className="text-xs text-muted">
                          Nothing written yet — switch back to Write or insert quotes from your slides.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Source Highlights & Needs Review Strip */}
                <div className="mt-4 space-y-2 border-t border-[var(--panel-divider)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Highlighter className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      Source Highlights &amp; Review Flags ({sourceHighlights.length})
                    </span>
                    {weakHighlights.length > 0 ? (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        {weakHighlights.length} across workspace
                      </span>
                    ) : null}
                  </div>

                  {sourceHighlights.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[var(--panel-border)] px-3 py-2.5 text-[11px] text-muted">
                      Switch the left reader to Slides / Sections (or select a document) to flag tricky passages as <strong>Needs Review</strong> for your weak-concept drill.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {sourceHighlights.map((hl) => (
                        <div
                          key={hl.id}
                          className={cn(
                            "flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs",
                            hl.needsReview
                              ? "border-amber-500/35 bg-amber-500/[0.08]"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-medium text-foreground">
                              &ldquo;{hl.quote}&rdquo;
                            </p>
                            {hl.note ? (
                              <p className="mt-0.5 text-[11px] text-muted">{hl.note}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={highlightSavingId === hl.id}
                              onClick={() =>
                                selectedSource && void handleToggleWeakHighlight(selectedSource, hl)
                              }
                              title={
                                hl.needsReview ? "Clear Needs Review flag" : "Flag Needs Review"
                              }
                              className={cn(
                                "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition",
                                hl.needsReview
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                  : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                              )}
                            >
                              <Flag className="h-3 w-3" />
                              {hl.needsReview ? "Weak" : "Flag"}
                            </button>
                            <button
                              type="button"
                              aria-label="Delete highlight"
                              disabled={highlightSavingId === hl.id}
                              onClick={() =>
                                selectedSource && void handleDeleteHighlight(selectedSource, hl.id)
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <HelpCircle className="h-6 w-6 text-muted" />
                <p className="mt-2 text-xs text-muted">
                  Create a note to start writing alongside your material.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => void handleCreateStudyNote()}
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Create Study Note
                </Button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
