"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  Flame,
  Layers,
  MessageSquare,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import type { PlannerTaskRecord, ProgressPayload } from "@/lib/api";
import type { StreakSummary } from "@/lib/dashboard-calendar";
import { formatStudyDuration } from "@/lib/dashboard-calendar";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { AdaptiveGoalTuner } from "@/components/study/adaptive-goal-tuner";
import { authApi } from "@/lib/api";
import { computeBonusGoalMinutes } from "@/lib/study-engagement";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

type WeakTopicDetail = ProgressPayload["weakTopicDetails"][number];

type MobileStudyHomeProps = {
  firstName: string;
  streak: StreakSummary;
  todayTasks: PlannerTaskRecord[];
  weakTopics: WeakTopicDetail[];
  preferredWorkspace: WorkspaceCardSummary | null;
  workspacesCount: number;
  dueFlashcardCount: number;
  quizzesCompleted: number;
  onToggleTask: (task: PlannerTaskRecord, next: PlannerTaskRecord["status"]) => Promise<void>;
  onAddTask: (title: string) => Promise<void>;
  detailedCalendarSection: React.ReactNode;
};

/**
 * Clean, distraction-free Mobile Home (`/dashboard` < md only).
 * Inspired by Duolingo, Claude, Khan Academy, and Meta/Instagram mobile hierarchy:
 * flat surfaces, crisp 1px hairlines, one obvious "Next action", and 1-tap access
 * to every core study loop without nested glass cards or decorative AI clutter.
 */
export function MobileStudyHome({
  firstName,
  streak,
  todayTasks,
  weakTopics,
  preferredWorkspace,
  workspacesCount,
  dueFlashcardCount,
  quizzesCompleted,
  onToggleTask,
  onAddTask,
  detailedCalendarSection,
}: MobileStudyHomeProps) {
  const { user } = useAuth();
  const {
    todayKey,
    todaySeconds,
    goalMinutes,
    goalCompletedToday,
    percentComplete,
    flushStudyTime,
    handleGoalUpdated,
  } = useStudyTime();

  const [tunerOpen, setTunerOpen] = useState(false);
  const [extendingBonus, setExtendingBonus] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [addingTask, setAddingTask] = useState(false);
  const [showMoreStats, setShowMoreStats] = useState(false);

  const topWeak = weakTopics[0] ?? null;

  // Smart single-focus recommendation so students never wonder where to start
  let primaryAction: {
    eyebrow: string;
    title: string;
    subtitle: string;
    href: string;
    cta: string;
  };

  if (dueFlashcardCount > 0) {
    primaryAction = {
      eyebrow: "Up next",
      title: `Review ${dueFlashcardCount} due ${dueFlashcardCount === 1 ? "card" : "cards"}`,
      subtitle: "Quick active recall session (~3 min)",
      href: "/flashcards?mode=due",
      cta: "Start flashcards",
    };
  } else if (topWeak) {
    primaryAction = {
      eyebrow: "Recommended",
      title: `Practice ${topWeak.topic}`,
      subtitle: `Last score ${topWeak.score}% — build mastery with a quick check`,
      href: `/quizzes/${topWeak.quizId}`,
      cta: "Review quiz",
    };
  } else if (preferredWorkspace) {
    primaryAction = {
      eyebrow: "Continue studying",
      title: preferredWorkspace.name,
      subtitle: "Generate a quiz or ask AI Tutor from your notes",
      href: `/workspace/${preferredWorkspace.id}`,
      cta: "Open workspace",
    };
  } else {
    primaryAction = {
      eyebrow: quizzesCompleted > 0 ? "Keep momentum" : "Start here",
      title: "Create your first study set",
      subtitle: "Paste notes or upload a file for quizzes & flashcards",
      href: "/workspace",
      cta: "Add study notes",
    };
  }

  async function handleBonusTenMinutes() {
    if (extendingBonus || !user) return;
    const nextGoal = computeBonusGoalMinutes(goalMinutes, 10);
    setExtendingBonus(true);
    try {
      await flushStudyTime();
      const res = await authApi.updateProfile({
        preferences: { dailyStudyGoalMinutes: nextGoal },
        ...(todayKey ? { clientDateKey: todayKey } : {}),
      });
      await handleGoalUpdated(res.user, res.goalNewlyCompleted);
    } catch {
      // Keep non-blocking
    } finally {
      setExtendingBonus(false);
    }
  }

  async function submitInlineTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed || addingTask) return;
    setAddingTask(true);
    try {
      await onAddTask(trimmed);
      setNewTaskTitle("");
    } catch {
      // Ignore transient error
    } finally {
      setAddingTask(false);
    }
  }

  const quickTools = [
    {
      label: "Quizzes",
      hint: "Test yourself",
      href: "/quizzes",
      icon: ClipboardList,
    },
    {
      label: "Flashcards",
      hint: dueFlashcardCount > 0 ? `${dueFlashcardCount} due` : "Browse decks",
      href: "/flashcards",
      icon: Layers,
    },
    {
      label: "AI Tutor",
      hint: "Ask anything",
      href: "/assistant",
      icon: MessageSquare,
    },
    {
      label: "Notes",
      hint:
        workspacesCount > 0
          ? `${workspacesCount} ${workspacesCount === 1 ? "workspace" : "workspaces"}`
          : "Upload PDF",
      href: "/workspace",
      icon: BookOpen,
    },
  ];

  return (
    <div data-testid="mobile-study-home" className="space-y-4 pb-2">
      {/* 1. Quiet Greeting & Compact Daily Goal Strip */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-foreground">
            Hi, {firstName}
          </h1>
          <p className="text-xs text-muted">
            {goalCompletedToday
              ? `${goalMinutes}m daily goal completed`
              : `${formatStudyDuration(todaySeconds)} of ${goalMinutes}m daily goal`}
          </p>
        </div>

        <button
          type="button"
          data-testid="mobile-streak-pill"
          onClick={() => setTunerOpen((prev) => !prev)}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 text-xs font-semibold text-foreground transition active:scale-[0.98]"
        >
          <Flame
            className={cn(
              "h-3.5 w-3.5",
              streak.activeToday || streak.currentStreak > 0
                ? "text-amber-500"
                : "text-muted"
            )}
            aria-hidden="true"
          />
          <span className="tabular-nums">{streak.currentStreak}d</span>
        </button>
      </div>

      {/* 2. Primary Focus Action Card (One crystal-clear action, high contrast) */}
      <section
        aria-label="Recommended next step"
        className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4"
      >
        <p className="text-xs font-medium text-[var(--primary)]">
          {primaryAction.eyebrow}
        </p>
        <h2 className="mt-1 text-base font-bold leading-snug text-foreground">
          {primaryAction.title}
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          {primaryAction.subtitle}
        </p>
        <Link
          href={primaryAction.href}
          prefetch={false}
          data-testid="mobile-home-primary-cta"
          className="mt-3.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition active:scale-[0.99]"
        >
          {primaryAction.cta}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {/* 3. Direct 2x2 Navigation Shortcuts — Zero hunting */}
      <section aria-label="Study tools" className="grid grid-cols-2 gap-2.5">
        {quickTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              prefetch={false}
              className="flex min-h-[68px] items-center gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-3 transition active:scale-[0.98]"
            >
              <Icon
                className="h-5 w-5 shrink-0 text-foreground/80"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {tool.label}
                </p>
                <p className="truncate text-[11px] text-muted">{tool.hint}</p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* 4. Clean 7-Day Streak & Daily Study Progress + Inline Goal Slider */}
      <section
        aria-label="Daily focus and week streak"
        className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">This week</p>
          <button
            type="button"
            data-testid="mobile-tune-goal-btn"
            onClick={() => setTunerOpen((prev) => !prev)}
            className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-[var(--primary)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {tunerOpen ? "Done" : `${goalMinutes}m goal`}
          </button>
        </div>

        {/* Clean 7-day circle strip */}
        {streak.weekDays.length > 0 ? (
          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {streak.weekDays.map((day) => (
              <div key={day.dateKey} className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-medium text-muted">
                  {day.shortLabel.slice(0, 1)}
                </span>
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                    day.active
                      ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950"
                      : day.isToday
                        ? "border-2 border-[var(--primary)] text-foreground"
                        : "bg-[var(--panel-subtle)] text-muted"
                  )}
                >
                  {day.active ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  ) : (
                    day.dayNumber
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Solid Duolingo-style bar */}
        <div className="mt-3.5">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--panel-subtle)]">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-300",
                goalCompletedToday
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : "bg-[var(--primary)]"
              )}
              style={{ width: `${Math.max(4, percentComplete)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
            <span className="tabular-nums">
              {formatStudyDuration(todaySeconds)} studied today
            </span>
            {goalCompletedToday && !tunerOpen ? (
              <button
                type="button"
                disabled={extendingBonus}
                onClick={() => void handleBonusTenMinutes()}
                className="font-semibold text-[var(--primary)] disabled:opacity-50"
              >
                {extendingBonus ? "Saving…" : "+10m bonus"}
              </button>
            ) : (
              <span className="tabular-nums">{percentComplete}%</span>
            )}
          </div>
        </div>

        {tunerOpen ? <AdaptiveGoalTuner compact className="mt-3" /> : null}
      </section>

      {/* 5. Simple Today's Checklist */}
      <section
        aria-label="Today's study plan"
        className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Today&apos;s plan</h2>
          <Link
            href="/planner"
            prefetch={false}
            className="text-xs font-medium text-[var(--primary)]"
          >
            Planner
          </Link>
        </div>

        <form onSubmit={submitInlineTask} className="mt-2.5 flex items-center gap-2">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Add a study task"
            disabled={addingTask}
            className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-sm text-foreground outline-none placeholder:text-muted focus:border-[var(--primary)]"
          />
          <button
            type="submit"
            disabled={addingTask || !newTaskTitle.trim()}
            aria-label="Add task"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-fg)] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        {todayTasks.length > 0 ? (
          <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
            {todayTasks.slice(0, 4).map((task) => {
              const done = task.status === "Done";
              return (
                <li key={task._id}>
                  <button
                    type="button"
                    onClick={() =>
                      void onToggleTask(task, done ? "Pending" : "Done")
                    }
                    className="flex min-h-11 w-full items-center gap-3 py-2 text-left"
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                        done
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-[var(--panel-border)] bg-transparent"
                      )}
                    >
                      {done ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm",
                        done ? "text-muted line-through" : "font-medium text-foreground"
                      )}
                    >
                      {task.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-muted">
            No tasks added for today yet.
          </p>
        )}
      </section>

      {/* 6. Quiet Accordion for Full Calendar & Detailed Stats */}
      <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)]">
        <button
          type="button"
          onClick={() => setShowMoreStats((prev) => !prev)}
          aria-expanded={showMoreStats}
          className="flex min-h-12 w-full items-center justify-between px-4 text-xs font-semibold text-muted"
        >
          <span>Monthly calendar &amp; weak topics</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              showMoreStats && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>
        {showMoreStats ? (
          <div className="border-t border-[var(--panel-divider)] p-3">
            {detailedCalendarSection}
          </div>
        ) : null}
      </div>
    </div>
  );
}
