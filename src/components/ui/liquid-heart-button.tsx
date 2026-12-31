"use client";

import { useId } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { triggerLightHaptic } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type LiquidHeartButtonProps = {
  liked: boolean;
  onToggle: (nextLiked: boolean) => void;
  count?: number;
  ariaLabel?: string;
  size?: "sm" | "md";
  className?: string;
  "data-testid"?: string;
};

/**
 * Liquid-fill heart button:
 * Fills cleanly from the bottom upward with a gentle wave surface via SVG clipPath,
 * followed by one soft spring bounce and halo pulse on peak fill.
 */
export function LiquidHeartButton({
  liked,
  onToggle,
  count,
  ariaLabel = "Favorite",
  size = "md",
  className,
  "data-testid": testId,
}: LiquidHeartButtonProps) {
  const prefersReduced = useReducedMotion();
  const clipId = `liquid-heart-clip-${useId().replace(/:/g, "")}`;
  const iconBox = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !liked;
    triggerLightHaptic(next ? 10 : 5);
    onToggle(next);
  };

  return (
    <motion.button
      type="button"
      aria-pressed={liked}
      aria-label={ariaLabel}
      data-testid={testId}
      data-liked={liked ? "true" : "false"}
      onClick={handleClick}
      whileTap={prefersReduced ? undefined : { scale: 0.9 }}
      animate={
        liked && !prefersReduced
          ? {
              scale: [1, 1.22, 0.96, 1],
              transition: {
                duration: 0.48,
                times: [0, 0.55, 0.82, 1],
                ease: [0.22, 1, 0.36, 1],
              },
            }
          : { scale: 1 }
      }
      className={cn(
        "group relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500",
        size === "sm" ? "min-h-8 px-2.5 text-xs" : "min-h-10 px-3 text-xs",
        liked
          ? "border-rose-500/45 bg-rose-500/12 text-rose-600 dark:text-rose-400"
          : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:border-rose-500/35 hover:text-rose-500",
        className
      )}
    >
      <AnimatePresence>
        {liked && !prefersReduced ? (
          <motion.span
            key="heart-halo"
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0.6 }}
            animate={{ scale: 1.55, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, delay: 0.16, ease: "easeOut" }}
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

        {/* Liquid body clipped inside heart silhouette, rising from bottom */}
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            initial={false}
            animate={
              liked
                ? { y: -2, x: [0, -6, 0] }
                : { y: 24, x: 0 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : liked
                  ? {
                      y: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
                      x: { duration: 0.42, ease: "easeInOut" },
                    }
                  : { duration: 0.24, ease: "easeIn" }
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

        {/* Crisp heart stroke on top */}
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke="currentColor"
          strokeWidth={liked ? 1.8 : 1.9}
          strokeLinejoin="round"
        />
      </svg>

      {typeof count === "number" ? (
        <span className="relative z-10 font-mono text-xs font-semibold tabular-nums">
          {count}
        </span>
      ) : null}
    </motion.button>
  );
}
