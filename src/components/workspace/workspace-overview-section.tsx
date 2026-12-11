"use client";

import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  Pencil,
  Sparkles,
  Upload,
} from "lucide-react";
import { ProgressRing } from "@/components/charts/lazy-charts";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import {
  formatRelativeTime,
  formatShortDate,
  getWorkspaceColor,
  getWorkspaceIcon,
  isSafeExternalUrl,
} from "@/components/workspace/workspace-theme";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";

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
  onEditWorkspace,
  onToggleTaskDone,
}: {
  data: WorkspaceDetailPayload;
  onNavigate: (section: WorkspaceResourceSection, resourceId?: string) => void;
  onQuickAction: (action: QuickActionKind) => void;
  onEditWorkspace: () => void;
  onToggleTaskDone: (taskId: string, done: boolean) => Promise<void>;
}) {
  const { workspace, notes, summaries, quizzes, flashcardDecks, plannerTasks, mindMaps, history, progress } =
    data;
  const color = getWorkspaceColor(workspace.color);
  const Icon = getWorkspaceIcon(workspace.icon);
  const hasCover = Boolean(workspace.coverImage && isSafeExternalUrl(workspace.coverImage));

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingTasks = plannerTasks
    .filter((t) => t.status !== "Completed")
    .sort((a, b) => (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99"))
    .slice(0, 5);

  const totalFlashcards = flashcardDecks.reduce((sum, d) => sum + d.cards.length, 0);

  const statItems = [
    {
      label: "Study Sessions",
      value: progress.activityCounts.studySessionsCount,
      sub: "Tracked sessions",
      section: "progress" as WorkspaceResourceSection,
    },
    {
      label: "Notes & Materials",
      value: notes.length,
      sub: `${progress.activityCounts.materialsCount} uploaded`,
      section: "notes" as WorkspaceResourceSection,
    },
    {
      label: "Summaries",
      value: summaries.length,
      sub: "AI & edited",
      section: "summaries" as WorkspaceResourceSection,
    },
    {
      label: "Quizzes",
      value: quizzes.length,
      sub: `${progress.activityCounts.quizAttemptsCount} attempts`,
      section: "quizzes" as WorkspaceResourceSection,
    },
    {
      label: "Flashcards",
      value: totalFlashcards,
      sub: `${flashcardDecks.length} deck${flashcardDecks.length === 1 ? "" : "s"}`,
      section: "flashcards" as WorkspaceResourceSection,
    },
    {
      label: "Mind Maps",
      value: mindMaps.length,
      sub: "Visual concept maps",
      section: "mind-maps" as WorkspaceResourceSection,
    },
  ];

  const quickActions: {
    id: QuickActionKind;
    label: string;
    desc: string;
    icon: typeof FilePlus2;
  }[] = [
    { id: "new-note", label: "Create Note", desc: "Write rich study notes", icon: FilePlus2 },
    { id: "upload-material", label: "Upload Material", desc: "PDF, DOCX, TXT, Image", icon: Upload },
    { id: "generate-summary", label: "Generate Summary", desc: "6 AI study formats", icon: Sparkles },
    { id: "generate-quiz", label: "Generate Quiz", desc: "7 question styles", icon: HelpCircle },
    { id: "generate-flashcards", label: "Create Flashcards", desc: "3D spaced-repetition", icon: Layers },
    { id: "generate-mindmap", label: "Create Mind Map", desc: "Interactive concept map", icon: GitBranch },
  ];

  return (
    <div className="space-y-5">
      {/* Workspace Hero Banner */}
      <div className="overflow-hidden rounded-[26px] border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-sm">
        <div
          className={`relative px-5 py-6 sm:px-7 sm:py-7 ${hasCover ? "text-white" : color.bandClass}`}
          style={
            hasCover
              ? {
                  backgroundImage: `linear-gradient(120deg, rgba(20,20,20,0.78), rgba(20,20,20,0.45)), url("${workspace.coverImage}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                  hasCover
                    ? "border-white/25 bg-black/35 text-white backdrop-blur-md"
                    : "border-black/10 bg-white/75 text-[#141414]"
                }`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium opacity-85">
                  <span>{workspace.subject || "General Study"}</span>
                  {workspace.topic ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{workspace.topic}</span>
                    </>
                  ) : null}
                  {workspace.archived ? (
                    <span className="rounded-md bg-black/20 px-2 py-0.5 text-[11px]">Archived</span>
                  ) : null}
                </div>
                <h1 className="mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl">
                  {workspace.name}
                </h1>
                {workspace.description ? (
                  <p className="mt-1.5 max-w-2xl text-sm opacity-90">{workspace.description}</p>
                ) : (
                  <p className="mt-1.5 text-sm opacity-75">
                    Add notes, summaries, quizzes, flashcards, tasks, and mind maps inside this workspace.
                  </p>
                )}
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onEditWorkspace}
              className="shrink-0 bg-white/85 text-[#141414] hover:bg-white dark:bg-[#1c1b19]/90 dark:text-[#f6f3ef]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit details
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs opacity-80">
            <span>Created {formatShortDate(workspace.createdAt)}</span>
            <span>Updated {formatRelativeTime(workspace.updatedAt)}</span>
            <span>Last opened {formatRelativeTime(workspace.lastAccessedAt)}</span>
          </div>
        </div>
      </div>

      {/* Mastery Ring + Workspace Stats */}
      <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
        <GlassCard className="flex flex-col items-center justify-between gap-4">
          <div className="w-full text-left">
            <h2 className="text-sm font-semibold text-foreground">Learning Mastery</h2>
            <p className="text-xs text-muted">
              Calculated from completed quizzes, planner tasks, and mastered flashcards.
            </p>
          </div>

          <ProgressRing value={progress.overallProgress} />

          <div className="w-full space-y-2 border-t border-[var(--panel-divider)] pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Quiz Performance</span>
              <span className="font-semibold tabular-nums text-foreground">
                {progress.masteryBreakdown.quizPerformance === null
                  ? "No attempts"
                  : `${progress.masteryBreakdown.quizPerformance}%`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Tasks Completed</span>
              <span className="font-semibold tabular-nums text-foreground">
                {progress.masteryBreakdown.taskCompletion === null
                  ? "No tasks"
                  : `${progress.masteryBreakdown.taskCompletion}%`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Flashcards Known</span>
              <span className="font-semibold tabular-nums text-foreground">
                {progress.masteryBreakdown.flashcardMastery === null
                  ? "No cards"
                  : `${progress.masteryBreakdown.flashcardMastery}%`}
              </span>
            </div>
          </div>
        </GlassCard>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {statItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.section)}
              className="glass-panel group flex min-w-0 flex-col justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:bg-[var(--panel-hover)]"
            >
              <span className="text-xs font-medium text-muted">{item.label}</span>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                  {item.value}
                </span>
                <ArrowRight className="h-4 w-4 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
              <span className="mt-1 truncate text-[11px] text-muted">{item.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <GlassCard>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Quick Actions</h2>
            <p className="text-xs text-muted">
              Create or generate study resources directly inside {workspace.name}.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {quickActions.map((action) => {
            const ActionIcon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => onQuickAction(action.id)}
                className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 text-left transition hover:border-[var(--foreground)]/25 hover:bg-[var(--panel-hover)]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-solid)] text-foreground shadow-xs">
                  <ActionIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">{action.label}</p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">{action.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Upcoming Tasks & Recent History */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="flex flex-col">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Upcoming Tasks</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("planner")}
              className="text-xs font-medium text-muted hover:text-foreground"
            >
              Open Planner
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] px-4 py-8 text-center">
              <CheckCircle2 className="h-7 w-7 text-muted" />
              <p className="mt-2 text-sm font-medium text-foreground">No pending tasks</p>
              <p className="mt-0.5 text-xs text-muted">
                Schedule study goals in this workspace&apos;s Planner.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => onNavigate("planner")}
              >
                Add a Task
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {upcomingTasks.map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayIso);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        aria-label={`Mark "${task.title}" completed`}
                        onClick={() => void onToggleTaskDone(task.id, true)}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--panel-border)] bg-[var(--surface-solid)] text-transparent transition hover:border-foreground hover:text-foreground"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                          <span className={isOverdue ? "font-semibold text-red-600 dark:text-red-400" : ""}>
                            {isOverdue ? "Overdue · " : ""}
                            {task.dueDate ? formatShortDate(task.dueDate) : "No due date"}
                          </span>
                          <span>·</span>
                          <span>{task.priority}</span>
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-[var(--surface-solid)] px-2 py-0.5 text-[11px] font-medium text-muted">
                      {task.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </GlassCard>

        <GlassCard className="flex flex-col">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("history")}
              className="text-xs font-medium text-muted hover:text-foreground"
            >
              View All
            </button>
          </div>

          {history.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] px-4 py-8 text-center">
              <Clock className="h-7 w-7 text-muted" />
              <p className="mt-2 text-sm font-medium text-foreground">No activity recorded yet</p>
              <p className="mt-0.5 text-xs text-muted">
                Your notes, summaries, quiz attempts, and reviews will appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {history.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.resourceType, item.resourceId)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2.5 text-left transition hover:bg-[var(--panel-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-solid)] text-foreground">
                        <FileText className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {item.action}
                        </p>
                        <p className="truncate text-xs text-muted">{item.title}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
