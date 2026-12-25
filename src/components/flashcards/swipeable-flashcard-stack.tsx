"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { RotateCw } from "lucide-react";
import { resolveSwipeCommit } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

export type SwipeCardItem = {
  id: string;
  question: string;
  answer: string;
  deckName?: string;
};

type SwipeableFlashcardStackProps = {
  cards: SwipeCardItem[];
  currentIndex: number;
  flipped: boolean;
  onFlip: () => void;
  onSwipeRight: () => void;
  onSwipeLeft: () => void;
  rightLabel?: string;
  leftLabel?: string;
  disableSwipeLeft?: boolean;
  disableSwipeRight?: boolean;
  disabled?: boolean;
  className?: string;
};

const SWIPE_THRESHOLD_PX = 112;

/**
 * Swypn-inspired 3-layer spatial card stack (open-ui ref 1783809856):
 * - Real 2nd card peeking behind top card, scaling 0.945 -> 1.0 as you drag
 * - Subtle 3rd card silhouette for stacked deck tangibility
 * - Velocity-aware horizontal drag with live tilted verdict stamps & crisp 3D flip
 */
export function SwipeableFlashcardStack({
  cards,
  currentIndex,
  flipped,
  onFlip,
  onSwipeRight,
  onSwipeLeft,
  rightLabel = "KNOWN",
  leftLabel = "REVIEW",
  disableSwipeLeft = false,
  disableSwipeRight = false,
  disabled = false,
  className,
}: SwipeableFlashcardStackProps) {
  const prefersReduced = useReducedMotion();
  const dragX = useMotionValue(0);
  const draggingRef = useRef(false);
  const committingRef = useRef(false);

  const activeCard = cards[currentIndex] ?? null;
  const nextCard =
    cards.length > 1
      ? cards[currentIndex + 1] ?? (currentIndex > 0 ? cards[0] : null)
      : null;
  const thirdCard = cards.length > 2 ? cards[currentIndex + 2] ?? cards[0] : null;

  useEffect(() => {
    committingRef.current = false;
    draggingRef.current = false;
    dragX.set(0);
  }, [activeCard?.id, currentIndex, dragX]);

  const rotateDeg = useTransform(dragX, [-220, 0, 220], [-12, 0, 12]);
  const rightStampOpacity = useTransform(dragX, [16, 108], [0, 1]);
  const leftStampOpacity = useTransform(dragX, [-108, -16], [1, 0]);
  const rightStampScale = useTransform(dragX, [16, 118], [0.85, 1.04]);
  const leftStampScale = useTransform(dragX, [-118, -16], [1.04, 0.85]);

  const nextScale = useTransform(dragX, [-135, 0, 135], [1, 0.945, 1]);
  const nextY = useTransform(dragX, [-135, 0, 135], [0, 12, 0]);
  const nextOpacity = useTransform(dragX, [-135, 0, 135], [1, 0.82, 1]);

  if (!activeCard) return null;

  const total = cards.length;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onFlip();
    }
  }

  function handleCardClick() {
    if (draggingRef.current || committingRef.current) return;
    onFlip();
  }

  function triggerCommit(direction: "left" | "right") {
    if (committingRef.current || disabled) return;
    if (direction === "left" && disableSwipeLeft) {
      animate(dragX, 0, { type: "spring", stiffness: 460, damping: 28 });
      return;
    }
    if (direction === "right" && disableSwipeRight) {
      animate(dragX, 0, { type: "spring", stiffness: 460, damping: 28 });
      return;
    }

    committingRef.current = true;
    const exitTarget = direction === "right" ? 440 : -440;
    const controls = animate(dragX, exitTarget, {
      type: "spring",
      stiffness: 340,
      damping: 30,
    });

    controls.then(() => {
      if (direction === "right") {
        onSwipeRight();
      } else {
        onSwipeLeft();
      }
      committingRef.current = false;
      dragX.set(0);
    });
  }

  return (
    <div
      data-testid="swipeable-flashcard-stack"
      className={cn("relative w-full min-w-0 select-none pb-5 pt-1", className)}
    >
      {/* Layer 3: Subtle bottom stack depth edge */}
      {thirdCard ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-0 h-[215px] translate-y-2 scale-[0.89] rounded-2xl border border-[var(--panel-border)] bg-[var(--surface)] opacity-45 backdrop-blur-md sm:inset-x-10 sm:h-[310px] sm:rounded-[26px]"
        />
      ) : null}

      {/* Layer 2: Real next card peeking behind top card */}
      {nextCard && nextCard.id !== activeCard.id ? (
        <motion.div
          aria-hidden="true"
          style={
            prefersReduced
              ? undefined
              : {
                  scale: nextScale,
                  y: nextY,
                  opacity: nextOpacity,
                }
          }
          className="pointer-events-none absolute inset-x-2 top-1 z-10 h-[215px] origin-bottom rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 shadow-[var(--glass-shadow)] sm:inset-x-3 sm:h-[310px] sm:rounded-[26px] sm:p-6"
        >
          <div className="flex items-center justify-between text-[11px] text-muted sm:text-xs">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground sm:text-[11px]">
              Up Next
            </span>
            {nextCard.deckName ? (
              <span className="truncate max-w-[60%] text-right">{nextCard.deckName}</span>
            ) : null}
          </div>
          <div className="mt-10 flex items-center justify-center px-4 text-center sm:mt-16">
            <p className="line-clamp-3 max-w-lg text-sm font-medium text-muted sm:text-base">
              {nextCard.question}
            </p>
          </div>
        </motion.div>
      ) : null}

      {/* Layer 1: Active draggable + 3D-flippable card */}
      <motion.div
        key={`${activeCard.id}-${currentIndex}`}
        drag={disabled || prefersReduced ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.88}
        style={
          prefersReduced
            ? undefined
            : {
                x: dragX,
                rotate: rotateDeg,
              }
        }
        onDragStart={() => {
          draggingRef.current = true;
        }}
        onDragEnd={(_event, info) => {
          const decision = resolveSwipeCommit(
            info.offset.x,
            info.velocity.x,
            SWIPE_THRESHOLD_PX,
            520
          );
          if (decision === "right") {
            triggerCommit("right");
          } else if (decision === "left") {
            triggerCommit("left");
          } else {
            animate(dragX, 0, {
              type: "spring",
              stiffness: 460,
              damping: 30,
            });
          }
          window.setTimeout(() => {
            draggingRef.current = false;
          }, 90);
        }}
        whileDrag={{ cursor: "grabbing" }}
        className="relative z-20 w-full cursor-grab touch-pan-y"
      >
        {/* Right-drag emerald stamp (Swypn-style angled stamp overlay) */}
        {!disableSwipeRight && !prefersReduced ? (
          <motion.div
            aria-hidden="true"
            style={{ opacity: rightStampOpacity, scale: rightStampScale }}
            className="pointer-events-none absolute left-5 top-5 z-30 -rotate-12 rounded-xl border-2 border-emerald-500/80 bg-emerald-500/15 px-3 py-1 backdrop-blur-md"
          >
            <span className="font-mono text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
              {rightLabel}
            </span>
          </motion.div>
        ) : null}

        {/* Left-drag amber stamp */}
        {!disableSwipeLeft && !prefersReduced ? (
          <motion.div
            aria-hidden="true"
            style={{ opacity: leftStampOpacity, scale: leftStampScale }}
            className="pointer-events-none absolute right-5 top-5 z-30 rotate-12 rounded-xl border-2 border-amber-500/80 bg-amber-500/15 px-3 py-1 backdrop-blur-md"
          >
            <span className="font-mono text-xs font-extrabold uppercase tracking-[0.18em] text-amber-800 dark:text-amber-300">
              {leftLabel}
            </span>
          </motion.div>
        ) : null}

        <div
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={
            flipped
              ? `Answer for card ${currentIndex + 1} of ${total}: ${activeCard.answer}. Click to flip back to question.`
              : `Question for card ${currentIndex + 1} of ${total}: ${activeCard.question}. Click to flip and reveal answer.`
          }
          onClick={handleCardClick}
          onKeyDown={handleKeyDown}
          className="flashcard-scene group relative h-[215px] w-full min-w-0 cursor-pointer touch-manipulation rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--background)] sm:h-[310px] sm:rounded-[26px]"
        >
          <div
            data-flipped={flipped ? "true" : "false"}
            className="flashcard-inner"
          >
            <div
              aria-hidden={flipped}
              className={cn(
                "flashcard-face flashcard-face-front flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-left shadow-[var(--glass-shadow)] transition-shadow duration-300 group-hover:shadow-[var(--glass-shadow-hover)] sm:rounded-[26px] sm:p-6",
                flipped ? "pointer-events-none" : "pointer-events-auto"
              )}
            >
              <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted sm:text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground sm:text-[11px]">
                    Question
                  </span>
                  {activeCard.deckName ? (
                    <>
                      <span aria-hidden="true" className="shrink-0">
                        ·
                      </span>
                      <span className="truncate">{activeCard.deckName}</span>
                    </>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono tabular-nums">
                  {currentIndex + 1} / {total}
                </span>
              </div>

              <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-2.5 text-center scrollbar-thin sm:px-2 sm:py-4">
                <h2 className="max-w-xl text-balance break-words text-base font-semibold leading-snug tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-xl">
                  {activeCard.question}
                </h2>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2.5 text-[11px] text-muted sm:pt-3 sm:text-xs">
                <span className="truncate">
                  <span className="sm:hidden">Tap to flip · Swipe to sort</span>
                  <span className="hidden sm:inline">
                    Drag left/right or click card to reveal answer
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:translate-x-0.5">
                  <RotateCw className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Reveal answer
                </span>
              </div>
            </div>

            <div
              aria-hidden={!flipped}
              className={cn(
                "flashcard-face flashcard-face-back flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-left shadow-[var(--glass-shadow-hover)] sm:rounded-[26px] sm:p-6",
                flipped ? "pointer-events-auto" : "pointer-events-none"
              )}
            >
              <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted sm:text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground sm:text-[11px]">
                    Answer
                  </span>
                  {activeCard.deckName ? (
                    <>
                      <span aria-hidden="true" className="shrink-0">
                        ·
                      </span>
                      <span className="truncate">{activeCard.deckName}</span>
                    </>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono tabular-nums">
                  {currentIndex + 1} / {total}
                </span>
              </div>

              <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-2.5 text-center scrollbar-thin sm:px-2 sm:py-4">
                <p className="max-w-xl text-balance break-words text-sm font-medium leading-relaxed text-foreground [overflow-wrap:anywhere] sm:text-lg">
                  {activeCard.answer}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2.5 text-[11px] text-muted sm:pt-3 sm:text-xs">
                <span className="truncate">
                  <span className="sm:hidden">Swipe left: {leftLabel} · right: {rightLabel}</span>
                  <span className="hidden sm:inline">
                    Swipe ← {leftLabel} · Swipe → {rightLabel}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:-translate-x-0.5">
                  <RotateCw className="h-3 w-3 -scale-x-100 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Show question
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
