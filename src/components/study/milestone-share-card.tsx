"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Clock3,
  Flame,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { authApi } from "@/lib/api";
import { formatStudyDuration } from "@/lib/dashboard-calendar";
import {
  buildMilestoneShareText,
  computeBonusGoalMinutes,
} from "@/lib/study-engagement";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MilestoneShareCardProps = {
  sessionTitle: string;
  xpEarned: number;
  bestCombo?: number;
  accuracyPercent?: number;
  nextActionLabel: string;
  nextActionHref?: string;
  onNextAction?: () => void;
  secondaryActionLabel?: string;
  secondaryActionHref?: string;
  className?: string;
  testId?: string;
};

const CONFETTI_PIECES = [
  { x: -72, y: -38, rot: -35, color: "bg-emerald-500" },
  { x: -48, y: -56, rot: 25, color: "bg-amber-400" },
  { x: -18, y: -64, rot: -20, color: "bg-sky-500" },
  { x: 22, y: -62, rot: 40, color: "bg-rose-500" },
  { x: 54, y: -52, rot: -28, color: "bg-violet-500" },
  { x: 76, y: -34, rot: 32, color: "bg-amber-500" },
  { x: -62, y: -12, rot: 18, color: "bg-sky-400" },
  { x: 64, y: -14, rot: -16, color: "bg-emerald-400" },
] as const;

/**
 * CapWords-inspired Milestone Celebration & Next-Loop Hook (`21ar/open-ui Shots 1984411091`).
 * Pairs one-shot GPU-composited confetti + 1-tap share card with a frictionless next-study loop
 * and bonus goal stretch CTA to keep students engaged inside StudyWeb longer.
 */
export function MilestoneShareCard({
  sessionTitle,
  xpEarned,
  bestCombo = 0,
  accuracyPercent,
  nextActionLabel,
  nextActionHref,
  onNextAction,
  secondaryActionLabel,
  secondaryActionHref,
  className,
  testId = "milestone-share-card",
}: MilestoneShareCardProps) {
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const {
    todayKey,
    todaySeconds,
    goalMinutes,
    goalCompletedToday,
    flushStudyTime,
    handleGoalUpdated,
  } = useStudyTime();

  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">("idle");
  const [extendingGoal, setExtendingGoal] = useState(false);
  const [goalExtendedTo, setGoalExtendedTo] = useState<number | null>(null);

  const streakDays = (user?.preferences?.streakCompletedDates ?? []).length;
  const studiedMins = Math.max(0, Math.round(todaySeconds / 60));

  async function handleShare() {
    const shareText = buildMilestoneShareText({
      sessionTitle,
      xpEarned,
      streakDays,
      bestCombo,
      accuracyPercent,
      studiedMinutesToday: studiedMins,
    });

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `StudyWeb Milestone · ${sessionTitle}`,
          text: shareText,
          url: window.location.origin,
        });
        setShareState("shared");
        setTimeout(() => setShareState("idle"), 2400);
        return;
      }
    } catch {
      // Fallback cleanly to clipboard if Web Share was canceled or unsupported
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setShareState("copied");
        setTimeout(() => setShareState("idle"), 2400);
      }
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  }

  async function handleStretchGoal() {
    if (extendingGoal) return;
    const nextTarget = computeBonusGoalMinutes(goalMinutes, 10);
    setExtendingGoal(true);
    try {
      await flushStudyTime();
      const res = await authApi.updateProfile({
        preferences: { dailyStudyGoalMinutes: nextTarget },
        ...(todayKey ? { clientDateKey: todayKey } : {}),
      });
      await handleGoalUpdated(res.user, res.goalNewlyCompleted);
      setGoalExtendedTo(nextTarget);
    } catch {
      // Keep non-blocking
    } finally {
      setExtendingGoal(false);
    }
  }

  return (
    <div
      data-testid={testId}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 shadow-xs sm:p-4",
        className
      )}
    >
      {/* One-shot CapWords-style confetti burst (GPU transform + opacity, zero idle loop) */}
      {!prefersReduced ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2"
        >
          {CONFETTI_PIECES.map((piece, idx) => (
            <motion.span
              key={idx}
              initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.5, rotate: 0 }}
              animate={{
                opacity: [0.95, 1, 0],
                x: piece.x,
                y: piece.y,
                scale: [0.6, 1.1, 0.7],
                rotate: piece.rot,
              }}
              transition={{
                duration: 1.05,
                delay: idx * 0.025,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={cn("absolute h-2 w-1.5 rounded-xs", piece.color)}
            />
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
            Session Milestone
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-foreground sm:text-sm">
            Keep your recall streak rolling
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid={`${testId}-share-button`}
          onClick={() => void handleShare()}
          className="h-8 gap-1.5 rounded-xl px-3 text-xs"
        >
          {shareState === "copied" || shareState === "shared" ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {shareState === "shared" ? "Shared!" : "Copied!"}
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              Share recap
            </>
          )}
        </Button>
      </div>

      {/* Stat Chips */}
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono font-semibold tabular-nums text-amber-800 dark:text-amber-300">
          <Trophy className="h-3 w-3" aria-hidden="true" />
          +{xpEarned} XP
        </span>
        {bestCombo >= 2 ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
            <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
            {bestCombo}x combo
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1 font-mono font-medium tabular-nums text-foreground">
          <Flame className="h-3 w-3 text-orange-500" aria-hidden="true" />
          {Math.max(1, streakDays)}d streak
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1 font-mono font-medium tabular-nums text-muted">
          <Clock3 className="h-3 w-3" aria-hidden="true" />
          {formatStudyDuration(todaySeconds)} today
        </span>
      </div>

      {/* Next-Loop Retention Bar */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--panel-divider)] pt-3">
        {nextActionHref ? (
          <Button asChild size="sm" className="h-9 flex-1 gap-1.5 rounded-xl text-xs sm:flex-none">
            <Link href={nextActionHref} prefetch={false}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {nextActionLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        ) : onNextAction ? (
          <Button
            type="button"
            size="sm"
            onClick={onNextAction}
            className="h-9 flex-1 gap-1.5 rounded-xl text-xs sm:flex-none"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {nextActionLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : null}

        {secondaryActionHref && secondaryActionLabel ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-9 rounded-xl text-xs"
          >
            <Link href={secondaryActionHref} prefetch={false}>
              {secondaryActionLabel}
            </Link>
          </Button>
        ) : null}

        {goalCompletedToday && goalExtendedTo === null ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={extendingGoal}
            data-testid={`${testId}-bonus-goal`}
            onClick={() => void handleStretchGoal()}
            className="h-9 rounded-xl px-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
          >
            +10m bonus focus
          </Button>
        ) : goalExtendedTo !== null ? (
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            Goal raised to {goalExtendedTo}m!
          </span>
        ) : null}
      </div>
    </div>
  );
}
