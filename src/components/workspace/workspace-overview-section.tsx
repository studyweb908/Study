"use client";

import { useRef, useState } from "react";
import {
  CalendarClock,
  FileText,
  FileUp,
  GitBranch,
  HelpCircle,
  Layers,
  Link as LinkIcon,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import {
  formatRelativeTime,
  getWorkspaceColor,
} from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function WorkspaceOverviewSection({
  data,
  onNavigate,
  onWorkspaceMutated,
}: {
  data: WorkspaceDetailPayload;
  onNavigate: (section: WorkspaceResourceSection, resourceId?: string) => void;
  onWorkspaceMutated: () => Promise<void>;
}) {
  const { workspace, notes, quizzes, flashcardDecks, plannerTasks, mindMaps, progress } = data;
  const color = getWorkspaceColor(workspace.color);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlLoading, setUrlLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [generatingType, setGeneratingType] = useState<string | null>(null);

  const upcomingTasks = plannerTasks
    .filter((t) => t.status !== "Completed")
    .sort((a, b) => (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99"))
    .slice(0, 4);

  const totalFlashcards = flashcardDecks.reduce((sum, d) => sum + d.cards.length, 0);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File exceeds the 15 MB limit. Please select a smaller file.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      await workspacesApi.uploadMaterial(workspace.id, file);
      setNotice(`Successfully uploaded and analyzed "${file.name}".`);
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload file.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleUrlSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setError("Please enter a valid http:// or https:// URL link.");
      return;
    }

    setUrlLoading(true);
    setError("");
    try {
      await workspacesApi.uploadUrl(workspace.id, trimmed);
      setNotice(`Successfully fetched, analyzed, and saved link.`);
      setUrlInput("");
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze URL link.");
    } finally {
      setUrlLoading(false);
    }
  }

  async function handleDeleteNote(noteId: string, title: string) {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      await workspacesApi.deleteNote(workspace.id, noteId);
      setNotice(`Deleted "${title}".`);
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete note.");
    }
  }

  async function handleInstantGenerate(type: "summary" | "quiz" | "flashcards" | "mind-map") {
    if (notes.length === 0) {
      setError("Please upload a file or link first before generating study materials.");
      return;
    }
    setGeneratingType(type);
    setError("");
    try {
      if (type === "summary") {
        await workspacesApi.generateSummary(workspace.id, {
          format: "Quick Summary",
          title: `${workspace.name} — Summary`,
        });
        setNotice("Generated real AI summary from your workspace materials!");
      } else if (type === "quiz") {
        await workspacesApi.generateQuiz(workspace.id, {
          difficulty: "Medium",
          questionCount: 5,
          title: `${workspace.name} — Practice Quiz`,
        });
        setNotice("Generated real practice quiz!");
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
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGeneratingType(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Workspace Name & Summary Header */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-xs",
              color.bandClass
            )}
          >
            <WorkspaceIconGlyph icon={workspace.icon} className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {workspace.name}
            </h1>
            <p className="mt-1 text-xs text-muted">
              {workspace.subject || "General study"}
              {workspace.description ? ` · ${workspace.description}` : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:min-w-[220px]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Mastery Progress</span>
              <span className="font-semibold tabular-nums text-foreground">
                {progress.overallProgress}%
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all"
                style={{ width: `${Math.min(100, Math.max(0, progress.overallProgress))}%` }}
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
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-300"
        >
          {error}
        </div>
      ) : null}

      {/* Prominent Upload & URL Section (Primary Requirement) */}
      <section className="rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">Upload study materials</h2>
          <p className="mt-0.5 text-xs text-muted">
            Upload any file (images, PDFs, documents up to 15 MB) or paste a URL link. Materials get analyzed instantly to generate real notes, quizzes, and flashcards.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* File Upload Box */}
          <div className="flex flex-col justify-between rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/40 p-5 text-center">
            <div>
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-solid)] text-foreground shadow-xs">
                <FileUp className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">Upload Files</h3>
              <p className="mt-1 text-xs text-muted">
                Images, PDFs, Word docs, text, or spreadsheets (max 15 MB)
              </p>
            </div>
            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*"
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                className="w-full"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing &amp; Uploading...
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4" />
                    Select &amp; Upload File
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* URL Link Upload Box */}
          <form
            onSubmit={handleUrlSubmit}
            className="flex flex-col justify-between rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/40 p-5"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-solid)] text-foreground shadow-xs">
                <LinkIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">Upload URL Link</h3>
              <p className="mt-1 text-xs text-muted">
                Paste any web link or article URL to extract and analyze content.
              </p>
              <div className="mt-3">
                <Input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/study-article"
                  disabled={urlLoading}
                />
              </div>
            </div>
            <div className="mt-4">
              <Button type="submit" variant="outline" className="w-full" disabled={urlLoading || !urlInput.trim()}>
                {urlLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Fetching &amp; Analyzing...
                  </>
                ) : (
                  <>
                    <LinkIcon className="h-4 w-4" />
                    Analyze &amp; Save Link
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Uploaded Materials & Instant AI Creation Section */}
      <section className="rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Workspace Materials &amp; Analysis</h2>
            <p className="mt-0.5 text-xs text-muted">
              {notes.length} uploaded file{notes.length === 1 ? "" : "s"} &amp; link{notes.length === 1 ? "" : "s"} ready for analysis
            </p>
          </div>

          {notes.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("summary")}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {generatingType === "summary" ? "Generating..." : "Create Summary"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("quiz")}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {generatingType === "quiz" ? "Generating..." : "Create Quiz"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("flashcards")}
              >
                <Layers className="h-3.5 w-3.5" />
                {generatingType === "flashcards" ? "Generating..." : "Create Flashcards"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("mind-map")}
              >
                <GitBranch className="h-3.5 w-3.5" />
                {generatingType === "mind-map" ? "Generating..." : "Create Mind Map"}
              </Button>
            </div>
          ) : null}
        </div>

        {notes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--panel-border)] px-6 py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-muted" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">No files uploaded yet</h3>
            <p className="mt-1 max-w-sm mx-auto text-xs text-muted">
              Upload a document, PDF, image, or paste a URL above to start analyzing content and generating study materials.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {notes.map((note) => (
              <div
                key={note.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/40 p-4 transition hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-muted" />
                      <h3 className="truncate text-sm font-semibold text-foreground">{note.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNote(note.id, note.title)}
                      className="text-muted hover:text-red-600 transition"
                      title="Delete material"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted font-mono">
                    {note.content || "Analyzed file content ready."}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
                  <span>
                    {note.fileType} · {note.pageCount} page{note.pageCount === 1 ? "" : "s"}
                  </span>
                  <span className="tabular-nums">{formatRelativeTime(note.updatedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Access to Quizzes, Flashcards, Mind Maps, Planner */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          onClick={() => onNavigate("quizzes")}
          className="group cursor-pointer rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 transition hover:border-[var(--primary)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <HelpCircle className="h-5 w-5 text-muted group-hover:text-foreground" />
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {quizzes.length}
            </span>
          </div>
          <h3 className="mt-3 text-sm font-semibold text-foreground">Quizzes</h3>
          <p className="mt-1 text-xs text-muted">Test your knowledge with AI quizzes</p>
        </div>

        <div
          onClick={() => onNavigate("flashcards")}
          className="group cursor-pointer rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 transition hover:border-[var(--primary)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <Layers className="h-5 w-5 text-muted group-hover:text-foreground" />
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {totalFlashcards}
            </span>
          </div>
          <h3 className="mt-3 text-sm font-semibold text-foreground">Flashcards</h3>
          <p className="mt-1 text-xs text-muted">Spaced-repetition active recall decks</p>
        </div>

        <div
          onClick={() => onNavigate("mind-maps")}
          className="group cursor-pointer rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 transition hover:border-[var(--primary)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <GitBranch className="h-5 w-5 text-muted group-hover:text-foreground" />
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {mindMaps.length}
            </span>
          </div>
          <h3 className="mt-3 text-sm font-semibold text-foreground">Mind Maps</h3>
          <p className="mt-1 text-xs text-muted">Visual conceptual connections</p>
        </div>

        <div
          onClick={() => onNavigate("planner")}
          className="group cursor-pointer rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 transition hover:border-[var(--primary)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <CalendarClock className="h-5 w-5 text-muted group-hover:text-foreground" />
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {upcomingTasks.length}
            </span>
          </div>
          <h3 className="mt-3 text-sm font-semibold text-foreground">Study Planner</h3>
          <p className="mt-1 text-xs text-muted">Manage tasks and schedules</p>
        </div>
      </section>
    </div>
  );
}
