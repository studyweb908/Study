"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  Flame,
  LayoutDashboard,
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
import { GlassCard } from "@/components/ui/glass-card";
import { plannerApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePlannerTasks } from "@/hooks/use-planner-tasks";

const EMPTY_WEEK_PLACEHOLDERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export default function PlannerPage() {
  const { tasks, weekTasks, error, setError, load, cycleStatus, editTask, deleteTask } =
    usePlannerTasks();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const defaultDraft = useMemo(
    () => (mounted ? defaultPlannerAddValues() : EMPTY_PLANNER_ADD_VALUES),
    [mounted]
  );
  const [draftOverride, setDraftOverride] = useState<ReturnType<
    typeof defaultPlannerAddValues
  > | null>(null);
  const draft = draftOverride ?? defaultDraft;
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState(1);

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

        {/* Planner Studio Header Stats */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total tasks
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {tasks.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {tasks.length === 1 ? "task" : "tasks"} this week
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-600">
                <ClipboardList className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Completed
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {doneCount}
                  </span>
                  <span className="text-sm font-medium text-muted">done</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) + "% completion rate" : "Start completing tasks"}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  In progress
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {inProgressCount}
                  </span>
                  <span className="text-sm font-medium text-muted">active</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <Flame className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Pending
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {pendingCount}
                  </span>
                  <span className="text-sm font-medium text-muted">up next</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/12 text-amber-600">
                <LayoutDashboard className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {stats.map((s) => (
            <GlassCard key={s.label} className="px-3.5 py-3 sm:px-4 sm:py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                {s.label}
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
                {s.value}
              </p>
            </GlassCard>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          <GlassCard className="min-w-0 p-4 sm:p-5 lg:col-span-7 h-full">
            <PlannerSubNav />

            <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Today&apos;s schedule</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Click a status badge or icon to cycle progress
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
                onChange={setDraftOverride}
                onSubmit={() => void addTask()}
                disabled={adding}
              />
            </div>

            <PlannerTaskList
              tasks={pageTasks}
              emptyMessage="No tasks scheduled for today. Add one above to get started."
              onCycleStatus={(t) => void cycleStatus(t)}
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </GlassCard>

          <GlassCard className="min-w-0 p-4 sm:p-5 lg:col-span-5 h-full">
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
    </PageShell>
  );
}
