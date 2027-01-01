"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MOTION_FEEL } from "@/lib/motion-feel";
import { triggerLightHaptic } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type LiquidHeartButtonProps = {
  liked: boolean;
  onToggle: (nextLiked: boolean) => void | Promise<void>;
  count?: number;
  ariaLabel?: string;
  size?: "sm" | "md";
  saveErrorMessage?: string;
  className?: string;
  "data-testid"?: string;
};

/**
 * Liquid-fill heart button:
 * Fills cleanly from the bottom upward with a gentle wave surface via SVG clipPath,
 * followed by one soft bounce. Applies the new state optimistically on screen at once,
 * saves in the background, and reverts with a short message if persistence fails.
 */
export function LiquidHeartButton({
  liked,
  onToggle,
  count,
  ariaLabel = "Favorite",
  size = "md",
  saveErrorMessage = "Could not save favorite.",
  className,
  "data-testid": testId,
}: LiquidHeartButtonProps) {
  const prefersReduced = useReducedMotion();
  const clipId = `liquid-heart-clip-${useId().replace(/:/g, "")}`;
  const iconBox = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const [saveError, setSaveError] = useState("");
  const requestSeqRef = useRef(0);
  const errorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const displayLiked = optimisticLiked ?? liked;
  const countDelta =
    optimisticLiked === null || optimisticLiked === liked
      ? 0
      : optimisticLiked
        ? 1
        : -1;
  const displayCount =
    typeof count === "number" ? Math.max(0, count + countDelta) : undefined;

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !displayLiked;
    const seq = ++requestSeqRef.current;

    if (errorTimerRef.current) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setSaveError("");
    setOptimisticLiked(next);
    triggerLightHaptic(next ? 10 : 5);

    try {
      await onToggle(next);
      if (requestSeqRef.current === seq) {
        setOptimisticLiked(null);
      }
    } catch (err) {
      if (requestSeqRef.current === seq) {
        setOptimisticLiked(null);
        const msg =
          err instanceof Error && err.message.trim()
            ? err.message
            : saveErrorMessage;
        setSaveError(msg);
        errorTimerRef.current = window.setTimeout(() => {
          setSaveError("");
        }, 3500);
      }
    }
  };

  return (
    <span className="relative inline-flex shrink-0 items-center">
      <motion.button
        type="button"
        aria-pressed={displayLiked}
        aria-label={ariaLabel}
        data-testid={testId}
        data-liked={displayLiked ? "true" : "false"}
        onClick={handleClick}
        whileTap={prefersReduced ? undefined : { scale: MOTION_FEEL.pressScale }}
        animate={
          displayLiked && !prefersReduced
            ? {
                scale: [1, 1.18, 0.97, 1],
                transition: {
                  duration: 0.44,
                  times: [0, 0.55, 0.82, 1],
                  ease: [0.22, 1, 0.36, 1],
                },
              }
            : { scale: 1 }
        }
        className={cn(
          "group relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500",
          size === "sm" ? "px-2.5 text-xs" : "px-3 text-xs",
          displayLiked
            ? "border-rose-500/45 bg-rose-500/12 text-rose-600 dark:text-rose-400"
            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:border-rose-500/35 hover:text-rose-500",
          className
        )}
      >
        <AnimatePresence>
          {displayLiked && !prefersReduced ? (
            <motion.span
              key="heart-halo"
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0.6 }}
              animate={{ scale: 1.45, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.44, delay: 0.14, ease: "easeOut" }}
              className="pointer-events-none absolute inset-1 rounded-xl border border-rose-500/60"
            />
          ) : null}
        </AnimatePresence>

        <svg
          viewBox="0 0 24 24"
          className={cn("relative z-10 overflow-visible", iconBox)}
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </clipPath>
          </defs>

          {prefersReduced ? (
            <motion.path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              className="fill-rose-500"
              initial={false}
              animate={{ opacity: displayLiked ? 1 : 0 }}
              transition={{ duration: MOTION_FEEL.skeletonCrossfadeSec }}
            />
          ) : (
            <g clipPath={`url(#${clipId})`}>
              <motion.g
                initial={false}
                animate={
                  displayLiked
                    ? { y: -2, x: [0, -6, 0] }
                    : { y: 24, x: 0 }
                }
                transition={
                  displayLiked
                    ? {
                        y: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                        x: { duration: 0.4, ease: "easeInOut" },
                      }
                    : { duration: 0.22, ease: "easeIn" }
                }
              >
                <path
                  d="M-8 4 Q -2 1 4 4 T 16 4 T 28 4 T 40 4 V 32 H -8 Z"
                  className="fill-rose-500"
                />
                <path
                  d="M-8 5.5 Q -1 3 5 5.5 T 17 5.5 T 29 5.5 V 32 H -8 Z"
                  className="fill-rose-400/55"
                />
              </motion.g>
            </g>
          )}

          {/* Crisp heart stroke on top */}
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="none"
            stroke="currentColor"
            strokeWidth={displayLiked ? 1.8 : 1.9}
            strokeLinejoin="round"
          />
        </svg>

        {typeof displayCount === "number" ? (
          <span className="relative z-10 font-mono text-xs font-semibold tabular-nums">
            {displayCount}
          </span>
        ) : null}
      </motion.button>

      {saveError ? (
        <span
          role="alert"
          data-testid={testId ? `${testId}-error` : "liquid-heart-error"}
          className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 whitespace-nowrap rounded-lg border border-red-500/40 bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-red-600 shadow-lg dark:text-red-400"
        >
          {saveError}
        </span>
      ) : null}
    </span>
  );
}
