"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type StreakFlameCounterProps = {
  count: number;
  active: boolean;
  size?: "md" | "lg";
  layout?: "horizontal" | "stacked";
  className?: string;
};

/**
 * Premium Duolingo-inspired streak emblem & vertical digit roll counter:
 * - Dormant cool glass badge when waiting for today's action
 * - Igniting sunburst halo + pulse ring when active (Shots 1623661529, 1458388601)
 * - Vertical spring roll on digit changes (Shots 1867704791, 1899144947)
 */
export function StreakFlameCounter({
  count,
  active,
  size = "lg",
  layout = "horizontal",
  className,
}: StreakFlameCounterProps) {
  const prefersReduced = useReducedMotion();
  const safeCount = Math.max(0, Math.round(count));
  const digits = String(safeCount).split("");
  const prevActiveRef = useRef(active);
  const [ignitionSeq, setIgnitionSeq] = useState(0);

  useEffect(() => {
    if (active && !prevActiveRef.current) {
      setIgnitionSeq((s) => s + 1);
    }
    prevActiveRef.current = active;
  }, [active]);

  const isLarge = size === "lg";
  const badgeDims = isLarge ? "h-12 w-12 rounded-2xl" : "h-10 w-10 rounded-xl";
  const iconDims = isLarge ? "h-6 w-6" : "h-5 w-5";

  const flameBadge = (
    <div className="relative flex shrink-0 items-center justify-center">
      {/* Subtle rotating sunburst aura when active */}
      {active && !prefersReduced ? (
        <motion.div
          aria-hidden="true"
          animate={{ rotate: 360 }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          className={cn(
            "pointer-events-none absolute -inset-2 rounded-full opacity-35 blur-md",
            "bg-[conic-gradient(from_0deg,rgba(249,115,22,0.45),rgba(251,191,36,0.12),rgba(245,158,11,0.5),rgba(249,115,22,0.1),rgba(249,115,22,0.45))]"
          )}
        />
      ) : null}

      {/* One-shot ignition shockwave ring when streak activates */}
      <AnimatePresence>
        {ignitionSeq > 0 && !prefersReduced ? (
          <motion.span
            key={`ignite-${ignitionSeq}`}
            aria-hidden="true"
            initial={{ scale: 0.75, opacity: 0.75 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "pointer-events-none absolute inset-0 border border-amber-400/70",
              isLarge ? "rounded-2xl" : "rounded-xl"
            )}
          />
        ) : null}
      </AnimatePresence>

      <motion.div
        initial={false}
        animate={
          prefersReduced
            ? { scale: 1 }
            : active
              ? { scale: ignitionSeq > 0 ? [0.85, 1.14, 1] : 1 }
              : { scale: 1 }
        }
        transition={{ type: "spring", stiffness: 380, damping: 22 }}
        className={cn(
          "relative z-10 flex items-center justify-center border transition-colors duration-300",
          badgeDims,
          active
            ? "border-amber-400/50 bg-gradient-to-br from-amber-500/20 via-orange-500/15 to-rose-500/10 text-amber-600 shadow-[0_8px_24px_-8px_rgba(245,158,11,0.45)] dark:text-amber-300"
            : "border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
        )}
      >
        <svg
          viewBox="0 0 120 128"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn(iconDims, "transition-transform duration-300")}
          aria-hidden="true"
        >
          <path
            d="M66 6C82 22 98 44 103 65C108 87 89 109 60 110C31 110 15 88 19 64C22 44 26 30 33 24C39 30 43 37 46 39C50 28 57 16 66 6Z"
            fill={active ? "#FF9600" : "#64748B"}
          />
          <path
            d="M59 54C67 62 77 71 77 83C77 95 69 103 60 103C51 103 43 95 43 83C43 72 51 62 59 54Z"
            fill={active ? "#FFC800" : "#334155"}
          />
        </svg>
      </motion.div>
    </div>
  );

  const digitTicker = (
    <div
      className={cn(
        "inline-flex items-baseline font-mono font-bold tracking-tight tabular-nums leading-none text-foreground",
        isLarge ? "text-5xl" : "text-3xl"
      )}
    >
      {digits.map((digit, idx) => (
        <span
          key={`slot-${digits.length - idx}`}
          className={cn(
            "relative inline-flex justify-center overflow-hidden",
            isLarge ? "h-[1.08em] min-w-[0.62em]" : "h-[1.08em] min-w-[0.62em]"
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${idx}-${digit}`}
              initial={prefersReduced ? false : { y: "85%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={prefersReduced ? undefined : { y: "-85%", opacity: 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 360, damping: 28 }
              }
              className="inline-block"
            >
              {digit}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </div>
  );

  if (layout === "stacked") {
    return (
      <div className={cn("flex flex-col items-center", className)}>
        {flameBadge}
        <div className="mt-2">{digitTicker}</div>
        <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          {safeCount === 1 ? "Day Streak" : "Days Streak"}
        </span>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-3.5", className)}>
      {flameBadge}
      <div className="flex items-baseline gap-2.5">
        <div data-testid="streak-count">{digitTicker}</div>
        <span className="text-sm font-medium text-muted">
          {safeCount === 1 ? "day streak" : "days streak"}
        </span>
      </div>
    </div>
  );
}
