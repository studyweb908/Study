"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Sparkles, Trophy, Zap } from "lucide-react";
import { getMomentumTier } from "@/lib/study-momentum";
import { cn } from "@/lib/utils";

type StudyMomentumMeterProps = {
  /** Current position / answered count (1-based or completed count). */
  current: number;
  /** Total items in the active study set or queue. */
  total: number;
  /** Current consecutive positive recall streak (e.g. Known or Correct in a row). */
  streak?: number;
  /** Hide combo pill when host header already renders its own combo badge. */
  hideComboBadge?: boolean;
  /** Live XP earned so far during the current study session. */
  xpEarned?: number;
  /** Optional status hint on trailing edge (e.g., overdue status or % progress). */
  trailingLabel?: string;
  trailingToneClass?: string;
  className?: string;
  testId?: string;
};

/**
 * Tactile adaptive momentum bar inspired by 21ar/open-ui educational patterns:
 * - Duolingo Combo Progress (`Shots 1984572948`): Escalates color tier + springs `Combo xN` badge
 * - Duolingo Quest Fill (`Shots 1957144768`): Fluid progress fill with milestone pulse
 * - Minimalist, GPU-composited (`scaleX` / `opacity`), respects `prefers-reduced-motion`
 */
export function StudyMomentumMeter({
  current,
  total,
  streak = 0,
  hideComboBadge = false,
  xpEarned = 0,
  trailingLabel,
  trailingToneClass,
  className,
  testId = "study-momentum-meter",
}: StudyMomentumMeterProps) {
  const prefersReduced = useReducedMotion();
  const safeTotal = Math.max(1, total);
  const clampedCurrent = Math.max(0, Math.min(safeTotal, current));
  const progressRatio = clampedCurrent / safeTotal;
  const percent = Math.round(progressRatio * 100);
  const tier = getMomentumTier(streak);

  return (
    <div data-testid={testId} className={cn("w-full", className)}>
      {/* Mobile: clean Duolingo / Khan Academy progress track without AI badge clutter */}
      <div className="flex items-center gap-2.5 md:hidden">
        <div
          role="progressbar"
          aria-label="Study session progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--panel-subtle)]"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: Math.max(0.04, progressRatio) }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 320, damping: 30 }
            }
            className={cn(
              "relative h-full w-full origin-left rounded-full transition-colors duration-200",
              streak >= 2
                ? "bg-emerald-600 dark:bg-emerald-500"
                : "bg-[var(--primary)]"
            )}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 top-[2px] h-[2px] rounded-full bg-white/25"
            />
          </motion.div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold tabular-nums">
          {!hideComboBadge && streak >= 2 ? (
            <span
              data-testid={`${testId}-combo`}
              className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
            >
              <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
              {streak}x
            </span>
          ) : null}
          {xpEarned > 0 ? (
            <span
              data-testid={`${testId}-xp`}
              className="text-[11px] font-semibold text-foreground"
            >
              +{xpEarned} XP
            </span>
          ) : null}
          <span className={cn("text-[11px]", trailingToneClass || "text-muted")}>
            {trailingLabel ?? `${clampedCurrent}/${safeTotal}`}
          </span>
        </div>
      </div>

      {/* Desktop: preserved adaptive meter (>= md) */}
      <div className="hidden w-full space-y-1.5 md:block">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {!hideComboBadge && streak >= 2 ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={`combo-pill-${streak}`}
                  data-testid={`${testId}-desktop-combo`}
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.86 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  transition={{ duration: prefersReduced ? 0 : 0.14 }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide tabular-nums",
                    tier.badgeClass,
                    tier.glowClass
                  )}
                >
                  <Zap className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                  <span>Combo x{streak}</span>
                </motion.span>
              </AnimatePresence>
            ) : (
              <span className="font-medium text-muted">{tier.label}</span>
            )}

            {xpEarned > 0 ? (
              <span
                data-testid={`${testId}-desktop-xp`}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-foreground"
              >
                <Sparkles className="h-2.5 w-2.5 shrink-0 text-amber-500" aria-hidden="true" />
                +{xpEarned} XP
              </span>
            ) : null}
          </div>

          <span
            className={cn(
              "shrink-0 font-mono text-[11px] font-semibold tabular-nums",
              trailingToneClass || "text-muted"
            )}
          >
            {trailingLabel ?? `${percent}%`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Study session momentum"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--surface-solid)] ring-1 ring-inset ring-[var(--panel-border)]"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: Math.max(0.03, progressRatio) }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 300, damping: 28 }
            }
            className={cn(
              "relative h-full w-full origin-left rounded-full bg-gradient-to-r",
              tier.barGradientClass
            )}
          />
          {streak >= 3 && !prefersReduced ? (
            <motion.span
              aria-hidden="true"
              initial={{ x: "-100%" }}
              animate={{ x: "320%" }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                repeatDelay: 3.4,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

type SessionXpBreakdownItem = {
  id: string;
  label: string;
  xp: number;
};

type SessionXpRecapStripProps = {
  title: string;
  totalXp: number;
  bestStreak?: number;
  breakdown: SessionXpBreakdownItem[];
  className?: string;
  testId?: string;
};

/**
 * Post-session XP breakdown & animated counter ticker inspired by:
 * - Brilliant Stats to XP (`Shots 1877330335`): Staggered XP rows converging into a ticking total
 * - Elevate Solved Tick (`Shots 1367164204`): Crisp spring checkmark badge anchoring completion
 */
export function SessionXpRecapStrip({
  title,
  totalXp,
  bestStreak = 0,
  breakdown,
  className,
  testId = "session-xp-recap",
}: SessionXpRecapStripProps) {
  const prefersReduced = useReducedMotion();
  const safeTotalXp = Math.max(0, Math.round(totalXp));
  const [displayXp, setDisplayXp] = useState(prefersReduced ? safeTotalXp : 0);

  useEffect(() => {
    if (prefersReduced || safeTotalXp === 0) {
      setDisplayXp(safeTotalXp);
      return;
    }
    let rafId = 0;
    const durationMs = 520;
    const startMs = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayXp(Math.round(safeTotalXp * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeTotalXp, prefersReduced]);

  const visibleItems = breakdown.filter((b) => b.xp > 0);

  return (
    <motion.div
      data-testid={testId}
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 28 }
      }
      className={cn(
        "w-full rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-left md:border-emerald-500/30 md:bg-gradient-to-br md:from-emerald-500/10 md:via-[var(--surface-solid)] md:to-amber-500/8 md:p-4 md:shadow-xs",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <motion.span
            initial={prefersReduced ? false : { scale: 0.6 }}
            animate={{ scale: 1 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 460, damping: 20 }
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </motion.span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">
              {title}
            </p>
            <p className="text-xs text-muted">
              {bestStreak >= 2
                ? `Best streak: ${bestStreak} in a row`
                : "Session recorded"}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-1.5 text-foreground md:border-amber-500/35 md:bg-amber-500/12 md:text-amber-800 dark:md:text-amber-300">
          <Trophy className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span
            data-testid={`${testId}-total-xp`}
            className="font-mono text-sm font-extrabold tabular-nums sm:text-base"
          >
            +{displayXp} XP
          </span>
        </div>
      </div>

      {visibleItems.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--panel-divider)] pt-2.5 text-xs">
          {visibleItems.map((item, idx) => (
            <motion.span
              key={item.id}
              initial={prefersReduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { delay: idx * 0.06, duration: 0.2 }
              }
              className="inline-flex items-center gap-1 text-muted"
            >
              <span>{item.label}</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                +{item.xp}
              </span>
            </motion.span>
          ))}
        </div>
      ) : null}
    </motion.div>
  );
}
