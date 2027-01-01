"use client";

import { useEffect, useState } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { PlannerSubNav } from "@/components/planner/planner-subnav";
import { PlannerTaskList } from "@/components/planner/planner-task-list";
import {
  EMPTY_PLANNER_ADD_VALUES,
  PlannerAddTaskForm,
  defaultPlannerAddValues,
} from "@/components/planner/planner-add-task-form";
import { GlassCard } from "@/components/ui/glass-card";
import { plannerApi } from "@/lib/api";
import { usePlannerTasks } from "@/hooks/use-planner-tasks";

export default function PlannerTodayPage() {
  const { tasks, error, setError, load, cycleStatus, setStatus, editTask, deleteTask } = usePlannerTasks();
  const [draft, setDraft] = useState(EMPTY_PLANNER_ADD_VALUES);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setDraft((prev) => {
      try {
        const raw = window.localStorage.getItem("studyweb_planner_draft_v1");
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<typeof prev>;
          if (parsed && typeof parsed === "object" && (parsed.title || parsed.dueDate || parsed.scheduledTime)) {
            return {
              ...defaultPlannerAddValues(),
              ...(typeof parsed.title === "string" ? { title: parsed.title } : {}),
              ...(typeof parsed.dueDate === "string" && parsed.dueDate ? { dueDate: parsed.dueDate } : {}),
              ...(typeof parsed.scheduledTime === "string" && parsed.scheduledTime
                ? { scheduledTime: parsed.scheduledTime }
                : {}),
            };
          }
        }
      } catch {
        // ignore storage errors
      }
      if (prev.dueDate || prev.scheduledTime) return prev;
      return { ...defaultPlannerAddValues(), title: prev.title };
    });
  }, []);

  const handleDraftChange = (next: typeof draft) => {
    setDraft(next);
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
  const todayProgress =
    tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);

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
      setDraft(defaultPlannerAddValues());
      try {
        window.localStorage.removeItem("studyweb_planner_draft_v1");
      } catch {
        // ignore storage errors
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add task");
    } finally {
      setAdding(false);
    }
  }

  return (
    <PageShell
      inset
      header={
        <TopBar title="Today's plan" subtitle="All tasks scheduled for today" />
      }
    >
      <div className="space-y-4 pb-2">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}
        <GlassCard className="p-4 sm:p-5">
          <PlannerSubNav />
          <div className="mb-4 space-y-3 border-b border-[var(--panel-divider)] pb-4">
            <div>
              <h2 className="text-sm font-medium">All tasks today</h2>
              <p className="mt-0.5 text-xs text-muted">
                {tasks.length} task{tasks.length === 1 ? "" : "s"} · {todayProgress}% complete
              </p>
            </div>
            <PlannerAddTaskForm
              className="w-full"
              value={draft}
              onChange={handleDraftChange}
              onSubmit={() => void addTask()}
              disabled={adding}
            />
          </div>
          <PlannerTaskList
            tasks={tasks}
            emptyMessage="No tasks for today. Add one above to get started."
            onCycleStatus={(t) => void cycleStatus(t)}
            onSetStatus={(t, next) => void setStatus(t, next)}
            onEdit={(t, title) => editTask(t, title)}
            onDelete={(t) => deleteTask(t)}
          />
        </GlassCard>
      </div>
    </PageShell>
  );
}
