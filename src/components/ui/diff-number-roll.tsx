"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { computeDiffRollTokens } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type DiffNumberRollProps = {
  value: string | number;
  suffix?: string;
  className?: string;
  digitClassName?: string;
  "data-testid"?: string;
};

/**
 * Diff-aware rolling counter:
 * Compares previous and next price/number strings right-to-left and rolls ONLY
 * the individual digits whose value changed. Unchanged digits & currency markers stay rock-still.
 */
export function DiffNumberRoll({
  value,
  suffix,
  className,
  digitClassName,
  "data-testid": testId,
}: DiffNumberRollProps) {
  const prefersReduced = useReducedMotion();
  const nextStr = String(value);

  const [pair, setPair] = useState<{ prev: string; curr: string }>({
    prev: nextStr,
    curr: nextStr,
  });

  useEffect(() => {
    setPair((state) => (state.curr === nextStr ? state : { prev: state.curr, curr: nextStr }));
  }, [nextStr]);

  const tokens = computeDiffRollTokens(pair.prev, pair.curr);

  return (
    <span
      data-testid={testId}
      aria-label={`${nextStr}${suffix ?? ""}`}
      className={cn("inline-flex items-baseline tabular-nums", className)}
    >
      <span className="inline-flex items-baseline">
        {tokens.map((token) => {
          if (!token.isDigit) {
            return (
              <span key={token.slotKey} className="inline-block">
                {token.char}
              </span>
            );
          }

          return (
            <span
              key={token.slotKey}
              data-digit-slot={token.slotKey}
              data-digit-changed={token.changed ? "true" : "false"}
              className={cn(
                "relative inline-flex h-[1.12em] w-[0.62em] items-center justify-center overflow-hidden [perspective:420px]",
                digitClassName
              )}
            >
              <AnimatePresence mode="popLayout" initial={false} custom={token.direction}>
                <motion.span
                  key={`${token.slotKey}-${token.char}`}
                  custom={token.direction}
                  initial={
                    prefersReduced
                      ? false
                      : {
                          y: token.direction > 0 ? "85%" : "-85%",
                          rotateX: token.direction > 0 ? -52 : 52,
                          opacity: 0,
                        }
                  }
                  animate={{ y: "0%", rotateX: 0, opacity: 1 }}
                  exit={
                    prefersReduced
                      ? undefined
                      : {
                          y: token.direction > 0 ? "-85%" : "85%",
                          rotateX: token.direction > 0 ? 52 : -52,
                          opacity: 0,
                        }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 400, damping: 28, mass: 0.72 }
                  }
                  style={{ transformStyle: "preserve-3d" }}
                  className="inline-block will-change-transform"
                >
                  {token.char}
                </motion.span>
              </AnimatePresence>
            </span>
          );
        })}
      </span>
      {suffix ? (
        <span className="ml-0.5 text-sm font-medium text-muted">{suffix}</span>
      ) : null}
    </span>
  );
}
