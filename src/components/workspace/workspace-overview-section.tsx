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
        setNotice("Generated AI summary from your workspace materials!");
      } else if (type === "quiz") {
        await workspacesApi.generateQuiz(workspace.id, {
          difficulty: "Medium",
          questionCount: 5,
          title: `${workspace.name} — Practice Quiz`,
        });
        setNotice("Generated practice quiz!");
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
      subtitle: "Timed practice tests",
      count: quizzes.length,
      icon: HelpCircle,
      iconBg: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      section: "flashcards",
      title: "Flashcards",
      subtitle: "Active recall cards",
      count: totalFlashcards,
      icon: Layers,
      iconBg: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    },
    {
      section: "mind-maps",
      title: "Mind Maps",
      subtitle: "Visual concept trees",
      count: mindMaps.length,
      icon: GitBranch,
      iconBg: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    },
    {
      section: "planner",
      title: "Planner",
      subtitle: "Upcoming study tasks",
      count: upcomingTasks.length,
      icon: CalendarClock,
      iconBg: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    },
  ];

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      {/* Workspace Header & Mastery Meter */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 sm:flex-row sm:items-center sm:rounded-3xl sm:p-6">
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

        <div className="w-full shrink-0 sm:w-[220px]">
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

      {/* Quick Access Module Cards — 2x2 Grid on Mobile, 4 Columns on Desktop */}
      <section aria-label="Workspace quick tools" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {quickTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.section}
              type="button"
              onClick={() => onNavigate(tool.section)}
              className="group flex min-w-0 flex-col items-start justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 text-left transition hover:border-[var(--primary)]/45 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:p-5"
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

      {/* Upload & URL Section */}
      <section className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 sm:rounded-3xl sm:p-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">Add study materials</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Upload a file (PDF, slides, docs, or image up to 15 MB) or paste an article link to generate quizzes, flashcards, and mind maps.
          </p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {/* File Upload Box */}
          <div className="flex flex-col justify-between rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/45 p-4 text-center sm:p-5">
            <div>
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-solid)] text-[var(--primary)] shadow-xs">
                <FileUp className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">Upload File</h3>
              <p className="mt-1 text-xs text-muted">
                PDF, DOCX, PPTX, TXT, or images (max 15 MB)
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
                className="min-h-11 w-full"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing…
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
            className="flex flex-col justify-between rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--rail-bg)]/45 p-4 sm:p-5"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-solid)] text-[var(--primary)] shadow-xs">
                <LinkIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">Paste URL Link</h3>
              <p className="mt-1 text-xs text-muted">
                Extract and analyze any web article or lecture page.
              </p>
              <div className="mt-3">
                <Input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/study-article"
                  disabled={urlLoading}
                  className="min-h-10"
                />
              </div>
            </div>
            <div className="mt-4">
              <Button
                type="submit"
                variant="outline"
                className="min-h-11 w-full"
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
          </form>
        </div>
      </section>

      {/* Uploaded Materials & Instant AI Creation */}
      <section className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Workspace Materials</h2>
            <p className="mt-0.5 text-xs text-muted">
              {notes.length} uploaded file{notes.length === 1 ? "" : "s"} &amp; link{notes.length === 1 ? "" : "s"} ready for study tools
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
                variant="outline"
                className="min-h-10"
                disabled={generatingType !== null}
                onClick={() => void handleInstantGenerate("quiz")}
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

        {notes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--panel-border)] px-4 py-10 text-center sm:px-6">
            <FileText className="mx-auto h-8 w-8 text-muted" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">No materials uploaded yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Upload a PDF, document, image, or paste a URL above to unlock AI summaries, quizzes, and flashcards.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {notes.map((note) => (
              <div
                key={note.id}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/40 p-4 transition hover:shadow-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-muted" />
                      <h3 className="truncate text-sm font-semibold text-foreground">{note.title}</h3>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${note.title}`}
                      onClick={() => void handleDeleteNote(note.id, note.title)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-3 font-mono text-xs leading-relaxed text-muted">
                    {note.content || "Analyzed file content ready."}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
                  <span className="truncate">
                    {note.fileType} &middot; {note.pageCount} page{note.pageCount === 1 ? "" : "s"}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatRelativeTime(note.updatedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
