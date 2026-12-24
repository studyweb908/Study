"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { computeCircularRingMilestones } from "@/lib/quiz-performance";
import { cn } from "@/lib/utils";

const RING_RADIUS = 72;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type CircularMilestoneRingProps = {
  /** Target completion percentage (0..100). */
  value: number;
  /** Optional animated display integer to sync milestone unlocks with a counter tick-up. */
  displayValue?: number;
  centerLabel: string;
  ringColor?: string;
  thresholds?: readonly number[];
  size?: "md" | "lg";
  /** Dark-overlay styling vs adaptive theme styling. */
  surface?: "dark" | "adaptive";
  scoreTestId?: string;
  className?: string;
};

/**
 * Animated SVG circular ring with milestone markers along its track that pop
 * sequentially as the arc crosses each threshold (inspired by Shots 1004712196).
 */
export function CircularMilestoneRing({
  value,
  displayValue,
  centerLabel,
  ringColor = "var(--primary)",
  thresholds = [50, 75, 90],
  size = "lg",
  surface = "adaptive",
  scoreTestId,
  className,
}: CircularMilestoneRingProps) {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const shownScore =
    typeof displayValue === "number"
      ? Math.max(0, Math.min(100, Math.round(displayValue)))
      : clamped;
  const strokeOffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * clamped) / 100;

  const milestones = computeCircularRingMilestones(
    prefersReduced ? clamped : shownScore,
    thresholds,
    RING_RADIUS,
    90
  );

  const dims =
    size === "lg" ? "h-44 w-44" : "h-36 w-36 sm:h-40 sm:w-40";
  const isDarkSurface = surface === "dark";

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={`${clamped}% · ${centerLabel}`}
      className={cn(
        "relative flex items-center justify-center",
        dims,
        className
      )}
    >
      <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180">
        <circle
          cx="90"
          cy="90"
          r={RING_RADIUS}
          fill="none"
          stroke={isDarkSurface ? "rgba(255,255,255,0.12)" : "var(--panel-border)"}
          strokeWidth="12"
        />
        <motion.circle
          cx="90"
          cy="90"
          r={RING_RADIUS}
          fill="none"
          stroke={ringColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          initial={
            prefersReduced
              ? { strokeDashoffset: strokeOffset }
              : { strokeDashoffset: RING_CIRCUMFERENCE }
          }
          animate={{ strokeDashoffset: strokeOffset }}
          transition={{ duration: prefersReduced ? 0 : 0.9, ease: "easeOut" }}
        />
      </svg>

      {/* Milestone badges positioned along the ring circumference */}
      {milestones.map((m) => (
        <motion.span
          key={m.threshold}
          initial={false}
          animate={
            prefersReduced
              ? { scale: 1 }
              : m.unlocked
                ? { scale: [0.75, 1.24, 1] }
                : { scale: 1 }
          }
          transition={{
            duration: 0.34,
            type: "spring",
            stiffness: 380,
            damping: 20,
          }}
          title={`${m.label} milestone`}
          style={{
            left: `${(m.x / 180) * 100}%`,
            top: `${(m.y / 180) * 100}%`,
          }}
          className={cn(
            "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border shadow-sm transition-colors",
            m.unlocked
              ? isDarkSurface
                ? "border-amber-300/70 bg-slate-900 text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.4)]"
                : "border-emerald-500/60 bg-[var(--surface-solid)] text-emerald-600 dark:text-emerald-300"
              : isDarkSurface
                ? "border-white/20 bg-slate-900/90 text-slate-500"
                : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted/60"
          )}
        >
          {m.unlocked ? (
            m.threshold >= 90 ? (
              <Sparkles className="h-2.5 w-2.5" />
            ) : (
              <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
            )
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          )}
        </motion.span>
      ))}

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          data-testid={scoreTestId}
          className={cn(
            "font-mono font-extrabold tracking-tight tabular-nums",
            size === "lg" ? "text-4xl" : "text-2xl sm:text-3xl",
            isDarkSurface ? "text-white" : "text-foreground"
          )}
        >
          {shownScore}%
        </span>
        <span
          className={cn(
            "mt-0.5 text-center font-medium",
            size === "lg" ? "text-xs" : "text-[11px] uppercase tracking-[0.08em]",
            isDarkSurface ? "text-slate-400" : "text-muted"
          )}
        >
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Subtle geometric 3-card fanned glass motif adapting Shots 1434288002
 * without cartoon mascots.
 */
export function FannedRecapEmblem({
  children,
  surface = "adaptive",
  className,
}: {
  children: ReactNode;
  surface?: "dark" | "adaptive";
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const isDark = surface === "dark";

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)}>
      <motion.span
        aria-hidden="true"
        initial={prefersReduced ? false : { opacity: 0, rotate: 0, x: 0 }}
        animate={{ opacity: 0.7, rotate: -11, x: -12 }}
        transition={{ duration: prefersReduced ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "pointer-events-none absolute h-7 w-10 rounded-lg border backdrop-blur-sm",
          isDark
            ? "border-white/15 bg-white/5"
            : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
        )}
      />
      <motion.span
        aria-hidden="true"
        initial={prefersReduced ? false : { opacity: 0, rotate: 0, x: 0 }}
        animate={{ opacity: 0.7, rotate: 11, x: 12 }}
        transition={{ duration: prefersReduced ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "pointer-events-none absolute h-7 w-10 rounded-lg border backdrop-blur-sm",
          isDark
            ? "border-white/15 bg-white/5"
            : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
        )}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export type StaggeredRecapStatItem = {
  id: string;
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ReactNode;
  cardClassName: string;
  labelClassName?: string;
  valueClassName?: string;
};

/**
 * Sequential staggered spring reveal for recap metric cards
 * (inspired by Shots 1004712196, 1927470201, 1434288002).
 */
export function StaggeredRecapStatsGrid({
  items,
  className,
}: {
  items: StaggeredRecapStatItem[];
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : "hidden"}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReduced ? 0 : 0.08,
            delayChildren: prefersReduced ? 0 : 0.14,
          },
        },
      }}
      className={cn("grid w-full grid-cols-3 gap-2 sm:gap-3", className)}
    >
      {items.map((item) => (
        <motion.div
          key={item.id}
          variants={{
            hidden: prefersReduced
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: 12, scale: 0.92 },
            visible: {
              opacity: 1,
              y: 0,
              scale: 1,
              transition: prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 320, damping: 24 },
            },
          }}
          className={cn("rounded-2xl border p-2.5 text-center sm:p-3", item.cardClassName)}
        >
          <div className="flex justify-center">{item.icon}</div>
          <p
            className={cn(
              "mt-1 font-mono text-lg font-bold tabular-nums sm:text-xl",
              item.valueClassName
            )}
          >
            {item.value}
          </p>
          <p
            className={cn(
              "text-[11px] font-medium leading-tight",
              item.labelClassName
            )}
          >
            {item.label}
          </p>
          {item.sublabel ? (
            <p className="mt-0.5 text-[10px] opacity-75">{item.sublabel}</p>
          ) : null}
        </motion.div>
      ))}
    </motion.div>
  );
}
