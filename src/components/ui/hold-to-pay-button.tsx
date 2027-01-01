"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lock, Trash2 } from "lucide-react";
import { MOTION_FEEL, getFeelTransition } from "@/lib/motion-feel";
import { computeHoldProgress, triggerLightHaptic } from "@/lib/phase1-motion";
import { playDuolingoCheckmarkResolveSound, primeStreakAudio } from "@/lib/streak-sound";
import { cn } from "@/lib/utils";

export type HoldPayPhase = "idle" | "holding" | "loading" | "success" | "error";

type HoldToPayButtonProps = {
  label: string;
  hint?: string;
  loadingLabel?: string;
  successLabel?: string;
  variant?: "primary" | "danger";
  disabled?: boolean;
  holdDurationMs?: number;
  onConfirm: () => Promise<boolean | void> | boolean | void;
  onSuccessComplete?: () => void;
  className?: string;
  "data-testid"?: string;
};

/**
 * 1-second Hold-to-Confirm button + Button-to-Progress morph:
 * 1) Pointer/touch press & hold for 1000ms fills tactile progress track; letting go early cancels cleanly.
 * 2) Keyboard users press Enter/Space to arm and Enter/Space again to confirm without holding;
 *    screen reader users can also trigger the companion accessible confirm button directly.
 * 3) Reaching confirmation morphs smoothly into a circular loader, then draws a checkmark on server success.
 */
export function HoldToPayButton({
  label,
  hint = "Hold 1 second to confirm · release early to cancel",
  loadingLabel = "Confirming request…",
  successLabel = "Confirmed",
  variant = "primary",
  disabled = false,
  holdDurationMs = MOTION_FEEL.holdConfirmMs,
  onConfirm,
  onSuccessComplete,
  className,
  "data-testid": testId,
}: HoldToPayButtonProps) {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<HoldPayPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [earlyCancelNotice, setEarlyCancelNotice] = useState(false);
  const [keyboardArmed, setKeyboardArmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const midpointHapticFiredRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
  const armTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const executeConfirm = useCallback(async () => {
    if (disabled || inFlightRef.current) return;
    inFlightRef.current = true;
    clearTimers();
    setKeyboardArmed(false);
    setErrorMessage("");
    setEarlyCancelNotice(false);
    setPhase("loading");
    setProgress(1);
    triggerLightHaptic(14);

    try {
      const outcome = await Promise.resolve(onConfirm());
      if (outcome === false) {
        setPhase("error");
        setProgress(0);
        setErrorMessage("Request could not be completed. Try again.");
        return;
      }
      setPhase("success");
      void playDuolingoCheckmarkResolveSound();
      triggerLightHaptic(18);
      if (onSuccessComplete) {
        successTimerRef.current = window.setTimeout(() => {
          successTimerRef.current = null;
          onSuccessComplete();
        }, 650);
      }
    } catch (err) {
      setPhase("error");
      setProgress(0);
      setErrorMessage(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Action failed. Please try again."
      );
    } finally {
      inFlightRef.current = false;
    }
  }, [clearTimers, disabled, onConfirm, onSuccessComplete]);

  const startHold = useCallback(() => {
    if (disabled || inFlightRef.current || phase === "loading" || phase === "success") {
      return;
    }
    clearTimers();
    primeStreakAudio();
    midpointHapticFiredRef.current = false;
    holdStartRef.current = performance.now();
    setKeyboardArmed(false);
    setErrorMessage("");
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
        void executeConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [clearTimers, disabled, executeConfirm, holdDurationMs, phase]);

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

  const armKeyboardConfirm = useCallback(() => {
    if (disabled || inFlightRef.current || phase === "loading" || phase === "success") {
      return;
    }
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
    }
    setErrorMessage("");
    setEarlyCancelNotice(false);
    setKeyboardArmed(true);
    triggerLightHaptic(6);
    armTimerRef.current = window.setTimeout(() => {
      setKeyboardArmed(false);
    }, 5000);
  }, [disabled, phase]);

  const isCompactMorph = phase === "loading" || phase === "success";
  const remainingSec = Math.max(0, ((1 - progress) * holdDurationMs) / 1000).toFixed(1);
  const Icon = variant === "danger" ? Trash2 : Lock;

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <motion.button
        type="button"
        layout
        disabled={disabled || isCompactMorph}
        data-testid={testId}
        data-pay-phase={phase}
        data-keyboard-armed={keyboardArmed ? "true" : "false"}
        aria-label={`${label}. Press and hold 1 second with touch or mouse, or press Enter twice on keyboard to confirm.`}
        onPointerDown={(e) => {
          if (disabled || isCompactMorph || inFlightRef.current) return;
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
          if (e.key === "Escape" && keyboardArmed) {
            e.preventDefault();
            setKeyboardArmed(false);
            return;
          }
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
            e.preventDefault();
            if (disabled || isCompactMorph || inFlightRef.current) return;
            if (keyboardArmed) {
              void executeConfirm();
            } else {
              armKeyboardConfirm();
            }
          }
        }}
        onBlur={() => {
          if (keyboardArmed) {
            setKeyboardArmed(false);
          }
        }}
        transition={getFeelTransition(prefersReduced, "snappy")}
        animate={{
          scale: phase === "holding" && !prefersReduced ? MOTION_FEEL.pressScale : 1,
        }}
        className={cn(
          "relative flex min-h-12 select-none items-center justify-center overflow-hidden touch-none font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:opacity-50",
          isCompactMorph ? "w-12 rounded-full" : "w-full rounded-xl px-6",
          phase === "success"
            ? "bg-emerald-600 text-white shadow-[0_8px_24px_-6px_rgba(16,185,129,0.55)]"
            : variant === "danger"
              ? "bg-red-600 text-white shadow-[0_8px_22px_-6px_rgba(220,38,38,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-red-700"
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
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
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
              initial={prefersReduced ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={getFeelTransition(prefersReduced, "snappy")}
              className="flex items-center justify-center"
            >
              <svg
                className="h-6 w-6 text-white"
                viewBox="0 0 24 24"
                fill="none"
                aria-label={successLabel}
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
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="relative z-10 flex items-center gap-2 text-sm"
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>
                {phase === "holding"
                  ? `Keep holding (${remainingSec}s)`
                  : keyboardArmed
                    ? "Press Enter again to confirm"
                    : label}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Accessible direct confirm step for screen-reader & keyboard users without holding */}
      {!isCompactMorph ? (
        <button
          type="button"
          disabled={disabled}
          data-testid={testId ? `${testId}-sr-confirm` : undefined}
          onClick={() => void executeConfirm()}
          className="sr-only focus:not-sr-only inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          Confirm “{label}” without holding (keyboard / screen reader)
        </button>
      ) : null}

      <p
        aria-live="polite"
        data-testid={testId ? `${testId}-status` : undefined}
        className={cn(
          "min-h-[1rem] text-center text-xs font-medium transition-colors",
          errorMessage
            ? "text-red-600 dark:text-red-400"
            : earlyCancelNotice
              ? "text-amber-600 dark:text-amber-400"
              : phase === "success"
                ? "text-emerald-600 dark:text-emerald-400"
                : keyboardArmed
                  ? "text-[var(--primary)]"
                  : "text-muted"
        )}
      >
        {errorMessage
          ? errorMessage
          : earlyCancelNotice
            ? "Released early — hold full 1s to confirm"
            : keyboardArmed
              ? "Confirm step ready — press Enter or Space again to finish"
              : phase === "success"
                ? successLabel
                : phase === "loading"
                  ? loadingLabel
                  : hint}
      </p>
    </div>
  );
}
