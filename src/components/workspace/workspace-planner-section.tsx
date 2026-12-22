/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/set-state-in-effect */
"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Textarea } from "@/components/ui/input";
import { formatShortDate } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspacePlannerTask,
  WorkspaceTaskPriority,
  WorkspaceTaskStatus,
} from "@/lib/workspace-types";

type PlannerView = "daily" | "weekly" | "upcoming" | "completed" | "all";

const PRIORITY_BADGE: Record<WorkspaceTaskPriority, string> = {
  High: "bg-red-500/15 text-red-700 dark:text-red-300",
  Medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  Low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

export function WorkspacePlannerSection({
  workspaceId,
  tasks,
  onWorkspaceMutated,
}: {
  workspaceId: string;
  tasks: WorkspacePlannerTask[];
  onWorkspaceMutated: () => Promise<void>;
}) {
  const { todayIso, weekEndIso } = useMemo(() => {
    const t = new Date().toISOString().slice(0, 10);
    const w = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    return { todayIso: t, weekEndIso: w };
  }, []);

  const [view, setView] = useState<PlannerView>("upcoming");
  const [formOpen, setFormOpen] = useState(tasks.length === 0);
  const [editingTask, setEditingTask] = useState<WorkspacePlannerTask | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduledTime, setScheduledTime] = useState("10:00 AM");
  const [priority, setPriority] = useState<WorkspaceTaskPriority>("Medium");
  const [status, setStatus] = useState<WorkspaceTaskStatus>("To Do");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<WorkspacePlannerTask | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setDueDate(todayIso);
    setScheduledTime("10:00 AM");
    setPriority("Medium");
    setStatus("To Do");
    setError("");
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (task: WorkspacePlannerTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || "");
    setDueDate((task.dueDate || todayIso).slice(0, 10));
    setScheduledTime(task.scheduledTime || "10:00 AM");
    setPriority(task.priority);
    setStatus(task.status);
    setError("");
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Enter a task title.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editingTask) {
        await workspacesApi.updateTask(workspaceId, editingTask.id, {
          title: title.trim(),
          description: description.trim(),
          dueDate,
          scheduledTime: scheduledTime.trim() || "09:00 AM",
          priority,
          status,
        });
      } else {
        await workspacesApi.createTask(workspaceId, {
          title: title.trim(),
          description: description.trim(),
          dueDate,
          scheduledTime: scheduledTime.trim() || "09:00 AM",
          priority,
          status,
        });
      }
      await onWorkspaceMutated();
      resetForm();
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId: string, nextStatus: WorkspaceTaskStatus) => {
    try {
      await workspacesApi.updateTask(workspaceId, taskId, { status: nextStatus });
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status");
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteTask(workspaceId, confirmDelete.id);
      setConfirmDelete(null);
      await onWorkspaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete task");
    } finally {
      setDeleting(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        const d = (t.dueDate || "").slice(0, 10);
        if (view === "completed") return t.status === "Completed";
        if (view === "upcoming") return t.status !== "Completed";
        if (view === "daily") return t.status !== "Completed" && (!d || d <= todayIso);
        if (view === "weekly") return t.status !== "Completed" && (!d || d <= weekEndIso);
        return true;
      })
      .sort((a, b) => (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99"));
  }, [tasks, view, todayIso, weekEndIso]);

  const completedCount = tasks.filter((t) => t.status === "Completed").length;
  const overdueCount = tasks.filter(
    (t) => t.status !== "Completed" && t.dueDate && t.dueDate.slice(0, 10) < todayIso
  ).length;

  return (
    <div className="space-y-4">
      <GlassCard>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">Workspace Study Planner</h2>
            <p className="text-xs text-muted">
              {completedCount} of {tasks.length} tasks completed
              {overdueCount > 0 ? ` · ${overdueCount} overdue` : ""}
            </p>
          </div>
          <Button type="button" size="sm" onClick={openCreateForm} className="h-10 w-full sm:h-8 sm:w-auto">
            <Plus className="h-3.5 w-3.5" /> Add Task
          </Button>
        </div>

        {/* View Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--panel-divider)] pt-3">
          {(
            [
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
              { id: "upcoming", label: "Upcoming" },
              { id: "completed", label: `Completed (${completedCount})` },
              { id: "all", label: `All (${tasks.length})` },
            ] as { id: PlannerView; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`min-h-9 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                view === tab.id
                  ? "bg-foreground text-background"
                  : "bg-[var(--panel-subtle)] text-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Create / Edit Task Form */}
        {formOpen ? (
          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                {editingTask ? "Edit Task" : "New Workspace Task"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="min-h-9 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              <div className="min-[420px]:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted">Task Title</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Review Chapter 3 summary & practice quiz"
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="min-[420px]:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted">
                  Description (optional)
                </label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Notes, page numbers, or study goals..."
                  className="text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Due Date</label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Time</label>
                <Input
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  placeholder="10:00 AM"
                  className="text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as WorkspaceTaskPriority)}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-10 sm:text-sm"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as WorkspaceTaskStatus)}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-10 sm:text-sm"
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            {error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : null}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="h-10 w-full sm:h-8 sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving} className="h-10 w-full sm:h-8 sm:w-auto">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {editingTask ? "Update Task" : "Save Task"}
              </Button>
            </div>
          </form>
        ) : null}
      </GlassCard>

      {/* Tasks List */}
      <GlassCard>
        {filteredTasks.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
            <CalendarDays className="h-8 w-8 text-muted" />
            <p className="mt-3 text-sm font-semibold text-foreground">No tasks in this view</p>
            <p className="mt-1 text-xs text-muted">
              Add study milestones specific to this workspace to track completion.
            </p>
            <Button type="button" size="sm" variant="outline" className="mt-4" onClick={openCreateForm}>
              <Plus className="h-3.5 w-3.5" /> Create Task
            </Button>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filteredTasks.map((task) => {
              const dueDay = (task.dueDate || "").slice(0, 10);
              const isOverdue = Boolean(
                task.status !== "Completed" && dueDay && dueDay < todayIso
              );
              return (
                <li
                  key={task.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-3.5 transition ${
                    isOverdue
                      ? "border-red-500/35 bg-red-500/5"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      aria-label={
                        task.status === "Completed" ? "Reopen task" : "Mark task completed"
                      }
                      onClick={() =>
                        void handleStatusChange(
                          task.id,
                          task.status === "Completed" ? "To Do" : "Completed"
                        )
                      }
                      className="-ml-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--panel-hover)] sm:ml-0 sm:mt-0 sm:h-7 sm:w-7"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                          task.status === "Completed"
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-transparent"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`break-words [overflow-wrap:anywhere] text-sm font-semibold ${
                            task.status === "Completed"
                              ? "text-muted line-through"
                              : "text-foreground"
                          }`}
                        >
                          {task.title}
                        </p>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE[task.priority]}`}
                        >
                          {task.priority}
                        </span>
                        {isOverdue ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                            <AlertTriangle className="h-3 w-3" /> Overdue
                          </span>
                        ) : null}
                      </div>
                      {task.description ? (
                        <p className="mt-1 break-words [overflow-wrap:anywhere] text-xs text-muted">{task.description}</p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {task.dueDate ? formatShortDate(task.dueDate) : "No due date"}
                        </span>
                        {task.scheduledTime ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {task.scheduledTime}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
                    <select
                      aria-label={`Change status for ${task.title}`}
                      value={task.status}
                      onChange={(e) =>
                        void handleStatusChange(task.id, e.target.value as WorkspaceTaskStatus)
                      }
                      className="h-10 flex-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 text-base text-foreground sm:h-8 sm:flex-none sm:rounded-lg sm:px-2 sm:text-xs"
                    >
                      <option value="To Do">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => openEditForm(task)}
                      aria-label={`Edit ${task.title}`}
                      title="Edit task"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8 sm:rounded-lg"
                    >
                      <Edit3 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(task)}
                      aria-label={`Delete ${task.title}`}
                      title="Delete task"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-[var(--panel-hover)] hover:text-red-600 dark:hover:text-red-400 sm:h-8 sm:w-8 sm:rounded-lg"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      {/* Delete Task Confirmation */}
      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">Delete task?</h3>
            <p className="mt-1.5 break-words text-sm text-muted">
              &ldquo;{confirmDelete.title}&rdquo; will be removed from this workspace&apos;s planner.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
                className="h-11 w-full sm:h-9 sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="h-11 w-full sm:h-9 sm:w-auto"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
