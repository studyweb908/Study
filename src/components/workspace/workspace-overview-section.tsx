"use client";

import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FilePlus2,
  FileText,
  GitBranch,
  HelpCircle,
  Layers,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import {
  formatRelativeTime,
  formatShortDate,
  getWorkspaceColor,
} from "@/components/workspace/workspace-theme";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type QuickActionKind =
  | "new-note"
  | "upload-material"
  | "generate-summary"
  | "generate-quiz"
  | "generate-flashcards"
  | "generate-mindmap";

export function WorkspaceOverviewSection({
  data,
  onNavigate,
  onQuickAction,
  onToggleTaskDone,
}: {
  data: WorkspaceDetailPayload;
  onNavigate: (section: WorkspaceResourceSection, resourceId?: string) => void;
  onQuickAction: (action: QuickActionKind) => void;
  onEditWorkspace: () => void;
  onToggleTaskDone: (taskId: string, done: boolean) => Promise<void>;
}) {
  const { workspace, notes, summaries, quizzes, flashcardDecks, plannerTasks, mindMaps, progress } =
    data;
  const color = getWorkspaceColor(workspace.color);

  const upcomingTasks = plannerTasks
    .filter((t) => t.status !== "Completed")
    .sort((a, b) => (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99"))
    .slice(0, 4);

  const recentNotes = notes.slice(0, 4);
  const totalFlashcards = flashcardDecks.reduce((sum, d) => sum + d.cards.length, 0);

  return (
    <div className="space-y-6">
      {/* Compact Workspace Summary Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
              color.bandClass
            )}
          >
            <WorkspaceIconGlyph icon={workspace.icon} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {workspace.name}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              {workspace.subject || "General study"}
              {workspace.description ? ` · ${workspace.description}` : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:min-w-[200px]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Progress</span>
              <span className="font-semibold tabular-nums text-foreground">
                {progress.overallProgress}%
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all"
                style={{ width: `${Math.min(100, Math.max(0, progress.overallProgress))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Guided 4-Step Study Workflow for Beginners */}
      <section aria-label="Study steps" className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Start studying</h2>
          <p className="text-xs text-muted">
            Follow these simple steps or jump directly to any tool below.
          </p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {/* Step 1: Notes */}
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">01. Add Notes</span>
                <span className="text-xs text-muted tabular-nums">
                  {notes.length} saved
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-foreground">
                Write notes or upload study files
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Add class notes, PDFs, or slides here. All AI tools in this workspace use these notes.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onQuickAction("new-note")}>
                <FilePlus2 className="h-3.5 w-3.5" />
                New Note
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onQuickAction("upload-material")}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload File
              </Button>
            </div>
          </div>

          {/* Step 2: Summaries */}
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">02. Summarize</span>
                <span className="text-xs text-muted tabular-nums">
                  {summaries.length} created
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-foreground">
                Turn long chapters into clear notes
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Generate quick bullet summaries, exam sheets, or key term lists from your notes.
              </p>
            </div>
            <div className="mt-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onQuickAction("generate-summary")}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Summaries
              </Button>
            </div>
          </div>

          {/* Step 3: Practice */}
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">03. Practice</span>
                <span className="text-xs text-muted tabular-nums">
                  {quizzes.length} quizzes · {totalFlashcards} cards
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-foreground">
                Test yourself with quizzes &amp; flashcards
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Build quick practice quizzes or flip-card decks to check what you remember.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onQuickAction("generate-quiz")}>
                <HelpCircle className="h-3.5 w-3.5" />
                Quizzes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onQuickAction("generate-flashcards")}
              >
                <Layers className="h-3.5 w-3.5" />
                Flashcards
              </Button>
            </div>
          </div>

          {/* Step 4: Plan & Visualize */}
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">04. Organize</span>
                <span className="text-xs text-muted tabular-nums">
                  {mindMaps.length} maps · {upcomingTasks.length} tasks left
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-foreground">
                Map ideas and plan study sessions
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Connect concepts visually with a mind map or add study tasks to stay on schedule.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onQuickAction("generate-mindmap")}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Mind Maps
              </Button>
              <Button size="sm" variant="outline" onClick={() => onNavigate("planner")}>
                <CalendarClock className="h-3.5 w-3.5" />
                Study Planner
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Simple 2-Column Overview: Recent Notes & Upcoming Tasks */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent Notes */}
        <section className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Your notes</h2>
            <button
              type="button"
              onClick={() => onNavigate("notes")}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-foreground"
            >
              See all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--panel-border)] px-4 py-6 text-center">
              <p className="text-xs text-muted">
                No notes yet. Add your first note to unlock AI summaries and quizzes.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => onQuickAction("new-note")}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Add first note
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--panel-divider)]">
              {recentNotes.map((note) => (
                <li key={note.id} className="py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigate("notes", note.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-[var(--panel-hover)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-muted" />
                      <span className="truncate text-sm font-medium text-foreground">
                        {note.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {formatRelativeTime(note.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Tasks */}
        <section className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Upcoming tasks</h2>
            <button
              type="button"
              onClick={() => onNavigate("planner")}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-foreground"
            >
              Open planner <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--panel-border)] px-4 py-6 text-center">
              <p className="text-xs text-muted">
                No pending tasks. Add study goals or deadlines in the Planner tab.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => onNavigate("planner")}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Add a task
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--panel-divider)]">
              {upcomingTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => void onToggleTaskDone(task.id, true)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm text-foreground hover:opacity-80"
                    title="Mark as completed"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-muted" />
                    <span className="truncate font-medium">{task.title}</span>
                  </button>
                  <span className="shrink-0 text-xs text-muted">
                    {task.dueDate ? formatShortDate(task.dueDate) : "No due date"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quiet link to detailed stats/history if user wants deeper view */}
      <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-muted">
        <button
          type="button"
          onClick={() => onNavigate("progress")}
          className="hover:text-foreground hover:underline"
        >
          View progress breakdown
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => onNavigate("history")}
          className="hover:text-foreground hover:underline"
        >
          View activity history
        </button>
      </div>
    </div>
  );
}
