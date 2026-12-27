"use client";

import Link from "next/link";
import { LogOut, MoreVertical, Trash2, Users } from "lucide-react";
import { useRef, useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { PortalPopover } from "@/components/ui/portal-popover";
import type { StudyGroupRecord } from "@/lib/api";

type GroupListCardProps = {
  group: StudyGroupRecord;
  onDelete: (group: StudyGroupRecord) => void;
  deleting?: boolean;
};

export function GroupListCard({ group, onDelete, deleting }: GroupListCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const progress = group.progress ?? 0;
  const isAdmin = group.role === "admin";
  const onlineCount = group.onlineCount ?? 0;
  const challengeCount = group.activeChallengeCount ?? 0;

  return (
    <GlassCard interactive className="relative h-full p-5">
      <div className="absolute right-2.5 top-2.5 z-20 sm:right-3 sm:top-3">
        <button
          ref={buttonRef}
          type="button"
          aria-label="Group options"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          disabled={deleting}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        <PortalPopover
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          anchorRef={buttonRef}
          align="end"
          minWidth={160}
          ariaLabel="Group actions"
          className="p-1"
        >
          <button
            type="button"
            role="menuitem"
            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-600 hover:bg-red-500/10 sm:min-h-8 dark:text-red-400"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen(false);
              onDelete(group);
            }}
          >
            {isAdmin ? (
              <Trash2 className="h-3.5 w-3.5" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            {isAdmin ? "Delete group" : "Leave group"}
          </button>
        </PortalPopover>
      </div>

      <Link href={`/groups/${group._id}`} prefetch={false} className="block pr-8">
        <div className="flex items-start gap-3.5">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
            <Users className="h-5 w-5" />
            {onlineCount > 0 || group.sessionStatus === "running" ? (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--surface-solid)]"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-foreground">
                {group.name}
              </h3>
              {group.sessionStatus === "running" ? (
                <span className="shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  · Live sprint
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-muted">
              {onlineCount > 0 ? (
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {onlineCount} online
                </span>
              ) : group.isActive ? (
                "Active"
              ) : (
                "Quiet"
              )}
              {challengeCount > 0 ? ` · ${challengeCount} challenge${challengeCount === 1 ? "" : "s"}` : ""}
              {isAdmin ? " · Admin" : ""}
              {" · "}
              <span className="font-mono tabular-nums">{group.members}</span> member
              {group.members === 1 ? "" : "s"}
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
