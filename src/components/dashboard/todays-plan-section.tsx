"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock3,
  Plus,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlannerTaskRecord } from "@/lib/api";
import { cn } from "@/lib/utils";

type TodaysPlanSectionProps = {
  tasks: PlannerTaskRecord[];
  onCycleStatus: (task: PlannerTaskRecord) => Promise<void>;
  onAddTask: (title: string, scheduledTime: string) => Promise<void>;
};

function StatusIcon({ status }: { status: PlannerTaskRecord["status"] }) {
  if (status === "Done") {
    return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
  }
  if (status === "In Progress") {
    return <Clock3 className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
  }
  return <Circle className="h-4 w-4 text-muted" />;
}

export function TodaysPlanSection({
  tasks,
  onCycleStatus,
  onAddTask,
}: TodaysPlanSectionProps) {
  const prefersReduced = useReducedMotion();
  const [title, setTitle] = useState("");
  const [scheduledTime, setScheduledTime] = useState("06:00 PM");
  const [submitting, setSubmitting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const doneCount = tasks.filter((t) => t.status === "Done").length;
  const totalCount = tasks.length;
  const percent = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await onAddTask(trimmed, scheduledTime.trim() || "06:00 PM");
      setTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add study task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(task: PlannerTaskRecord) {
    if (busyTaskId) return;
    setBusyTaskId(task._id);
    try {
      await onCycleStatus(task);
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <section aria-label="Today's plan" data-testid="todays-plan-section">
      <GlassCard className="p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-300">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Today&apos;s Plan</h2>
              <p className="text-xs text-muted">
                {totalCount === 0
                  ? "Schedule focused blocks to structure your study day"
                  : `${doneCount} of ${totalCount} ${
                      totalCount === 1 ? "session" : "sessions"
                    } completed`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <span className="font-mono text-xs font-medium tabular-nums text-muted">
              {percent}% complete
            </span>
            <Link
              href="/planner"
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1 whitespace-nowrap text-xs font-semibold text-emerald-700 transition hover:opacity-80 sm:min-h-0 dark:text-emerald-300"
            >
              Open planner
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
          <div
            className="h-full w-full origin-left rounded-full bg-[var(--primary)] transition-transform duration-300"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mb-4 flex flex-col gap-2.5 border-b border-[var(--panel-divider)] pb-4 sm:flex-row sm:items-center sm:gap-2"
        >
          <label htmlFor="dashboard-quick-task-title" className="sr-only">
            New study task title
          </label>
          <Input
            id="dashboard-quick-task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a study session for today..."
            disabled={submitting}
            className="min-h-11 flex-1 text-base sm:h-10 sm:min-h-0 sm:text-sm"
          />

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <label htmlFor="dashboard-quick-task-time" className="sr-only">
              Scheduled time
            </label>
            <select
              id="dashboard-quick-task-time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              disabled={submitting}
              className="form-select min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 font-mono text-base text-foreground sm:h-10 sm:min-h-0 sm:w-32 sm:text-xs"
            >
              <option value="09:00 AM">09:00 AM</option>
              <option value="11:00 AM">11:00 AM</option>
              <option value="02:00 PM">02:00 PM</option>
              <option value="04:00 PM">04:00 PM</option>
              <option value="06:00 PM">06:00 PM</option>
              <option value="08:00 PM">08:00 PM</option>
            </select>

            <Button
              type="submit"
              disabled={submitting || !title.trim()}
              className="min-h-11 w-full shrink-0 whitespace-nowrap px-4 sm:h-10 sm:min-h-0 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Add task
            </Button>
          </div>
        </form>

        {error ? (
          <p className="mb-3 text-xs text-red-600 dark:text-red-400">{error}</p>
        ) : null}

        {tasks.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted">
              No tasks scheduled for today yet. Add a study block above to begin.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--panel-divider)]">
            {tasks.map((task, idx) => {
              const busy = busyTaskId === task._id;
              return (
                <motion.li
                  key={task._id}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: Math.min(idx * 0.03, 0.18),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-nowrap sm:gap-3"
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggle(task)}
                    aria-label={`Mark "${task.title}" next status (currently ${task.status})`}
                    className="flex min-h-10 min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-60"
                  >
                    <StatusIcon status={task.status} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm font-medium text-foreground",
                        task.status === "Done" && "text-muted line-through"
                      )}
                    >
                      {task.title}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggle(task)}
                      className={cn(
                        "inline-flex min-h-9 items-center rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:min-h-0 sm:px-2",
                        task.status === "Done"
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : task.status === "In Progress"
                            ? "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                            : "bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                      )}
                    >
                      {task.status}
                    </button>
                    <span className="min-w-[4.25rem] text-right font-mono text-[11px] tabular-nums text-muted">
                      {task.scheduledTime}
                    </span>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </GlassCard>
    </section>
  );
}
