"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Clock3, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlannerTaskRecord } from "@/lib/api";
import { cn } from "@/lib/utils";
import { statusVariant, formatTaskSchedule } from "@/components/planner/planner-utils";

type PlannerTaskListProps = {
  tasks: PlannerTaskRecord[];
  emptyMessage: string;
  onCycleStatus: (task: PlannerTaskRecord) => void;
  onEdit?: (task: PlannerTaskRecord, title: string) => void | Promise<void>;
  onDelete?: (task: PlannerTaskRecord) => void | Promise<void>;
};

function TaskStatusIcon({ status }: { status: PlannerTaskRecord["status"] }) {
  if (status === "Done") {
    return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
  }
  if (status === "In Progress") {
    return <Clock3 className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
  }
  return <Circle className="h-4 w-4 text-muted" />;
}

function TaskMenu({
  onEdit,
  onDelete,
  disabled,
}: {
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirming(false);
      return;
    }
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Task options"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground disabled:opacity-50 sm:h-8 sm:w-8"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-30 mt-1.5 min-w-[10.5rem] overflow-hidden rounded-xl border border-[var(--dropdown-border)] bg-[var(--dropdown-bg)] py-1 shadow-xl backdrop-blur-xl">
          <button
            type="button"
            className="flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-0"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
          >
            <Pencil className="h-3.5 w-3.5 text-muted" />
            Rename
          </button>
          <button
            type="button"
            className={cn(
              "flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs transition sm:min-h-0",
              confirming
                ? "bg-red-500/15 font-medium text-red-600 dark:text-red-400"
                : "text-red-600 hover:bg-red-500/10 dark:text-red-400"
            )}
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              setOpen(false);
              setConfirming(false);
              onDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirming ? "Confirm delete" : "Delete"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function PlannerTaskList({
  tasks,
  emptyMessage,
  onCycleStatus,
  onEdit,
  onDelete,
}: PlannerTaskListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  if (tasks.length === 0) {
    return <p className="py-7 text-center text-sm text-muted">{emptyMessage}</p>;
  }

  async function saveEdit(task: PlannerTaskRecord) {
    const title = editTitle.trim();
    if (!title || !onEdit) {
      setEditingId(null);
      return;
    }
    if (title === task.title) {
      setEditingId(null);
      return;
    }
    setBusyId(task._id);
    try {
      await onEdit(task, title);
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ul className="divide-y divide-[var(--panel-divider)]">
      {tasks.map((task) => {
        const editing = editingId === task._id;
        return (
          <li
            key={task._id}
            className="flex items-center justify-between gap-2.5 py-3 first:pt-0 last:pb-0 sm:gap-3"
          >
            {editing ? (
              <form
                className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveEdit(task);
                }}
              >
                <Input
                  className="h-10 min-w-0 flex-1 text-base sm:h-8 sm:min-w-[10rem] sm:text-sm"
                  value={editTitle}
                  autoFocus
                  disabled={busyId === task._id}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditingId(null);
                  }}
                />
                <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
                  <Button
                    type="submit"
                    size="sm"
                    className="h-10 shrink-0 px-3 sm:h-8"
                    disabled={busyId === task._id || !editTitle.trim()}
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-10 shrink-0 px-3 sm:h-8"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onCycleStatus(task)}
                  aria-label={`Cycle status for ${task.title}`}
                  className="-ml-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--panel-hover)] sm:ml-0 sm:h-8 sm:w-8 sm:rounded-lg"
                >
                  <TaskStatusIcon status={task.status} />
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "line-clamp-2 break-words [overflow-wrap:anywhere] text-sm font-medium text-foreground sm:line-clamp-none sm:truncate",
                      task.status === "Done" && "text-muted line-through"
                    )}
                  >
                    {task.title}
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-muted">
                    {formatTaskSchedule(task)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 sm:min-h-0"
                    onClick={() => onCycleStatus(task)}
                  >
                    <Badge variant={statusVariant[task.status]}>{task.status}</Badge>
                  </button>
                  {onEdit || onDelete ? (
                    <TaskMenu
                      disabled={busyId === task._id}
                      onEdit={() => {
                        setEditingId(task._id);
                        setEditTitle(task.title);
                      }}
                      onDelete={() => {
                        if (!onDelete) return;
                        setBusyId(task._id);
                        void Promise.resolve(onDelete(task)).finally(() => setBusyId(null));
                      }}
                    />
                  ) : null}
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
