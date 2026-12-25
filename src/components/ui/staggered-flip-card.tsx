"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCw } from "lucide-react";
import { computeStaggeredFlipDelay } from "@/lib/phase2-motion";
import { playCardFlipSound } from "@/lib/phase2-sound";
import { cn } from "@/lib/utils";

type StaggeredFlipCardProps = {
  index: number;
  front: ReactNode;
  back: ReactNode;
  ariaLabel: string;
  /** Surface mode: dark modal vs adaptive light/dark theme cards. */
  surface?: "dark" | "adaptive";
  /** Optional key to replay the staggered entrance cascade. */
  cascadeKey?: number | string;
  stepDelaySec?: number;
  baseDelaySec?: number;
  className?: string;
  faceClassName?: string;
  testId?: string;
  /** Optional accent gradient tint for the sealed card back during cascade flip. */
  sealLabel?: string;
};

/**
 * 3D staggered flip-card inspired by open-ui 1940858377:
 * Deals into view face-down and cascades face-up in a domino wave,
 * then flips on tap/click to reveal deeper insight or next action.
 */
export function StaggeredFlipCard({
  index,
  front,
  back,
  ariaLabel,
  surface = "adaptive",
  cascadeKey = 0,
  stepDelaySec = 0.095,
  baseDelaySec = 0.08,
  className,
  faceClassName,
  testId,
}: StaggeredFlipCardProps) {
  const prefersReduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [dealt, setDealt] = useState(Boolean(prefersReduced));
  const glareRef = useRef<HTMLSpanElement | null>(null);
  const containerRef = useRef<HTMLButtonElement | null>(null);

  const delay = computeStaggeredFlipDelay(index, stepDelaySec, baseDelaySec);
  const isDark = surface === "dark";

  useEffect(() => {
    setFlipped(false);
    if (prefersReduced) {
      setDealt(true);
      return;
    }
    setDealt(false);
    const timer = window.setTimeout(() => {
      setDealt(true);
    }, Math.round(delay * 1000));
    return () => window.clearTimeout(timer);
  }, [cascadeKey, delay, prefersReduced]);

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const rect = containerRef.current?.getBoundingClientRect();
    const glare = glareRef.current;
    if (!rect || !glare) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    glare.style.setProperty("--mx", `${x.toFixed(1)}%`);
    glare.style.setProperty("--my", `${y.toFixed(1)}%`);
    glare.style.opacity = "1";
  }

  function handlePointerLeave() {
    if (glareRef.current) glareRef.current.style.opacity = "0";
  }

  function toggleFlip() {
    void playCardFlipSound();
    setFlipped((prev) => !prev);
  }

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 18, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        prefersReduced
          ? { duration: 0 }
          : {
              duration: 0.42,
              delay: Math.max(0, delay - 0.05),
              ease: [0.16, 1, 0.3, 1],
            }
      }
      className={cn("perspective-1200 relative", className)}
    >
      <button
        ref={containerRef}
        type="button"
        data-testid={testId}
        data-flipped={flipped ? "true" : "false"}
        data-dealt={dealt ? "true" : "false"}
        aria-pressed={flipped}
        aria-label={`${ariaLabel}. ${flipped ? "Showing details — tap to return." : "Tap to flip for details."}`}
        onClick={toggleFlip}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="group relative block h-full w-full cursor-pointer rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
      >
        <div
          className="preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: prefersReduced
              ? flipped
                ? "rotateY(180deg)"
                : "rotateY(0deg)"
              : !dealt
                ? "rotateY(-180deg) scale(0.96)"
                : flipped
                  ? "rotateY(180deg)"
                  : "rotateY(0deg)",
          }}
        >
          {/* Front Face (opaque surface prevents backface bleed-through) */}
          <div
            className={cn(
              "backface-hidden relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-4 transition-colors",
              isDark
                ? "border-white/15 bg-slate-900 text-white shadow-[0_14px_32px_-16px_rgba(0,0,0,0.65)] group-hover:border-white/30"
                : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-[0_10px_28px_-18px_rgba(15,23,42,0.22)] group-hover:border-[var(--glass-specular)]",
              faceClassName
            )}
          >
            {/* Specular pointer glare */}
            <span
              ref={glareRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200"
              style={{
                background: isDark
                  ? "radial-gradient(190px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.12), transparent 65%)"
                  : "radial-gradient(190px circle at var(--mx, 50%) var(--my, 50%), var(--glass-sheen), transparent 65%)",
              }}
            />
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full opacity-0 transition-opacity duration-150 group-hover:opacity-80 group-focus-visible:opacity-90",
                isDark
                  ? "bg-white/10 text-slate-300"
                  : "bg-[var(--panel-subtle)] text-muted"
              )}
            >
              <RotateCw className="h-3 w-3" />
            </span>
            <div className="relative z-10 flex h-full flex-col">{front}</div>
          </div>

          {/* Back Face (details / next action — also opaque so zero ghosting) */}
          <div
            className={cn(
              "backface-hidden rotate-y-180 absolute inset-0 flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-4",
              isDark
                ? "border-sky-400/35 bg-slate-800 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_34px_-16px_rgba(0,0,0,0.72)]"
                : "border-[var(--section-border)] bg-[var(--surface-solid)] text-foreground shadow-[inset_0_1px_0_var(--glass-outline),0_14px_30px_-16px_var(--primary-glow)]",
              faceClassName
            )}
          >
            {/* Subtle luminous corner tint on back face */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl"
              style={{
                background: isDark ? "#38bdf8" : "var(--primary)",
              }}
            />
            <div className="relative z-10 flex h-full flex-col justify-between">
              {back}
            </div>
          </div>
        </div>
      </button>
    </motion.div>
  );
}
