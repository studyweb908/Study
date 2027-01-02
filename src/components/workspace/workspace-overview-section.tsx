"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  Columns2,
  Eye,
  FileText,
  FileUp,
  GitBranch,
  HelpCircle,
  Highlighter,
  Layers,
  Link as LinkIcon,
  Loader2,
  NotebookPen,
  Pencil,
  ScanSearch,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Textarea } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import { MaterialPreviewThumbnail } from "@/components/workspace/material-media-preview";
import { QuizOptionsControls } from "@/components/quizzes/quiz-options-controls";

const LectureRecorderPanel = dynamic(
  () => import("@/components/workspace/lecture-recorder-panel").then((m) => m.LectureRecorderPanel),
  { ssr: false }
);
const WorkspaceMaterialViewerModal = dynamic(
  () =>
    import("@/components/workspace/workspace-material-viewer-modal").then(
      (m) => m.WorkspaceMaterialViewerModal
    ),
  { ssr: false }
);
import {
  formatRelativeTime,
  getWorkspaceColor,
} from "@/components/workspace/workspace-theme";
import { useWorkspaceUploads } from "@/components/providers/workspace-upload-provider";
import { ApiError, workspacesApi, type WorkspaceStudyPackResult } from "@/lib/api";
import { classifyMaterialPreview } from "@/lib/media-preview";
import type {
  QuizQuestionType,
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

type MaterialInputTab = "file" | "url" | "paste" | "record";

export function WorkspaceOverviewSection({
  data,
  initialMaterialId,
  onClearInitialMaterial,
  onNavigate,
  onWorkspaceMutated,
}: {
  data: WorkspaceDetailPayload;
  initialMaterialId?: string;
  onClearInitialMaterial?: () => void;
  onNavigate: (section: WorkspaceResourceSection, resourceId?: string) => void;
  onWorkspaceMutated: () => Promise<void>;
}) {
  const { workspace, notes, summaries, quizzes, flashcardDecks, plannerTasks, mindMaps, progress } = data;
  const color = getWorkspaceColor(workspace.color);
  const analysis = workspace.analysis ?? null;
  const latestSummary = summaries[0] ?? null;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    jobs: backgroundUploadJobs,
    enqueueFileUpload,
    enqueueUrlImport,
  } = useWorkspaceUploads();
  const [inputTab, setInputTab] = useState<MaterialInputTab>("file");
  const [urlInput, setUrlInput] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [savingPaste, setSavingPaste] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const activeFileUploads = backgroundUploadJobs.filter(
    (job) =>
      job.workspaceId === workspace.id &&
      job.kind === "file" &&
      (job.status === "uploading" || job.status === "analyzing")
  );
  const activeUrlUploads = backgroundUploadJobs.filter(
    (job) =>
      job.workspaceId === workspace.id &&
      job.kind === "url" &&
      (job.status === "uploading" || job.status === "analyzing")
  );
  const uploading = activeFileUploads.length > 0;
  const urlLoading = activeUrlUploads.length > 0;

  const [generatingType, setGeneratingType] = useState<string | null>(null);
  const [showQuizCustomizer, setShowQuizCustomizer] = useState(false);
  const [overviewQuizDifficulty, setOverviewQuizDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [overviewQuizCount, setOverviewQuizCount] = useState(8);
  const [overviewQuizTypes, setOverviewQuizTypes] = useState<QuizQuestionType[]>([
    "mcq",
    "true_false",
    "fill_blank",
    "match",
  ]);
  const [generatingPackNoteId, setGeneratingPackNoteId] = useState<string | null>(null);
  const [studyPackResult, setStudyPackResult] = useState<WorkspaceStudyPackResult | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState("");
  const [renamingNote, setRenamingNote] = useState(false);
  const [viewingNoteId, setViewingNoteId] = useState<string | null>(null);
  const [deleteNoteTarget, setDeleteNoteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deletingNote, setDeletingNote] = useState(false);

  const notesLookupKey = notes.map((n) => n.id).join(",");
  useEffect(() => {
    if (!initialMaterialId) return;
    const ids = notesLookupKey ? notesLookupKey.split(",") : [];
    if (ids.includes(initialMaterialId)) {
      queueMicrotask(() => setViewingNoteId(initialMaterialId));
    }
  }, [initialMaterialId, notesLookupKey]);

  const viewingNote = notes.find((n) => n.id === viewingNoteId) || null;

  const upcomingTasks = plannerTasks
    .filter((t) => t.status !== "Completed")
    .sort((a, b) => (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99"))
    .slice(0, 4);

  const totalFlashcards = flashcardDecks.reduce((sum, d) => sum + d.cards.length, 0);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File exceeds the 15 MB limit. Please select a smaller file.");
      return;
    }

    setError("");
    setQuotaBlocked(false);
    setNotice(
      `Uploading "${file.name}" in the background — feel free to browse other tabs.`
    );
    const result = await enqueueFileUpload({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      file,
    });
    if (result.status === "completed") {
      setNotice(
        result.summaryCreated
          ? `Analyzed "${result.noteTitle || file.name}" and generated an AI summary in this workspace. AI Tutor, Flashcards, Quizzes, and Mind Maps are ready.`
          : `Analyzed and saved as "${result.noteTitle || file.name}". Ready for AI Tutor, summaries, quizzes, flashcards, and mind maps.`
      );
      await onWorkspaceMutated();
    } else if (
      result.status === "error" &&
      result.errorMessage &&
      result.errorMessage !== "Cancelled"
    ) {
      if (/limit reached|quota/i.test(result.errorMessage)) {
        setQuotaBlocked(true);
      }
      setError(result.errorMessage);
    }
  }

  async function handleUrlSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setError("Please enter a valid http:// or https:// URL link.");
      return;
    }

    setError("");
    setQuotaBlocked(false);
    setUrlInput("");
    setNotice(
      "Analyzing link in the background — you can switch tabs anytime."
    );
    const result = await enqueueUrlImport({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      url: trimmed,
    });
    if (result.status === "completed") {
      setNotice(
        result.summaryCreated
          ? `Analyzed link "${result.noteTitle || trimmed}" and generated an AI summary in this workspace.`
          : `Analyzed and saved "${result.noteTitle || trimmed}" to your workspace.`
      );
      await onWorkspaceMutated();
    } else if (
      result.status === "error" &&
      result.errorMessage &&
      result.errorMessage !== "Cancelled"
    ) {
      if (/limit reached|quota/i.test(result.errorMessage)) {
        setQuotaBlocked(true);
      }
      setError(result.errorMessage);
    }
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const content = pasteContent.trim();
    if (content.length < 20) {
      setError("Paste at least a short paragraph of study notes (20+ characters).");
      return;
    }
    setSavingPaste(true);
    setError("");
    setQuotaBlocked(false);
    try {
      await workspacesApi.createNote(workspace.id, {
        title: pasteTitle.trim() || `${workspace.name} — Study Notes`,
        content,
      });
      setNotice("Saved study notes to workspace.");
      setPasteTitle("");
      setPasteContent("");
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save study notes.");
    } finally {
      setSavingPaste(false);
    }
  }

  async function handleAnalyzeWorkspace() {
    if (notes.length === 0) {
      setError("Add a file, link, or pasted notes first so StudyWeb can analyze your material.");
      return;
    }
    setAnalyzing(true);
    setError("");
    setQuotaBlocked(false);
    try {
      await workspacesApi.analyze(workspace.id);
      setNotice("Material analysis complete! Core topics are ready for summaries, quizzes, flashcards, and mind maps.");
      await onWorkspaceMutated();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Material analysis failed. Please retry.");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleDeleteNote(noteId: string, title: string) {
    setDeleteNoteTarget({ id: noteId, title });
  }

  async function confirmDeleteNote() {
    if (!deleteNoteTarget) return;
    const target = deleteNoteTarget;
    setDeletingNote(true);
    setError("");
    try {
      await workspacesApi.deleteNote(workspace.id, target.id);
      setDeleteNoteTarget(null);
      setNotice(`Deleted "${target.title}".`);
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete note.");
    } finally {
      setDeletingNote(false);
    }
  }

  function startRenameNote(noteId: string, currentTitle: string) {
    setError("");
    setEditingNoteId(noteId);
    setEditingNoteTitle(currentTitle);
  }

  function cancelRenameNote() {
    if (renamingNote) return;
    setEditingNoteId(null);
    setEditingNoteTitle("");
  }

  async function saveRenameNote(noteId: string) {
    const trimmed = editingNoteTitle.trim();
    if (!trimmed) {
      setError("Material title cannot be empty.");
      return;
    }
    const existing = notes.find((n) => n.id === noteId);
    if (existing && trimmed === existing.title) {
      setEditingNoteId(null);
      setEditingNoteTitle("");
      return;
    }
    setRenamingNote(true);
    setError("");
    try {
      await workspacesApi.updateNote(workspace.id, noteId, {
        title: trimmed,
        recordHistory: true,
      });
      setEditingNoteId(null);
      setEditingNoteTitle("");
      setNotice(`Renamed material to "${trimmed}".`);
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename material.");
    } finally {
      setRenamingNote(false);
    }
  }

  async function handleInstantGenerate(type: "summary" | "quiz" | "flashcards" | "mind-map") {
    if (notes.length === 0) {
      setError("Please add a file, link, or study notes first before generating study materials.");
      return;
    }
    setGeneratingType(type);
    setError("");
    setQuotaBlocked(false);
    try {
      if (type === "summary") {
        await workspacesApi.generateSummary(workspace.id, {
          format: "Quick Summary",
          title: `${workspace.name} — Summary`,
        });
        setNotice("Generated AI summary from your analyzed workspace materials!");
        onNavigate("summaries");
      } else if (type === "quiz") {
        await workspacesApi.generateQuiz(workspace.id, {
          difficulty: overviewQuizDifficulty,
          questionCount: overviewQuizCount,
          questionTypes: overviewQuizTypes,
          title: `${workspace.name} — ${overviewQuizDifficulty} Practice Quiz`,
        });
        setNotice(`Generated ${overviewQuizCount}-question ${overviewQuizDifficulty} practice quiz!`);
        setShowQuizCustomizer(false);
        onNavigate("quizzes");
      } else if (type === "flashcards") {
        await workspacesApi.generateFlashcards(workspace.id, {
          name: `${workspace.name} — Flashcards`,
          cardCount: 8,
        });
        setNotice("Generated spaced-repetition flashcard deck!");
        onNavigate("flashcards");
      } else if (type === "mind-map") {
        await workspacesApi.generateMindMap(workspace.id, {
          title: `${workspace.name} — Mind Map`,
        });
        setNotice("Generated interactive conceptual mind map!");
        onNavigate("mind-maps");
      }
      await onWorkspaceMutated();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
        requestAnimationFrame(() =>
          alertRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
        );
      }
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGeneratingType(null);
    }
  }

  async function handleGenerateStudyPack(noteId: string, noteTitle: string) {
    if (generatingPackNoteId || generatingType) return;
    setGeneratingPackNoteId(noteId);
    setError("");
    setQuotaBlocked(false);
    setNotice("");
    try {
      const result = await workspacesApi.generateStudyPack(workspace.id, {
        noteId,
        format: "Quick Summary",
        difficulty: "Medium",
        questionCount: 5,
        cardCount: 6,
      });
      setStudyPackResult(result);
      const createdParts = [
        result.summary ? "Summary" : null,
        result.quiz ? "Quiz" : null,
        result.deck ? "Flashcards" : null,
      ].filter(Boolean);
      setNotice(
        result.partialErrors?.length
          ? `Generated ${createdParts.join(" + ")} for "${noteTitle}". Note: ${result.partialErrors[0]}`
          : `Study Pack ready for "${noteTitle}": Summary, Practice Quiz, and Flashcards saved.`
      );
      await onWorkspaceMutated();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
        requestAnimationFrame(() =>
          alertRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
        );
      }
      setError(
        err instanceof Error
          ? err.message
          : `Could not generate Study Pack for "${noteTitle}". Please retry.`
      );
    } finally {
      setGeneratingPackNoteId(null);
    }
  }

  // Research-backed psychology module accents (zero danger red)
  const quickTools: {
    section: WorkspaceResourceSection;
    title: string;
    subtitle: string;
    count: number;
    icon: typeof HelpCircle;
    iconBg: string;
  }[] = [
    {
      section: "quizzes",
      title: "Quizzes",
      subtitle: "Focused recall checks",
      count: quizzes.length,
      icon: HelpCircle,
      iconBg: "bg-blue-500/12 text-blue-600 dark:text-blue-300",
    },
    {
      section: "flashcards",
      title: "Flashcards",
      subtitle: "Active recall cards",
      count: totalFlashcards,
      icon: Layers,
      iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      section: "mind-maps",
      title: "Mind Maps",
      subtitle: "Visual concept trees",
      count: mindMaps.length,
      icon: GitBranch,
      iconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
    },
    {
      section: "planner",
      title: "Planner",
      subtitle: "Upcoming study tasks",
      count: upcomingTasks.length,
      icon: CalendarClock,
      iconBg: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    },
  ];

  const isAnalysisStale = Boolean(analysis && analysis.materialCount !== notes.length);

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      {/* Workspace Header & Mastery Meter */}
      <section className="glass-stage flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:rounded-3xl sm:p-6">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs sm:h-14 sm:w-14",
              color.bandClass
            )}
          >
            <WorkspaceIconGlyph icon={workspace.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-2xl">
              {workspace.name}
            </h1>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted">
              {workspace.subject || "General study"}
              {workspace.description ? ` · ${workspace.description}` : ""}
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <Button asChild size="sm" className="min-h-10 shrink-0">
            <Link
              href={`/assistant?workspace=${workspace.id}`}
              prefetch={false}
              data-testid="workspace-ask-tutor"
            >
              <Bot className="h-4 w-4" />
              Ask AI Tutor
            </Link>
          </Button>
          <div className="w-full sm:w-[200px]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Mastery Progress</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {progress.overallProgress}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, progress.overallProgress))}%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {notice ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {notice}
        </div>
      ) : null}

      {error ? (
        <div
          ref={alertRef}
          role="alert"
          data-testid={quotaBlocked ? "workspace-overview-quota-alert" : undefined}
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          <span className="inline-flex min-w-0 flex-1 items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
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

      {/* Add Study Materials — Positioned at top of workspace for immediate upload/link/notes */}
      <section
        data-testid="workspace-add-materials-section"
        className="glass-card space-y-4 rounded-2xl p-4 sm:rounded-3xl sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">Add study materials</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Upload an image, video, PDF, or document, paste any YouTube, image, PDF, or webpage link, or paste study text directly. StudyWeb analyzes the content, assigns a descriptive title, and builds your summary.
            </p>
          </div>

          <SlidingTabs<MaterialInputTab>
            layoutId="workspace-material-input-tab"
            value={inputTab}
            onChange={setInputTab}
            size="sm"
            ariaLabel="Material input mode"
            className="w-fit max-w-full shrink-0"
            items={[
              { value: "file", label: "Upload File" },
              { value: "url", label: "Paste URL" },
              { value: "paste", label: "Paste Notes" },
              { value: "record", label: "Record" },
            ]}
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {inputTab === "file" ? (
            <motion.div
              key="file"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center justify-between rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/45 p-5 text-center sm:flex-row sm:text-left"
            >
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-solid)] text-[var(--primary)] shadow-xs">
                  <FileUp className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Upload study file</h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Images (PNG/JPG/WEBP), Videos (MP4/WebM/MOV), Audio (MP3/WAV/M4A), PDF, DOCX, PPTX, TXT, or MD (max 15 MB)
                  </p>
                </div>
              </div>
              <div className="mt-4 w-full sm:mt-0 sm:w-auto">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*,video/*,audio/*,.mp4,.webm,.mov,.m4v,.mkv,.avi,.mp3,.wav,.m4a,.ogg,.aac,.flac"
                  onChange={handleFileSelected}
                />
                <Button
                  type="button"
                  data-testid="workspace-upload-file-button"
                  className="min-h-11 w-full sm:w-auto"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading ({activeFileUploads.length}) · Add More
                    </>
                  ) : (
                    <>
                      <FileUp className="h-4 w-4" />
                      Select &amp; Upload File
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          ) : inputTab === "url" ? (
            <motion.form
              key="url"
              onSubmit={handleUrlSubmit}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3 rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/45 p-4 sm:p-5"
            >
              <div className="flex items-center gap-2.5">
                <LinkIcon className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-sm font-semibold text-foreground">Import &amp; Analyze Any Link</h3>
              </div>
              <p className="text-xs text-muted">
                Paste a YouTube video link, article URL, PDF link, or image/video URL — StudyWeb extracts a NotebookLM-style Source Guide plus the full timestamped transcript or clean article content.
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or diagram/PDF/article URL"
                  disabled={urlLoading}
                  className="min-h-11 flex-1"
                />
                <Button
                  type="submit"
                  className="min-h-11 shrink-0"
                  disabled={urlLoading || !urlInput.trim()}
                >
                  {urlLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <LinkIcon className="h-4 w-4" />
                      Analyze &amp; Save Link
                    </>
                  )}
                </Button>
              </div>
            </motion.form>
          ) : inputTab === "record" ? (
            <motion.div
              key="record"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <LectureRecorderPanel
                workspaceId={workspace.id}
                onSaved={async () => {
                  await onWorkspaceMutated();
                }}
              />
            </motion.div>
          ) : (
            <motion.form
              key="paste"
              onSubmit={handlePasteSubmit}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3 rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/45 p-4 sm:p-5"
            >
              <div className="flex items-center gap-2.5">
                <NotebookPen className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-sm font-semibold text-foreground">Paste Study Notes</h3>
              </div>
              <Input
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Note title (optional — AI names it if blank)"
                disabled={savingPaste}
                className="min-h-11 sm:min-h-10"
              />
              <Textarea
                rows={4}
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                placeholder="Paste lecture notes, textbook excerpts, or key definitions here..."
                disabled={savingPaste}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                  disabled={savingPaste || pasteContent.trim().length < 20}
                >
                  {savingPaste ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <NotebookPen className="h-4 w-4" />
                      Save Study Notes
                    </>
                  )}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </section>

      {/* Quick Access Module Cards — 2x2 Grid on Mobile, 4 Columns on Desktop */}
      <section aria-label="Workspace quick tools" className="grid grid-cols-1 gap-2.5 min-[340px]:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        {quickTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.section}
              type="button"
              onClick={() => onNavigate(tool.section)}
              className="glass-card group flex min-h-[96px] min-w-0 flex-col items-start justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--primary)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:p-5"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    tool.iconBg
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                  {tool.count}
                </span>
              </div>
              <div className="mt-3 min-w-0 w-full">
                <h3 className="truncate text-sm font-semibold text-foreground">
                  {tool.title}
                </h3>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                  {tool.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Step 1: Material Analysis Card */}
      <section
        data-testid="workspace-analysis-card"
        className="glass-card space-y-4 rounded-2xl p-4 sm:rounded-3xl sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
              <ScanSearch className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Step 1 · Material Analysis
                </h2>
                {analysis ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {isAnalysisStale ? "New material added" : "Analyzed"}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                Analyze your uploaded notes, images, videos, PDFs, slides, and YouTube links so summaries, quizzes, flashcards, and mind maps stay tightly aligned.
              </p>
            </div>
          </div>

          <Button
            type="button"
            data-testid="workspace-analyze-button"
            disabled={analyzing || notes.length === 0}
            onClick={() => void handleAnalyzeWorkspace()}
            className="min-h-10 shrink-0"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing materials…
              </>
            ) : (
              <>
                <ScanSearch className="h-4 w-4" />
                {analysis ? "Re-analyze Materials" : "Analyze Materials"}
              </>
            )}
          </Button>
        </div>

        {analysis ? (
          <div className="space-y-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
            <p className="text-sm leading-relaxed text-foreground">{analysis.overview}</p>
            {analysis.keyTopics.length > 0 ? (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Extracted Core Topics
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.keyTopics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {analysis.recommendedFocus.length > 0 ? (
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Recommended Study Focus
                </p>
                <ul className="space-y-1 text-xs text-muted">
                  {analysis.recommendedFocus.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[11px] text-muted">
              Last analyzed {formatRelativeTime(analysis.analyzedAt)} · {analysis.materialCount} material
              {analysis.materialCount === 1 ? "" : "s"}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/60 px-4 py-4 text-xs text-muted">
            {notes.length === 0
              ? "Add at least one file, image, video, YouTube link, or pasted study material above to unlock Material Analysis and automatic summaries."
              : `You have ${notes.length} study material${notes.length === 1 ? "" : "s"} ready. Click "Analyze Materials" to map key concepts before generating quizzes, flashcards, or mind maps.`}
          </div>
        )}

        {latestSummary ? (
          <div
            data-testid="workspace-latest-summary"
            className="space-y-2.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Latest AI Summary
                </h3>
                <span className="rounded-md bg-[var(--panel-subtle)] px-2 py-0.5 text-[11px] font-medium text-foreground">
                  {latestSummary.format}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9 text-xs sm:h-8"
                onClick={() => onNavigate("summaries", latestSummary.id)}
              >
                Open Summaries ({summaries.length})
              </Button>
            </div>
            <p className="text-sm font-semibold text-foreground">{latestSummary.title}</p>
            <p className="line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-muted">
              {latestSummary.content}
            </p>
            {latestSummary.keyPoints.length > 0 ? (
              <ul className="space-y-1 pt-1 text-xs text-foreground/90">
                {latestSummary.keyPoints.slice(0, 3).map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Uploaded Materials & Instant AI Creation */}
      <section className="glass-card space-y-4 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Step 2 · Generate Study Tools from Materials
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {notes.length} material{notes.length === 1 ? "" : "s"} ready — StudyWeb automatically analyzes them before generating.
            </p>
          </div>

          {notes.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Button
                size="sm"
                variant="outline"
                className="min-h-10"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("summary")}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {generatingType === "summary" ? "Working..." : "Summary"}
                </span>
              </Button>
              <Button
                size="sm"
                variant={showQuizCustomizer ? "default" : "outline"}
                className="min-h-10"
                data-testid="workspace-overview-quiz-toggle"
                disabled={generatingType !== null}
                onClick={() => setShowQuizCustomizer((v) => !v)}
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {generatingType === "quiz" ? "Working..." : "Quiz"}
                </span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="min-h-10"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("flashcards")}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {generatingType === "flashcards" ? "Working..." : "Flashcards"}
                </span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="min-h-10"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("mind-map")}
              >
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {generatingType === "mind-map" ? "Working..." : "Mind Map"}
                </span>
              </Button>
            </div>
          ) : null}
        </div>

        {showQuizCustomizer && notes.length > 0 ? (
          <div
            data-testid="workspace-overview-quiz-customizer"
            className="space-y-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 p-3 sm:p-3.5"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[var(--panel-divider)] pb-2.5">
              <div>
                <h3 className="text-xs font-semibold text-foreground sm:text-sm">
                  Customize Practice Quiz
                </h3>
                <p className="text-[11px] text-muted">
                  Pick difficulty, question count (3–20), and formats like MCQs, Fill in the Blanks, True/False, or Match.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close quiz customizer"
                onClick={() => setShowQuizCustomizer(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <QuizOptionsControls
              compact
              difficulty={overviewQuizDifficulty}
              onDifficultyChange={setOverviewQuizDifficulty}
              questionCount={overviewQuizCount}
              onQuestionCountChange={setOverviewQuizCount}
              selectedTypes={overviewQuizTypes}
              onSelectedTypesChange={setOverviewQuizTypes}
              testIdPrefix="overview-quiz-options"
            />

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--panel-divider)] pt-2.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowQuizCustomizer(false)}
                disabled={generatingType === "quiz"}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="workspace-overview-generate-quiz"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("quiz")}
              >
                {generatingType === "quiz" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating {overviewQuizCount} Qs…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate {overviewQuizCount}-Question Quiz
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}

        {studyPackResult ? (
          <div
            data-testid="workspace-study-pack-result"
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--accent-soft)]/55 p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <p className="truncate text-sm font-semibold text-foreground">
                  Study Pack Ready · {studyPackResult.noteTitle}
                </p>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Jump straight into your grounded Summary, Practice Quiz, or Spaced-Repetition Deck.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {studyPackResult.summary ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate("summaries", studyPackResult.summary!.id)}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Open Summary
                </Button>
              ) : null}
              {studyPackResult.quiz ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate("quizzes", studyPackResult.quiz!.id)}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Start Quiz
                </Button>
              ) : null}
              {studyPackResult.deck ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigate("flashcards", studyPackResult.deck!.id)}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Practice Flashcards
                </Button>
              ) : null}
              <button
                type="button"
                aria-label="Dismiss study pack banner"
                onClick={() => setStudyPackResult(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {notes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--panel-border)] px-4 py-10 text-center sm:px-6">
            <FileText className="mx-auto h-8 w-8 text-muted" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">No materials uploaded yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Upload a PDF, document, image, paste a URL, or paste study notes above to unlock AI analysis, summaries, quizzes, and flashcards.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {notes.map((note) => {
              const isRenaming = editingNoteId === note.id;
              return (
                <div
                  key={note.id}
                  data-testid={`workspace-material-card-${note.id}`}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/40 p-4 transition hover:shadow-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void saveRenameNote(note.id);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-1.5"
                        >
                          <Input
                            value={editingNoteTitle}
                            onChange={(e) => setEditingNoteTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                e.preventDefault();
                                cancelRenameNote();
                              }
                            }}
                            aria-label="New material title"
                            data-testid={`rename-material-input-${note.id}`}
                            disabled={renamingNote}
                            autoFocus
                            maxLength={160}
                            className="h-10 min-w-0 flex-1 text-base sm:h-8 sm:text-sm"
                          />
                          <button
                            type="submit"
                            aria-label="Save material name"
                            data-testid={`save-rename-material-${note.id}`}
                            disabled={renamingNote || !editingNoteTitle.trim()}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-50 sm:h-8 sm:w-8"
                          >
                            {renamingNote ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel rename"
                            data-testid={`cancel-rename-material-${note.id}`}
                            disabled={renamingNote}
                            onClick={cancelRenameNote}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted transition hover:text-foreground disabled:opacity-50 sm:h-8 sm:w-8"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-muted" />
                            <button
                              type="button"
                              onClick={() => setViewingNoteId(note.id)}
                              className="min-h-9 truncate text-left text-sm font-semibold text-foreground transition hover:text-[var(--primary)] sm:min-h-0"
                            >
                              {note.title}
                            </button>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {(note.highlights?.length ?? 0) > 0 ? (
                              <span
                                data-testid={`material-highlight-count-${note.id}`}
                                title={`${note.highlights!.length} inline highlights`}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                              >
                                <Highlighter className="h-3 w-3" />
                                {note.highlights!.length}
                              </span>
                            ) : null}
                            <button
                              type="button"
                              aria-label={`Rename ${note.title}`}
                              title="Rename material"
                              data-testid={`rename-material-${note.id}`}
                              onClick={() => startRenameNote(note.id, note.title)}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${note.title}`}
                              onClick={() => handleDeleteNote(note.id, note.title)}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300 sm:h-8 sm:w-8"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    <MaterialPreviewThumbnail
                      note={note}
                      className="mt-3"
                      onClick={() => setViewingNoteId(note.id)}
                    />

                    <p className="mt-2 line-clamp-3 break-words font-mono text-xs leading-relaxed text-muted">
                      {note.content || "Material content ready."}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate">
                        {classifyMaterialPreview(note).label}{" "}
                        &middot; {note.pageCount}{" "}
                        {note.tags.includes("Video") || note.tags.includes("Audio") ? "segment" : "page"}
                        {note.pageCount === 1 ? "" : "s"}
                      </span>
                      <span className="shrink-0 tabular-nums">&middot; {formatRelativeTime(note.updatedAt)}</span>
                    </div>
                    <div className="flex w-full shrink-0 flex-wrap items-center gap-1.5 sm:w-auto">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        data-testid={`view-material-${note.id}`}
                        onClick={() => setViewingNoteId(note.id)}
                        className="h-10 flex-1 gap-1.5 px-2.5 text-xs sm:h-8 sm:flex-none"
                      >
                        <Eye className="h-3.5 w-3.5 text-[var(--primary)]" />
                        View &amp; Highlight
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid={`open-study-desk-${note.id}`}
                        onClick={() => onNavigate("study-desk", note.id)}
                        className="h-10 flex-1 gap-1.5 px-2.5 text-xs sm:h-8 sm:flex-none"
                      >
                        <Columns2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                        Study Desk
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid={`generate-study-pack-${note.id}`}
                        disabled={generatingPackNoteId !== null || generatingType !== null}
                        onClick={() => void handleGenerateStudyPack(note.id, note.title)}
                        className="h-10 flex-1 gap-1.5 px-2.5 text-xs sm:h-8 sm:flex-none"
                      >
                        {generatingPackNoteId === note.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Building Pack…
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                            Study Pack
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <WorkspaceMaterialViewerModal
        open={Boolean(viewingNote)}
        workspaceId={workspace.id}
        note={viewingNote}
        onClose={() => {
          setViewingNoteId(null);
          onClearInitialMaterial?.();
        }}
        onWorkspaceMutated={onWorkspaceMutated}
        onFlashcardsGenerated={(deckId) => {
          setViewingNoteId(null);
          onClearInitialMaterial?.();
          onNavigate("flashcards", deckId);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteNoteTarget)}
        title="Delete study material?"
        description={
          deleteNoteTarget
            ? `Remove "${deleteNoteTarget.title}" from this workspace?`
            : ""
        }
        confirmLabel="Delete material"
        destructive
        confirming={deletingNote}
        onConfirm={confirmDeleteNote}
        onCancel={() => setDeleteNoteTarget(null)}
      />
    </div>
  );
}
