"use client";

import type { GroupPresenceStatus, GroupRoomPresenceEntry } from "@/lib/api";
import type { StreamConnectionState } from "@/components/groups/live-room-focus-bar";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function presenceLabel(status: GroupPresenceStatus): string {
  if (status === "in_quiz") return "In Quiz";
  if (status === "studying") return "Studying";
  if (status === "break") return "Break";
  return "Online";
}

function presenceDotClass(status: GroupPresenceStatus): string {
  if (status === "in_quiz") return "bg-amber-500";
  if (status === "studying") return "bg-emerald-500";
  if (status === "break") return "bg-sky-500";
  return "bg-emerald-500/80";
}

export function RoomPresenceBar({
  presence,
  currentUserId,
  streamStatus,
}: {
  presence: GroupRoomPresenceEntry[];
  currentUserId?: string;
  streamStatus: StreamConnectionState;
}) {
  return (
    <div
      data-testid="room-presence-bar"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 px-3.5 py-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] tabular-nums text-muted">
          {presence.length} in room
        </span>

        {presence.length === 0 ? (
          <span className="text-muted">Checking room presence…</span>
        ) : (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {presence.map((entry) => {
              const isMe = entry.userId === currentUserId;
              return (
                <li
                  key={entry.userId}
                  data-testid={`presence-entry-${entry.userId}`}
                  className="flex items-center gap-2"
                >
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-[10px] font-semibold text-foreground">
                    {initials(entry.userName)}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-[var(--surface-solid)]",
                        presenceDotClass(entry.status)
                      )}
                    />
                  </span>
                  <span className="font-medium text-foreground">
                    {isMe ? `${entry.userName} (You)` : entry.userName}
                  </span>
                  <span className="text-muted">·</span>
                  <span
                    data-testid={isMe ? "my-presence-status" : undefined}
                    className={cn(
                      "font-medium",
                      entry.status === "studying"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : entry.status === "in_quiz"
                          ? "text-amber-700 dark:text-amber-300"
                          : entry.status === "break"
                            ? "text-sky-700 dark:text-sky-300"
                            : "text-muted"
                    )}
                  >
                    {presenceLabel(entry.status)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <span className="hidden text-[11px] text-muted sm:inline">
        {streamStatus === "live"
          ? "Real-time updates active"
          : "Syncing room state…"}
      </span>
    </div>
  );
}
