"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCw } from "lucide-react";
import { playCardFlipSound } from "@/lib/phase2-sound";
import { cn } from "@/lib/utils";

export type FlashcardFlipCardProps = {
  question: string;
  answer: string;
  index: number;
  total: number;
  flipped: boolean;
  onFlip: () => void;
  deckName?: string;
  className?: string;
};

export function FlashcardFlipCard({
  question,
  answer,
  index,
  total,
  flipped,
  onFlip,
  deckName,
  className,
}: FlashcardFlipCardProps) {
  const prefersReduced = useReducedMotion();
  const [flipBounce, setFlipBounce] = useState(false);
  const prevFlippedRef = useRef(flipped);
  const prevIndexRef = useRef(index);

  useEffect(() => {
    if (prevIndexRef.current !== index) {
      prevIndexRef.current = index;
      prevFlippedRef.current = flipped;
      setFlipBounce(false);
      return;
    }
    if (prevFlippedRef.current !== flipped) {
      prevFlippedRef.current = flipped;
      void playCardFlipSound();
      if (!prefersReduced) {
        setFlipBounce(true);
        const timer = window.setTimeout(() => setFlipBounce(false), 210);
        return () => window.clearTimeout(timer);
      }
    }
  }, [index, flipped, prefersReduced]);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onFlip();
    }
  }

  return (
    <div className={cn("relative w-full min-w-0 select-none", className)}>
      {total > 1 ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 -bottom-3 h-8 rounded-[26px] border border-[var(--panel-border)] bg-[var(--surface-solid)] opacity-75 transition-transform duration-300 sm:inset-x-6"
          />
          {total > 2 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 -bottom-5 h-6 rounded-[22px] border border-[var(--panel-border)] bg-[var(--surface-solid)] opacity-50 sm:inset-x-12"
            />
          ) : null}
        </>
      ) : null}

      <div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={
          flipped
            ? `Answer for card ${index + 1} of ${total}: ${answer}. Click to flip back to question.`
            : `Question for card ${index + 1} of ${total}: ${question}. Click to flip and reveal answer.`
        }
        onClick={onFlip}
        onKeyDown={handleKeyDown}
        style={{ perspective: "1400px" }}
        className="group relative h-[215px] w-full min-w-0 cursor-pointer touch-manipulation rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--background)] sm:h-[310px] sm:rounded-[26px]"
      >
        <motion.div
          data-flipped={flipped ? "true" : "false"}
          animate={{
            rotateY: flipped ? 180 : 0,
            scale: flipBounce ? 1.028 : 1,
          }}
          transition={
            prefersReduced
              ? { duration: 0.01 }
              : {
                  rotateY: {
                    type: "spring",
                    stiffness: 280,
                    damping: 24,
                    mass: 0.85,
                  },
                  scale: { duration: 0.22, ease: "easeOut" },
                }
          }
          style={{
            transformStyle: "preserve-3d",
            position: "relative",
            width: "100%",
            height: "100%",
          }}
        >
          <div
            aria-hidden={flipped}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(0deg) translateZ(1px)",
            }}
            className={cn(
              "absolute inset-0 flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-left shadow-[var(--glass-shadow)] transition-shadow duration-300 group-hover:shadow-[var(--glass-shadow-hover)] sm:rounded-[26px] sm:p-6",
              flipped ? "pointer-events-none" : "pointer-events-auto"
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted sm:text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground sm:text-[11px]">
                  Question
                </span>
                {deckName ? (
                  <>
                    <span aria-hidden="true" className="shrink-0">
                      ·
                    </span>
                    <span className="truncate">{deckName}</span>
                  </>
                ) : null}
              </div>
              <span className="shrink-0 font-mono tabular-nums">
                {index + 1} / {total}
              </span>
            </div>

            <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-2.5 text-center scrollbar-thin sm:px-2 sm:py-4">
              <h2 className="max-w-xl text-balance break-words text-base font-semibold leading-snug tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-xl">
                {question}
              </h2>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2.5 text-[11px] text-muted sm:pt-3 sm:text-xs">
              <span className="truncate">
                <span className="sm:hidden">Tap card to flip</span>
                <span className="hidden sm:inline">Click card or press Space to flip</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:translate-x-0.5">
                <RotateCw className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Reveal answer
              </span>
            </div>
          </div>

          <div
            aria-hidden={!flipped}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg) translateZ(1px)",
            }}
            className={cn(
              "absolute inset-0 flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-left shadow-[var(--glass-shadow-hover)] sm:rounded-[26px] sm:p-6",
              flipped ? "pointer-events-auto" : "pointer-events-none"
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted sm:text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 sm:text-[11px]">
                  Answer
                </span>
                {deckName ? (
                  <>
                    <span aria-hidden="true" className="shrink-0">
                      ·
                    </span>
                    <span className="truncate">{deckName}</span>
                  </>
                ) : null}
              </div>
              <span className="shrink-0 font-mono tabular-nums">
                {index + 1} / {total}
              </span>
            </div>

            <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-2.5 text-center scrollbar-thin sm:px-2 sm:py-4">
              <p className="max-w-xl text-balance break-words text-sm font-medium leading-relaxed text-foreground [overflow-wrap:anywhere] sm:text-lg">
                {answer}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2.5 text-[11px] text-muted sm:pt-3 sm:text-xs">
              <span className="truncate">
                <span className="sm:hidden">Tap to show question</span>
                <span className="hidden sm:inline">Click card to return to question</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:-translate-x-0.5">
                <RotateCw className="h-3 w-3 -scale-x-100 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Show question
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
