"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Award, CheckCircle2 } from "lucide-react";
import { computeDailyGoalProgress } from "@/lib/dashboard-calendar";
import { cn } from "@/lib/utils";

type DailyGoalProgressBarProps = {
  doneCount: number;
  totalCount: number;
  label?: string;
  className?: string;
};

/**
 * Animated daily study goal progress bar with ease-out horizontal fill,
 * paired live fraction counter, and reactive trailing reward badge pulse
 * inspired by Shots 1957144768.
 */
export function DailyGoalProgressBar({
  doneCount,
  totalCount,
  label = "Daily study goal",
  className,
}: DailyGoalProgressBarProps) {
  const prefersReduced = useReducedMotion();
  const goal = computeDailyGoalProgress(doneCount, totalCount);
  const prevDoneRef = useRef(goal.doneCount);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    if (goal.doneCount > prevDoneRef.current) {
      setPulseKey((k) => k + 1);
    }
    prevDoneRef.current = goal.doneCount;
  }, [goal.doneCount]);

  return (
    <div className={cn("space-y-1.5", className)} data-testid="daily-goal-progress">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-muted">{label}</span>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <motion.span
            key={`count-${goal.doneCount}-${goal.totalCount}`}
            initial={prefersReduced ? false : { scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "font-semibold",
              goal.isComplete
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-foreground"
            )}
          >
            {goal.doneCount}/{goal.totalCount}
          </motion.span>
          <span className="text-muted">· {goal.percent}%</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.percent}
          className="relative h-2 flex-1 overflow-hidden rounded-full bg-[var(--panel-subtle)]"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: goal.percent / 100 }}
            transition={{
              duration: prefersReduced ? 0 : 0.48,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn(
              "h-full w-full origin-left rounded-full transition-colors duration-300",
              goal.isComplete
                ? "bg-emerald-500 dark:bg-emerald-400"
                : "bg-[var(--primary)]"
            )}
          />
          {!prefersReduced && pulseKey > 0 && goal.percent > 0 ? (
            <motion.span
              key={`shimmer-${pulseKey}`}
              aria-hidden="true"
              initial={{ x: "-100%", opacity: 0.65 }}
              animate={{ x: "220%", opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            />
          ) : null}
        </div>

        <motion.span
          key={`badge-${pulseKey}-${goal.isComplete ? "done" : "prog"}`}
          initial={
            prefersReduced || pulseKey === 0
              ? false
              : { scale: 0.88, opacity: 0.85 }
          }
          animate={
            prefersReduced || pulseKey === 0
              ? { scale: 1, opacity: 1 }
              : { scale: [1, 1.18, 1], opacity: 1 }
          }
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          title={
            goal.isComplete
              ? "Daily study goal completed"
              : `${goal.doneCount} of ${goal.totalCount} completed`
          }
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors",
            goal.isComplete
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 shadow-xs dark:text-emerald-300"
              : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
          )}
        >
          {goal.isComplete ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Award className="h-3.5 w-3.5" />
          )}
        </motion.span>
      </div>
    </div>
  );
}
