"use client";

import { useEffect, useMemo, useState } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { PlannerSubNav } from "@/components/planner/planner-subnav";
import { PlannerTaskList } from "@/components/planner/planner-task-list";
import { weekDayBuckets } from "@/components/planner/planner-utils";
import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";
import { usePlannerTasks } from "@/hooks/use-planner-tasks";

export default function PlannerWeekPage() {
  const { weekTasks, error, cycleStatus, setStatus, editTask, deleteTask } = usePlannerTasks();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const weekDays = useMemo(
    () => (mounted ? weekDayBuckets(weekTasks) : []),
    [mounted, weekTasks]
  );

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="This Week"
          subtitle="Current Mon–Sun schedule · resets automatically each Monday"
        />
      }
    >
      <div className="space-y-4 pb-3 sm:pb-2">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <GlassCard className="p-4 sm:p-5">
          <PlannerSubNav />

          <div className="mb-5 border-b border-[var(--panel-divider)] pb-4">
            <h2 className="text-sm font-semibold text-foreground">Week overview</h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-muted">
              {weekDays.length === 7
                ? `${weekDays[0]?.dateLabel} – ${weekDays[6]?.dateLabel} · `
                : ""}
              {weekTasks.length} task{weekTasks.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="divide-y divide-[var(--panel-divider)]">
            {weekDays.map((day) => (
              <section
                key={`${day.weekday}-${day.dateLabel}`}
                className={cn(
                  "py-5 first:pt-0 last:pb-0",
                  day.isPast && "opacity-60"
                )}
              >
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {day.weekdayLong}
                    </h3>
                    {day.isToday ? (
                      <span className="rounded-md bg-[var(--primary)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--primary-fg)]">
                        Today
                      </span>
                    ) : null}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-muted">
                    {day.dateLabel}
                  </span>
                </div>
                <PlannerTaskList
                  tasks={day.tasks}
                  emptyMessage="No tasks scheduled."
                  onCycleStatus={(t) => void cycleStatus(t)}
                  onSetStatus={(t, next) => void setStatus(t, next)}
                  onEdit={(t, title) => editTask(t, title)}
                  onDelete={(t) => deleteTask(t)}
                />
              </section>
            ))}
          </div>
        </GlassCard>
      </div>
    </PageShell>
  );
}
