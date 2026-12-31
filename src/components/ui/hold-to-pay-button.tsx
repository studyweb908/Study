"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";
import { computeHoldProgress, triggerLightHaptic } from "@/lib/phase1-motion";
import { playDuolingoCheckmarkResolveSound, primeStreakAudio } from "@/lib/streak-sound";
import { cn } from "@/lib/utils";

type PayPhase = "idle" | "holding" | "loading" | "success";

type HoldToPayButtonProps = {
  label: string;
  disabled?: boolean;
  holdDurationMs?: number;
  onConfirm: () => Promise<boolean | void> | boolean | void;
  onSuccessComplete?: () => void;
  className?: string;
  "data-testid"?: string;
};

/**
 * 1-second Hold-to-Confirm Pay button + Button-to-Progress morph:
 * 1) Press & hold for 1000ms fills tactile progress track; letting go early cancels cleanly.
 * 2) Reaching 1000ms morphs the button pill smoothly into a compact circular loader.
 * 3) After async payment/confirmation completes, draws an emerald SVG checkmark path.
 */
export function HoldToPayButton({
  label,
  disabled = false,
  holdDurationMs = 1000,
  onConfirm,
  onSuccessComplete,
  className,
  "data-testid": testId,
}: HoldToPayButtonProps) {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<PayPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [earlyCancelNotice, setEarlyCancelNotice] = useState(false);

  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const keyHoldActiveRef = useRef(false);
  const midpointHapticFiredRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const executePaymentMorph = useCallback(async () => {
    setPhase("loading");
    setProgress(1);
    setEarlyCancelNotice(false);
    triggerLightHaptic(14);

    try {
      const outcome = await Promise.resolve(onConfirm());
      if (outcome === false) {
        setPhase("idle");
        setProgress(0);
        return;
      }
      setPhase("success");
      void playDuolingoCheckmarkResolveSound();
      triggerLightHaptic(18);
      if (onSuccessComplete) {
        window.setTimeout(() => onSuccessComplete(), 750);
      }
    } catch {
      setPhase("idle");
      setProgress(0);
    }
  }, [onConfirm, onSuccessComplete]);

  const startHold = useCallback(() => {
    if (disabled || phase === "loading" || phase === "success") return;
    clearTimers();
    primeStreakAudio();
    midpointHapticFiredRef.current = false;
    holdStartRef.current = performance.now();
    setEarlyCancelNotice(false);
    setPhase("holding");

    const tick = (now: number) => {
      const next = computeHoldProgress(now - holdStartRef.current, holdDurationMs);
      setProgress(next);

      if (next >= 0.5 && !midpointHapticFiredRef.current) {
        midpointHapticFiredRef.current = true;
        triggerLightHaptic(5);
      }

      if (next >= 1) {
        rafRef.current = null;
        activePointerIdRef.current = null;
        keyHoldActiveRef.current = false;
        void executePaymentMorph();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [clearTimers, disabled, executePaymentMorph, holdDurationMs, phase]);

  const cancelEarly = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPhase((curr) => {
      if (curr === "holding") {
        setProgress(0);
        setEarlyCancelNotice(true);
        if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = window.setTimeout(() => setEarlyCancelNotice(false), 1800);
        return "idle";
      }
      return curr;
    });
  }, []);

  const isCompactMorph = phase === "loading" || phase === "success";
  const remainingSec = Math.max(0, ((1 - progress) * holdDurationMs) / 1000).toFixed(1);

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <motion.button
        type="button"
        layout
        disabled={disabled || isCompactMorph}
        data-testid={testId}
        data-pay-phase={phase}
        aria-label={`${label}. Hold for 1 second to confirm; releasing early cancels.`}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          activePointerIdRef.current = e.pointerId;
          startHold();
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          activePointerIdRef.current = null;
          cancelEarly();
        }}
        onPointerCancel={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          activePointerIdRef.current = null;
          cancelEarly();
        }}
        onLostPointerCapture={() => {
          if (activePointerIdRef.current !== null) {
            activePointerIdRef.current = null;
            cancelEarly();
          }
        }}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
            e.preventDefault();
            keyHoldActiveRef.current = true;
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            if (keyHoldActiveRef.current) {
              keyHoldActiveRef.current = false;
              cancelEarly();
            }
          }
        }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 360, damping: 28 }
        }
        animate={{
          scale: phase === "holding" && !prefersReduced ? 0.97 : 1,
        }}
        className={cn(
          "relative flex h-12 select-none items-center justify-center overflow-hidden touch-none font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:opacity-50",
          isCompactMorph
            ? "w-12 rounded-full"
            : "w-full rounded-xl px-6",
          phase === "success"
            ? "bg-emerald-600 text-white shadow-[0_8px_24px_-6px_rgba(16,185,129,0.55)]"
            : "bg-[var(--primary)] text-[var(--primary-fg)] shadow-[0_8px_22px_-6px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.24)]"
        )}
      >
        {/* 1-second pressure fill track */}
        {phase === "holding" ? (
          <span
            aria-hidden="true"
            style={{ width: `${Math.round(progress * 100)}%` }}
            className="pointer-events-none absolute inset-y-0 left-0 bg-white/25 transition-none"
          />
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {phase === "loading" ? (
            <motion.span
              key="loader"
              initial={prefersReduced ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-center"
            >
              <svg
                className="h-5 w-5 animate-spin text-current"
                viewBox="0 0 24 24"
                fill="none"
                aria-label="Processing confirmation"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeOpacity="0.25"
                  strokeWidth="2.5"
                />
                <path
                  d="M21 12a9 9 0 0 0-9-9"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </motion.span>
          ) : phase === "success" ? (
            <motion.span
              key="checkmark"
              initial={prefersReduced ? false : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              className="flex items-center justify-center"
            >
              <svg
                className="h-6 w-6 text-white"
                viewBox="0 0 24 24"
                fill="none"
                aria-label="Payment confirmed"
              >
                <motion.path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                  }
                />
              </svg>
            </motion.span>
          ) : (
            <motion.span
              key="label"
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="relative z-10 flex items-center gap-2 text-sm"
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {phase === "holding" ? `Keep holding (${remainingSec}s)` : label}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <p
        aria-live="polite"
        className={cn(
          "min-h-[1rem] text-xs font-medium transition-colors",
          earlyCancelNotice
            ? "text-amber-600 dark:text-amber-400"
            : phase === "success"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-muted"
        )}
      >
        {earlyCancelNotice
          ? "Released early — hold full 1s to confirm"
          : phase === "success"
            ? "Confirmed"
            : phase === "loading"
              ? "Confirming request…"
              : "Hold 1 second to pay · release early to cancel"}
      </p>
    </div>
  );
}
