"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer, Users } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import {
  computeLiveSessionRemainingSeconds,
  type GroupLiveSession,
  type GroupLiveSessionMode,
  type GroupSessionAction,
} from "@/lib/group-room";
import type { GroupMember } from "@/lib/api";
import { cn } from "@/lib/utils";

export type StreamConnectionState = "connecting" | "live" | "reconnecting";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LiveRoomFocusBar({
  session,
  clockOffsetMs,
  streamStatus,
  currentUserId,
  members,
  pendingAction,
  onAction,
}: {
  session: GroupLiveSession;
  clockOffsetMs: number;
  streamStatus: StreamConnectionState;
  currentUserId?: string;
  members: GroupMember[];
  pendingAction: string | null;
  onAction: (
    action: GroupSessionAction,
    opts?: { mode?: GroupLiveSessionMode; durationMinutes?: number }
  ) => void;
}) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (session.status !== "running") return;
    const id = window.setInterval(() => {
      setTick((n) => n + 1);
    }, 500);
    return () => window.clearInterval(id);
  }, [session.status, session.targetEndMs]);

  const remainingSeconds = computeLiveSessionRemainingSeconds(
    session,
    Date.now() + clockOffsetMs
  );
  const isJoined = Boolean(
    currentUserId && session.participantIds.includes(currentUserId)
  );
  const participantNames = session.participantIds
    .map((id) => members.find((m) => m.userId === id)?.name?.split(" ")[0])
    .filter((name): name is string => Boolean(name));

  const isRunning = session.status === "running";
  const isPaused = session.status === "paused";
  const isIdle = session.status === "idle";
  const isBusy = pendingAction !== null;

  const statusText =
    streamStatus === "live"
      ? "Live sync"
      : streamStatus === "connecting"
        ? "Connecting"
        : "Auto-sync";

  return (
    <GlassCard
      data-testid="live-room-focus-bar"
      className="px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
              isRunning && session.mode === "focus"
                ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : isRunning && session.mode === "break"
                  ? "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                  : isPaused
                    ? "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground"
            )}
          >
            <Timer className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                {session.mode === "break" ? "Break Window" : "Shared Focus Sprint"}
              </p>
              <span className="text-xs text-muted">·</span>
              <span
                data-testid="live-sync-status"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    streamStatus === "live"
                      ? "bg-emerald-500"
                      : streamStatus === "connecting"
                        ? "bg-amber-500"
                        : "bg-amber-500"
                  )}
                />
                {statusText}
              </span>
            </div>

            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
              {isRunning || isPaused ? (
                <>
                  <span>
                    {isPaused ? "Paused" : "Active"}
                    {session.startedByName ? ` by ${session.startedByName}` : ""}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Users className="h-3.5 w-3.5" />
                    {session.participantIds.length} in sprint
                    {participantNames.length > 0
                      ? ` (${participantNames.slice(0, 3).join(", ")}${
                          participantNames.length > 3
                            ? ` +${participantNames.length - 3}`
                            : ""
                        })`
                      : ""}
                  </span>
                </>
              ) : (
                <span>
                  Start a synchronized timer so everyone in the room studies on one clock.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div
              data-testid="live-sprint-clock"
              className="font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-[1.75rem]"
            >
              {formatClock(remainingSeconds)}
            </div>

            {isIdle ? (
              <div
                role="group"
                aria-label="Sprint preset"
                className="inline-flex flex-wrap items-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5 text-xs"
              >
                {[
                  { label: "25m Focus", mode: "focus" as const, mins: 25 },
                  { label: "45m Deep", mode: "focus" as const, mins: 45 },
                  { label: "5m Break", mode: "break" as const, mins: 5 },
                ].map((preset) => {
                  const active =
                    session.mode === preset.mode &&
                    session.durationMinutes === preset.mins;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onAction("switch_mode", {
                          mode: preset.mode,
                          durationMinutes: preset.mins,
                        })
                      }
                      className={cn(
                        "min-h-11 rounded-lg px-2.5 py-1 font-medium transition sm:min-h-8",
                        active
                          ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isIdle ? (
              <Button
                type="button"
                size="sm"
                data-testid="start-sprint-btn"
                disabled={isBusy}
                onClick={() =>
                  onAction("start", {
                    mode: session.mode,
                    durationMinutes: session.durationMinutes,
                  })
                }
                className="h-11 px-4 sm:h-9"
              >
                <Play className="h-3.5 w-3.5" />
                Start Sprint
              </Button>
            ) : null}

            {isRunning ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={isJoined ? "outline" : "default"}
                  data-testid={isJoined ? "leave-sprint-btn" : "join-sprint-btn"}
                  disabled={isBusy}
                  onClick={() => onAction(isJoined ? "leave" : "join")}
                  className="h-11 px-3.5 sm:h-9"
                >
                  {isJoined ? "Step Out" : "Join Sprint"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="pause-sprint-btn"
                  disabled={isBusy}
                  onClick={() => onAction("pause")}
                  className="h-11 px-3 sm:h-9"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  data-testid="reset-sprint-btn"
                  disabled={isBusy}
                  onClick={() => onAction("reset")}
                  className="h-11 px-3 text-muted hover:text-foreground sm:h-9 sm:px-2.5"
                  aria-label="Reset sprint timer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : null}

            {isPaused ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  data-testid="resume-sprint-btn"
                  disabled={isBusy}
                  onClick={() => onAction("resume")}
                  className="h-11 px-4 sm:h-9"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="reset-sprint-btn"
                  disabled={isBusy}
                  onClick={() => onAction("reset")}
                  className="h-11 px-3 sm:h-9"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
