"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { PlannerSubNav } from "@/components/planner/planner-subnav";
import { PlannerTaskList } from "@/components/planner/planner-task-list";
import {
  EMPTY_PLANNER_ADD_VALUES,
  PlannerAddTaskForm,
  defaultPlannerAddValues,
} from "@/components/planner/planner-add-task-form";
import {
  PLANNER_PREVIEW_LIMIT,
  weekDayBuckets,
} from "@/components/planner/planner-utils";
import { DailyGoalProgressBar } from "@/components/dashboard/daily-goal-progress-bar";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";
import { GlassCard } from "@/components/ui/glass-card";
import { SplitFlapCounter } from "@/components/ui/split-flap-counter";
import { plannerApi, STUDYWEB_STREAK_EXTENDED_EVENT } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePlannerTasks } from "@/hooks/use-planner-tasks";

const ScrubbableFocusRing = dynamic(
  () => import("@/components/focus/scrubbable-focus-ring").then((m) => m.ScrubbableFocusRing),
  { ssr: false }
);

const EMPTY_WEEK_PLACEHOLDERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export default function PlannerPage() {
  const {
    tasks,
    weekTasks,
    error,
    setError,
    load,
    cycleStatus,
    setStatus,
    editTask,
    deleteTask,
  } = usePlannerTasks();
  const { timer } = useFocusTimer();
  const [mounted, setMounted] = useState(false);
  const [draftOverride, setDraftOverride] = useState<ReturnType<
    typeof defaultPlannerAddValues
  > | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = window.localStorage.getItem("studyweb_planner_draft_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<
          ReturnType<typeof defaultPlannerAddValues>
        >;
        if (parsed && typeof parsed === "object" && (parsed.title || parsed.dueDate || parsed.scheduledTime)) {
          setDraftOverride({
            ...defaultPlannerAddValues(),
            ...(typeof parsed.title === "string" ? { title: parsed.title } : {}),
            ...(typeof parsed.dueDate === "string" && parsed.dueDate ? { dueDate: parsed.dueDate } : {}),
            ...(typeof parsed.scheduledTime === "string" && parsed.scheduledTime
              ? { scheduledTime: parsed.scheduledTime }
              : {}),
          });
        }
      }
    } catch {
      // ignore draft restore errors
    }
  }, []);

  useEffect(() => {
    const onRefresh = () => {
      void load();
    };
    window.addEventListener(STUDYWEB_STREAK_EXTENDED_EVENT, onRefresh);
    return () => {
      window.removeEventListener(STUDYWEB_STREAK_EXTENDED_EVENT, onRefresh);
    };
  }, [load]);

  const defaultDraft = useMemo(
    () => (mounted ? defaultPlannerAddValues() : EMPTY_PLANNER_ADD_VALUES),
    [mounted]
  );
  const draft = draftOverride ?? defaultDraft;
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState(1);

  const handleDraftChange = (next: ReturnType<typeof defaultPlannerAddValues>) => {
    setDraftOverride(next);
    try {
      if (next.title || next.dueDate || next.scheduledTime) {
        window.localStorage.setItem("studyweb_planner_draft_v1", JSON.stringify(next));
      } else {
        window.localStorage.removeItem("studyweb_planner_draft_v1");
      }
    } catch {
      // ignore storage errors
    }
  };

  const doneCount = tasks.filter((t) => t.status === "Done").length;
  const inProgressCount = tasks.filter((t) => t.status === "In Progress").length;
  const pendingCount = tasks.filter((t) => t.status === "Pending").length;

  const weekDays = useMemo(
    () => (mounted ? weekDayBuckets(weekTasks) : []),
    [mounted, weekTasks]
  );
  const maxWeekCount = Math.max(1, ...weekDays.map((d) => d.count));

  const totalPages = Math.max(1, Math.ceil(tasks.length / PLANNER_PREVIEW_LIMIT));
  const currentPage = Math.min(page, totalPages);

  const pageTasks = useMemo(() => {
    const start = (currentPage - 1) * PLANNER_PREVIEW_LIMIT;
    return tasks.slice(start, start + PLANNER_PREVIEW_LIMIT);
  }, [tasks, currentPage]);

  async function addTask() {
    if (!draft.title.trim() || adding) return;
    setAdding(true);
    setError("");
    try {
      await plannerApi.create({
        title: draft.title.trim(),
        dueDate: draft.dueDate,
        scheduledTime: draft.scheduledTime,
      });
      setDraftOverride(defaultPlannerAddValues());
      try {
        window.localStorage.removeItem("studyweb_planner_draft_v1");
      } catch {
        // ignore storage errors
      }
      setPage(1);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add task");
    } finally {
      setAdding(false);
    }
  }

  const stats = [
    { label: "Today", value: tasks.length },
    { label: "Completed", value: doneCount },
    { label: "In progress", value: inProgressCount },
    { label: "Pending", value: pendingCount },
  ];

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Study Planner"
          subtitle="Structured daily blocks and weekly workload at a glance"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-4 pb-3 sm:pb-2">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-4 divide-x divide-[var(--panel-divider)] rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] py-2.5 text-center sm:hidden">
          {stats.map((s) => (
            <div key={s.label} className="px-1">
              <p className="font-mono text-lg font-bold tabular-nums text-foreground">
                {s.value}
              </p>
              <p className="truncate text-[11px] text-muted">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="hidden grid-cols-2 gap-2.5 sm:grid sm:grid-cols-4 sm:gap-3">
          {stats.map((s) => (
            <GlassCard key={s.label} className="px-3.5 py-3 sm:px-4 sm:py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                {s.label}
              </p>
              <div className="mt-1">
                <SplitFlapCounter
                  value={s.value}
                  variant="inline"
                  size="lg"
                  className="text-2xl font-semibold"
                />
              </div>
            </GlassCard>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          <GlassCard className="min-w-0 p-3.5 sm:p-5 lg:col-span-7 lg:h-full">
            <PlannerSubNav />

            <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Today&apos;s schedule</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Hold a habit ring to complete, or tap any status badge to cycle
                </p>
              </div>
            </div>

            <DailyGoalProgressBar
              doneCount={doneCount}
              totalCount={tasks.length}
              label="Daily goal progress"
              className="mb-4"
            />

            <div className="mb-5 border-b border-[var(--panel-divider)] pb-4">
              <PlannerAddTaskForm
                className="w-full"
                value={draft}
                onChange={handleDraftChange}
                onSubmit={() => void addTask()}
                disabled={adding}
              />
            </div>

            <PlannerTaskList
              tasks={pageTasks}
              emptyMessage="No tasks scheduled for today. Add one above to get started."
              onCycleStatus={(t) => void cycleStatus(t)}
              onSetStatus={(t, next) => void setStatus(t, next)}
              onEdit={(t, title) => editTask(t, title)}
              onDelete={(t) => deleteTask(t)}
            />

            {tasks.length > PLANNER_PREVIEW_LIMIT ? (
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--panel-divider)] pt-3.5">
                <span className="mr-1 font-mono text-xs tabular-nums text-muted">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </GlassCard>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            <GlassCard className="min-w-0 p-4 sm:p-5">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Focus ring</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Drag the dial to set a calm, distraction-free study block
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                  {timer.completedSessions} done
                </span>
              </div>
              <ScrubbableFocusRing size="card" className="pt-1" />
            </GlassCard>

            <GlassCard className="min-w-0 p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-foreground">Weekly rhythm</h2>
              <p className="mb-5 mt-0.5 text-xs text-muted">
                Mon–Sun · {weekTasks.length} task{weekTasks.length === 1 ? "" : "s"}
              </p>
            <div className="flex h-28 items-end justify-between gap-2 pt-2">
              {weekDays.length > 0
                ? weekDays.map((day) => (
                    <div
                      key={`${day.weekday}-${day.dateLabel}`}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {day.count > 0 ? day.count : ""}
                      </span>
                      <div
                        className={cn(
                          "w-full max-w-8 rounded-lg transition-all duration-300",
                          day.isToday
                            ? "bg-[var(--primary)] shadow-sm"
                            : day.isPast
                              ? "bg-foreground/15"
                              : "bg-foreground/30"
                        )}
                        style={{
                          height: `${Math.max(8, (day.count / maxWeekCount) * 64)}px`,
                        }}
                        title={`${day.weekday}: ${day.count} tasks`}
                      />
                      <span
                        className={cn(
                          "font-mono text-[10px] font-medium uppercase",
                          day.isToday ? "text-foreground" : "text-muted"
                        )}
                      >
                        {day.weekday.slice(0, 2)}
                      </span>
                    </div>
                  ))
                : EMPTY_WEEK_PLACEHOLDERS.map((label) => (
                    <div
                      key={label}
                      aria-hidden="true"
                      className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                    >
                      <div className="h-2 w-full max-w-8 rounded-lg bg-foreground/15" />
                      <span className="font-mono text-[10px] font-medium uppercase text-muted">
                        {label}
                      </span>
                    </div>
                  ))}
            </div>
          </GlassCard>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
