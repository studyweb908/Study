"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  computeCounterFlipDirection,
  splitCounterDigits,
} from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type SplitFlapCounterProps = {
  value: number;
  minDigits?: number;
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "flap" | "inline";
  className?: string;
  digitClassName?: string;
  "aria-label"?: string;
};

const FLAP_SIZE_CLASSES: Record<
  NonNullable<SplitFlapCounterProps["size"]>,
  string
> = {
  sm: "h-6 min-w-[1.25rem] px-1 text-xs rounded-md",
  md: "h-8 min-w-[1.55rem] px-1.5 text-sm rounded-lg",
  lg: "h-10 min-w-[1.95rem] px-2 text-lg rounded-lg",
  xl: "h-12 min-w-[2.45rem] px-2.5 text-2xl rounded-xl",
};

const INLINE_SIZE_CLASSES: Record<
  NonNullable<SplitFlapCounterProps["size"]>,
  string
> = {
  sm: "h-[1.15em] min-w-[0.62em] text-sm",
  md: "h-[1.12em] min-w-[0.62em] text-xl",
  lg: "h-[1.1em] min-w-[0.62em] text-2xl sm:text-[1.75rem]",
  xl: "h-[1.08em] min-w-[0.62em] text-5xl",
};

/**
 * Perplexity-inspired 3D Split-Flap & Rolling Numeral Counter (open-ui ref 1317191534):
 * - Physical beveled flap tiles with crisp center hinge line & specular top edge ("flap")
 * - Clean inline rolling digits for compact KPI cards ("inline")
 * - Directional X-axis flip reacting to increments vs decrements
 */
export function SplitFlapCounter({
  value,
  minDigits = 1,
  size = "md",
  variant = "flap",
  className,
  digitClassName,
  "aria-label": ariaLabel,
}: SplitFlapCounterProps) {
  const prefersReduced = useReducedMotion();
  const prevValueRef = useRef(value);
  const direction = computeCounterFlipDirection(prevValueRef.current, value);

  useEffect(() => {
    prevValueRef.current = value;
  }, [value]);

  const digits = splitCounterDigits(value, minDigits);

  if (variant === "inline") {
    return (
      <span
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-baseline font-mono font-bold tracking-tight tabular-nums leading-none text-foreground",
          className
        )}
      >
        {digits.map((digit, idx) => {
          const placeKey = `place-${digits.length - idx}`;
          return (
            <span
              key={placeKey}
              className={cn(
                "relative inline-flex items-center justify-center overflow-hidden [perspective:420px]",
                INLINE_SIZE_CLASSES[size],
                digitClassName
              )}
            >
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <motion.span
                  key={`${placeKey}-${digit}`}
                  custom={direction}
                  initial={
                    prefersReduced
                      ? false
                      : {
                          y: direction > 0 ? "72%" : "-72%",
                          rotateX: direction > 0 ? -55 : 55,
                          opacity: 0,
                        }
                  }
                  animate={{ y: "0%", rotateX: 0, opacity: 1 }}
                  exit={
                    prefersReduced
                      ? undefined
                      : {
                          y: direction > 0 ? "-72%" : "72%",
                          rotateX: direction > 0 ? 55 : -55,
                          opacity: 0,
                        }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 28, mass: 0.72 }
                  }
                  style={{ transformStyle: "preserve-3d" }}
                  className="inline-block will-change-transform"
                >
                  {digit}
                </motion.span>
              </AnimatePresence>
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 font-mono font-bold tabular-nums leading-none select-none",
        className
      )}
    >
      {digits.map((digit, idx) => {
        const placeKey = `flap-${digits.length - idx}`;
        return (
          <span
            key={placeKey}
            className={cn(
              "relative inline-flex items-center justify-center overflow-hidden border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-[0_2px_6px_-2px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.16)] [perspective:520px]",
              FLAP_SIZE_CLASSES[size],
              digitClassName
            )}
          >
            {/* Subtle top catchlight & bottom half tonal separation */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.08] to-transparent dark:from-white/[0.06]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-black/[0.03] dark:bg-black/20"
            />
            {/* Mechanical split-flap center hinge line */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px -translate-y-1/2 bg-black/15 dark:bg-black/45"
            />

            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.span
                key={`${placeKey}-${digit}`}
                custom={direction}
                initial={
                  prefersReduced
                    ? false
                    : {
                        rotateX: direction > 0 ? -78 : 78,
                        y: direction > 0 ? "32%" : "-32%",
                        opacity: 0,
                      }
                }
                animate={{ rotateX: 0, y: "0%", opacity: 1 }}
                exit={
                  prefersReduced
                    ? undefined
                    : {
                        rotateX: direction > 0 ? 78 : -78,
                        y: direction > 0 ? "-32%" : "32%",
                        opacity: 0,
                      }
                }
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 390, damping: 27, mass: 0.78 }
                }
                style={{ transformStyle: "preserve-3d" }}
                className="relative z-10 inline-block will-change-transform"
              >
                {digit}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}
