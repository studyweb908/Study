"use client";

import { useRef, useState } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoldToCompleteButton } from "@/components/ui/hold-to-complete-button";
import { Input } from "@/components/ui/input";
import { MobileActionSheet, type MobileActionSheetItem } from "@/components/ui/mobile-action-sheet";
import { PortalPopover } from "@/components/ui/portal-popover";
import { resolveHoldCommitStatus } from "@/lib/phase1-motion";
import type { PlannerTaskRecord } from "@/lib/api";
import { cn } from "@/lib/utils";
import { statusVariant, formatTaskSchedule } from "@/components/planner/planner-utils";

type PlannerTaskListProps = {
  tasks: PlannerTaskRecord[];
  emptyMessage: string;
  onCycleStatus: (task: PlannerTaskRecord) => void;
  onSetStatus?: (
    task: PlannerTaskRecord,
    next: PlannerTaskRecord["status"]
  ) => void | Promise<void>;
  onEdit?: (task: PlannerTaskRecord, title: string) => void | Promise<void>;
  onDelete?: (task: PlannerTaskRecord) => void | Promise<void>;
};

function TaskMenu({
  taskTitle,
  onEdit,
  onDelete,
  disabled,
}: {
  taskTitle: string;
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const closeMenu = () => {
    setOpen(false);
    setConfirming(false);
  };

  const sheetItems: MobileActionSheetItem[] = [
    {
      id: "rename",
      label: "Rename task",
      icon: Pencil,
      onSelect: onEdit,
    },
    {
      id: "delete",
      label: "Delete task",
      icon: Trash2,
      tone: "danger",
      onSelect: onDelete,
    },
  ];

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Task options"
        aria-expanded={open || mobileSheetOpen}
        aria-haspopup="menu"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (typeof window !== "undefined" && window.innerWidth < 640) {
            setMobileSheetOpen(true);
            return;
          }
          if (open) {
            closeMenu();
          } else {
            setConfirming(false);
            setOpen(true);
          }
        }}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground disabled:opacity-50 sm:h-8 sm:w-8"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      <PortalPopover
        open={open}
        onClose={closeMenu}
        anchorRef={buttonRef}
        align="end"
        minWidth={168}
        ariaLabel="Task actions"
        className="p-1"
      >
        <button
          type="button"
          role="menuitem"
          className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-foreground sm:min-h-8"
          onClick={() => {
            closeMenu();
            onEdit();
          }}
        >
          <Pencil className="h-3.5 w-3.5 text-muted" />
          Rename
        </button>
        <button
          type="button"
          role="menuitem"
          className={cn(
            "dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs sm:min-h-8",
            confirming
              ? "bg-red-500/15 font-medium text-red-600 dark:text-red-400"
              : "text-red-600 hover:bg-red-500/10 dark:text-red-400"
          )}
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            closeMenu();
            onDelete();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {confirming ? "Confirm delete" : "Delete"}
        </button>
      </PortalPopover>
      <MobileActionSheet
        open={mobileSheetOpen}
        title={taskTitle}
        subtitle="Task actions"
        items={sheetItems}
        onClose={() => setMobileSheetOpen(false)}
        testId="planner-task-action-sheet"
      />
    </div>
  );
}

export function PlannerTaskList({
  tasks,
  emptyMessage,
  onCycleStatus,
  onSetStatus,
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
                  className="h-11 min-w-0 flex-1 text-base sm:h-8 sm:min-w-[10rem] sm:text-sm"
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
                    className="h-11 shrink-0 px-3 sm:h-8"
                    disabled={busyId === task._id || !editTitle.trim()}
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-11 shrink-0 px-3 sm:h-8"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <HoldToCompleteButton
                  status={task.status}
                  taskTitle={task.title}
                  disabled={busyId === task._id}
                  className="-ml-1 sm:ml-0"
                  onHoldComplete={() => {
                    if (onSetStatus) {
                      return onSetStatus(task, resolveHoldCommitStatus(task.status));
                    }
                    onCycleStatus(task);
                  }}
                  onQuickTap={() => onCycleStatus(task)}
                />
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
                    className="inline-flex min-h-11 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 sm:min-h-0"
                    onClick={() => onCycleStatus(task)}
                  >
                    <Badge variant={statusVariant[task.status]}>{task.status}</Badge>
                  </button>
                  {onEdit || onDelete ? (
                    <TaskMenu
                      taskTitle={task.title}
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
