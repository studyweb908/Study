"use client";

import Link from "next/link";
import { MoreVertical, Trash2, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import type { StudyGroupRecord } from "@/lib/api";
import { cn } from "@/lib/utils";

type GroupListCardProps = {
  group: StudyGroupRecord;
  onDelete: (group: StudyGroupRecord) => void;
  deleting?: boolean;
};

export function GroupListCard({ group, onDelete, deleting }: GroupListCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const progress = group.progress ?? 0;
  const isAdmin = group.role === "admin";

  useEffect(() => {
    if (!menuOpen) {
      setConfirming(false);
      return;
    }
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  return (
    <GlassCard interactive className="relative h-full p-5">
      <div ref={menuRef} className="absolute right-2.5 top-2.5 z-20 sm:right-3 sm:top-3">
        <button
          type="button"
          aria-label="Group options"
          disabled={deleting}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((o) => !o);
          }}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        {menuOpen ? (
          <div className="absolute right-0 top-full mt-1.5 min-w-[10.5rem] overflow-hidden rounded-xl border border-[var(--dropdown-border)] bg-[var(--dropdown-bg)] py-1 shadow-xl backdrop-blur-xl">
            <button
              type="button"
              className={cn(
                "flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs transition sm:min-h-0",
                confirming
                  ? "bg-red-500/15 font-medium text-red-600 dark:text-red-400"
                  : "text-red-600 hover:bg-red-500/10 dark:text-red-400"
              )}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                setMenuOpen(false);
                setConfirming(false);
                onDelete(group);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirming
                ? isAdmin
                  ? "Confirm delete"
                  : "Confirm leave"
                : isAdmin
                  ? "Delete group"
                  : "Leave group"}
            </button>
          </div>
        ) : null}
      </div>

      <Link href={`/groups/${group._id}`} prefetch={false} className="block pr-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-foreground">{group.name}</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              {group.isActive ? "Active" : "Quiet"}
              {isAdmin ? " · Admin" : ""}
              {" · "}
              {group.members} member{group.members === 1 ? "" : "s"}
              {(group.tasksTotal ?? 0) > 0
                ? ` · ${group.tasksDone ?? 0}/${group.tasksTotal} tasks`
                : ""}
            </p>
            {group.description?.trim() ? (
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                {group.description}
              </p>
            ) : null}

            <div className="mt-3.5">
              <div className="mb-1.5 flex justify-between text-[11px] text-muted">
                <span>Progress</span>
                <span className="font-mono tabular-nums text-foreground">{progress}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                  style={{ width: `${Math.min(100, progress)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </Link>
    </GlassCard>
  );
}

export function GroupListSection({
  title,
  subtitle,
  groups,
  onDelete,
  deletingId,
  emptyMessage,
}: {
  title: string;
  subtitle?: string;
  groups: StudyGroupRecord[];
  onDelete: (group: StudyGroupRecord) => void;
  deletingId?: string | null;
  emptyMessage?: string;
}) {
  if (groups.length === 0 && !emptyMessage) return null;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-muted">{emptyMessage}</p>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <GroupListCard
              key={g._id}
              group={g}
              onDelete={onDelete}
              deleting={deletingId === g._id}
            />
          ))}
        </div>
      )}
    </section>
  );
}
