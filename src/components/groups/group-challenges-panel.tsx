"use client";

import Link from "next/link";
import { ArrowRight, Plus, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GroupQuizChallenge } from "@/lib/api";
import { rankChallengeSubmissions } from "@/lib/group-room";
import { cn } from "@/lib/utils";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export function GroupChallengesPanel({
  groupId,
  challenges,
  currentUserId,
  isAdmin,
  deletingChallengeId,
  onLaunchChallenge,
  onRequestDeleteChallenge,
}: {
  groupId: string;
  challenges: GroupQuizChallenge[];
  currentUserId?: string;
  isAdmin: boolean;
  deletingChallengeId: string | null;
  onLaunchChallenge: () => void;
  onRequestDeleteChallenge: (challenge: GroupQuizChallenge) => void;
}) {
  if (challenges.length === 0) {
    return (
      <div
        data-testid="challenges-empty-state"
        className="px-4 py-10 text-center"
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
          <Trophy className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-foreground">
          Launch your cohort&apos;s first shared quiz challenge
        </p>
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
          Everyone completes the exact same questions and earns spots on the room leaderboard by score and time.
        </p>
        <Button
          type="button"
          size="sm"
          data-testid="empty-launch-challenge-btn"
          onClick={onLaunchChallenge}
          className="mt-4 h-11 sm:h-9"
        >
          <Plus className="h-3.5 w-3.5" />
          Launch challenge
        </Button>
      </div>
    );
  }

  return (
    <div data-testid="group-challenges-list" className="divide-y divide-[var(--panel-divider)]">
      {challenges.map((challenge) => {
        const ranked = rankChallengeSubmissions(challenge.submissions);
        const myRankIndex = currentUserId
          ? ranked.findIndex((s) => s.userId === currentUserId)
          : -1;
        const mySub = myRankIndex >= 0 ? ranked[myRankIndex] : null;
        const canDelete =
          isAdmin || (currentUserId && challenge.createdByUserId === currentUserId);

        return (
          <div
            key={challenge.id}
            data-testid={`challenge-card-${challenge.id}`}
            className="space-y-3 p-4 sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground sm:text-base">
                  {challenge.title}
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  {challenge.difficulty} · {challenge.questions.length} question
                  {challenge.questions.length === 1 ? "" : "s"} · Launched by{" "}
                  {challenge.createdByName}
                  {mySub ? (
                    <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {" "}
                      · Your best: {mySub.score}% (#{myRankIndex + 1})
                    </span>
                  ) : null}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button asChild size="sm" className="h-11 px-3.5 sm:h-9">
                  <Link
                    href={`/groups/${groupId}/challenge/${challenge.id}`}
                    prefetch={false}
                    data-testid={`take-challenge-${challenge.id}`}
                  >
                    {mySub ? "Retake Challenge" : "Take Challenge"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                {canDelete ? (
                  <button
                    type="button"
                    aria-label={`Delete ${challenge.title}`}
                    data-testid={`delete-challenge-${challenge.id}`}
                    disabled={deletingChallengeId === challenge.id}
                    onClick={() => onRequestDeleteChallenge(challenge)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-500 sm:h-9 sm:w-9"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>

            {ranked.length > 0 ? (
              <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 px-3.5 py-2.5">
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                  Cohort Leaderboard ({ranked.length} attempt
                  {ranked.length === 1 ? "" : "s"})
                </p>
                <ul className="divide-y divide-[var(--panel-divider)] text-xs">
                  {ranked.slice(0, 5).map((sub, idx) => {
                    const isMe = sub.userId === currentUserId;
                    return (
                      <li
                        key={sub.userId}
                        className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "w-5 font-mono font-bold tabular-nums",
                              idx === 0
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted"
                            )}
                          >
                            #{idx + 1}
                          </span>
                          <span
                            className={cn(
                              "truncate font-medium",
                              isMe ? "text-foreground" : "text-foreground/85"
                            )}
                          >
                            {isMe ? `${sub.userName} (You)` : sub.userName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                          <span className="text-muted">
                            {formatDuration(sub.durationSeconds)}
                          </span>
                          <span className="font-semibold text-foreground">
                            {sub.score}%
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-muted">
                No submissions yet — be the first to set the benchmark.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
