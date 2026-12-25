"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Clock3 } from "lucide-react";
import { computeHoldProgress } from "@/lib/phase1-motion";
import { playDuolingoCheckmarkResolveSound, primeStreakAudio } from "@/lib/streak-sound";
import { cn } from "@/lib/utils";

type TaskStatus = "Pending" | "In Progress" | "Done";

type HoldToCompleteButtonProps = {
  status: TaskStatus;
  taskTitle: string;
  disabled?: boolean;
  holdDurationMs?: number;
  onHoldComplete: () => Promise<void> | void;
  onQuickTap?: () => Promise<void> | void;
  className?: string;
};

const BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * Not Boring Habits-inspired Hold-to-Complete Button (open-ui ref 1821026793):
 * - Segmented radial hold track closing dynamically around pointer/touch press (~560ms)
 * - Gentle tactile compression scale during charge
 * - Crisp emerald burst + metallic checkmark reveal on full completion
 * - Quick tap (< duration) preserves status cycling for rapid workflow speed
 */
export function HoldToCompleteButton({
  status,
  taskTitle,
  disabled = false,
  holdDurationMs = 560,
  onHoldComplete,
  onQuickTap,
  className,
}: HoldToCompleteButtonProps) {
  const prefersReduced = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [burstSeq, setBurstSeq] = useState(0);

  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const committedRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);

  const stopHoldLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const triggerCommit = useCallback(() => {
    committedRef.current = true;
    stopHoldLoop();
    setBurstSeq((s) => s + 1);
    void playDuolingoCheckmarkResolveSound();
    void Promise.resolve(onHoldComplete());
  }, [onHoldComplete, stopHoldLoop]);

  const startHold = useCallback(
    (pointerId: number) => {
      if (disabled) return;
      primeStreakAudio();
      activePointerIdRef.current = pointerId;
      committedRef.current = false;
      holdStartRef.current = performance.now();
      setHolding(true);

      const tick = (now: number) => {
        const nextProgress = computeHoldProgress(
          now - holdStartRef.current,
          holdDurationMs
        );
        setProgress(nextProgress);
        if (nextProgress >= 1) {
          activePointerIdRef.current = null;
          triggerCommit();
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [disabled, holdDurationMs, triggerCommit]
  );

  const endPointerHold = useCallback(
    (pointerId: number, cancelled: boolean) => {
      if (activePointerIdRef.current !== pointerId) return;
      activePointerIdRef.current = null;

      if (committedRef.current) {
        committedRef.current = false;
        return;
      }

      stopHoldLoop();
      if (!cancelled && !disabled) {
        if (onQuickTap) {
          void Promise.resolve(onQuickTap());
        } else {
          void Promise.resolve(onHoldComplete());
        }
      }
    },
    [disabled, onHoldComplete, onQuickTap, stopHoldLoop]
  );

  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const isDone = status === "Done";
  const isInProgress = status === "In Progress";

  return (
    <motion.button
      type="button"
      disabled={disabled}
      data-holding={holding ? "true" : "false"}
      data-status={status}
      aria-label={
        isDone
          ? `Hold to reopen "${taskTitle}" (currently Done)`
          : `Hold to complete "${taskTitle}", or tap to cycle status (currently ${status})`
      }
      title={
        isDone
          ? "Hold to mark pending · Tap to cycle"
          : "Hold to complete · Tap to cycle status"
      }
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold(e.pointerId);
      }}
      onPointerUp={(e) => {
        endPointerHold(e.pointerId, false);
      }}
      onPointerCancel={(e) => {
        endPointerHold(e.pointerId, true);
      }}
      onLostPointerCapture={(e) => {
        if (activePointerIdRef.current === e.pointerId) {
          endPointerHold(e.pointerId, true);
        }
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerCommit();
        }
      }}
      animate={{
        scale: holding ? 0.9 + progress * 0.04 : 1,
      }}
      transition={{ type: "spring", stiffness: 520, damping: 28 }}
      className={cn(
        "group relative inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full touch-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:pointer-events-none disabled:opacity-50",
        className
      )}
    >
      {/* Completion expanding halo + geometric burst particles */}
      <AnimatePresence>
        {burstSeq > 0 && !prefersReduced ? (
          <motion.span
            key={`burst-halo-${burstSeq}`}
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.85 }}
            animate={{ scale: 1.85, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "pointer-events-none absolute inset-1 rounded-full border-2",
              isDone ? "border-emerald-400" : "border-[var(--primary)]"
            )}
          />
        ) : null}
      </AnimatePresence>

      {burstSeq > 0 && !prefersReduced ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {BURST_ANGLES.map((deg) => (
            <motion.span
              key={`ray-${burstSeq}-${deg}`}
              initial={{ opacity: 1, scale: 0.6, x: 0, y: 0 }}
              animate={{
                opacity: 0,
                scale: 0.25,
                x: Math.cos((deg * Math.PI) / 180) * 19,
                y: Math.sin((deg * Math.PI) / 180) * 19,
              }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              style={{ left: "50%", top: "50%", marginLeft: -2, marginTop: -2 }}
              className={cn(
                "absolute h-1 w-1 rounded-full",
                isDone ? "bg-emerald-400" : "bg-amber-400"
              )}
            />
          ))}
        </span>
      ) : null}

      {/* Radial segmented track + dynamic closing ring */}
      <svg
        viewBox="0 0 36 36"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        {/* Subtle dashed habit notch track */}
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={holding ? "2.4" : "1.6"}
          strokeDasharray="3.2 2.3"
          className={cn(
            "transition-colors duration-200",
            isDone
              ? "text-emerald-500/35 dark:text-emerald-400/35"
              : isInProgress
                ? "text-amber-500/45 dark:text-amber-400/45"
                : holding
                  ? "text-foreground/25"
                  : "text-foreground/20 group-hover:text-foreground/40"
          )}
        />
        {/* Active closing hold arc */}
        {holding || progress > 0 ? (
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke={isDone ? "#F59E0B" : "#10B981"}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        ) : null}
      </svg>

      {/* Center tactile core */}
      <motion.span
        animate={{
          scale: holding ? 0.86 : 1,
        }}
        transition={{ type: "spring", stiffness: 520, damping: 28 }}
        className={cn(
          "relative z-10 flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-200",
          isDone
            ? "border-emerald-400/70 bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white shadow-[0_3px_10px_-2px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)]"
            : isInProgress
              ? "border-amber-500/50 bg-amber-500/14 text-amber-600 dark:text-amber-300"
              : holding
                ? "border-emerald-500/60 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted group-hover:border-emerald-500/50 group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
        )}
      >
        {isDone ? (
          <motion.span
            key={`check-${burstSeq}`}
            initial={prefersReduced ? false : { scale: 0.45, rotate: -14 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 460, damping: 19 }}
            className="flex items-center justify-center"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </motion.span>
        ) : isInProgress ? (
          <Clock3 className="h-3 w-3" strokeWidth={2.4} />
        ) : (
          <span
            className={cn(
              "h-2 w-2 rounded-full transition-transform duration-150",
              holding
                ? "scale-125 bg-emerald-500"
                : "bg-current opacity-25 group-hover:scale-110 group-hover:opacity-65"
            )}
          />
        )}
      </motion.span>
    </motion.button>
  );
}
