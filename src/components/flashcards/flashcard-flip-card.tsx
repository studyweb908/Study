"use client";

import type { KeyboardEvent } from "react";
import { RotateCw } from "lucide-react";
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
            className="pointer-events-none absolute inset-x-5 -bottom-3 h-8 rounded-[26px] border border-[var(--panel-border)] bg-[var(--surface)] opacity-75 backdrop-blur-md transition-transform duration-300 sm:inset-x-6"
          />
          {total > 2 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 -bottom-5 h-6 rounded-[22px] border border-[var(--panel-border)] bg-[var(--surface)] opacity-45 backdrop-blur-md sm:inset-x-12"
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
        className="flashcard-scene group relative h-[270px] w-full min-w-0 cursor-pointer touch-manipulation rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--background)] sm:h-[360px]"
      >
        <div
          data-flipped={flipped ? "true" : "false"}
          className="flashcard-inner"
        >
          <div
            aria-hidden={flipped}
            className={cn(
              "flashcard-face flashcard-face-front glass-panel flex min-w-0 flex-col justify-between rounded-[28px] p-4 text-left transition-shadow duration-300 group-hover:shadow-[var(--glass-shadow-hover)] sm:p-8",
              flipped ? "pointer-events-none" : "pointer-events-auto"
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-3 text-xs text-muted">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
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

            <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-4 text-center scrollbar-thin sm:px-2">
              <h2 className="max-w-xl text-balance break-words text-lg font-semibold leading-snug tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
                {question}
              </h2>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3.5 text-xs text-muted sm:pt-4">
              <span className="truncate">
                <span className="sm:hidden">Tap card to flip</span>
                <span className="hidden sm:inline">Click card or press Space to flip</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:translate-x-0.5">
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Reveal answer
              </span>
            </div>
          </div>

          <div
            aria-hidden={!flipped}
            className={cn(
              "flashcard-face flashcard-face-back flex min-w-0 flex-col justify-between rounded-[28px] border border-[var(--glass-specular)] bg-[var(--surface-elevated)] p-4 text-left shadow-[var(--glass-shadow-hover)] backdrop-blur-2xl sm:p-8",
              flipped ? "pointer-events-auto" : "pointer-events-none"
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-3 text-xs text-muted">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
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

            <div className="my-auto flex flex-col items-center justify-center overflow-y-auto px-1 py-4 text-center scrollbar-thin sm:px-2">
              <p className="max-w-xl text-balance break-words text-base font-medium leading-relaxed text-foreground [overflow-wrap:anywhere] sm:text-xl">
                {answer}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3.5 text-xs text-muted sm:pt-4">
              <span className="truncate">
                <span className="sm:hidden">Tap to show question</span>
                <span className="hidden sm:inline">Click card to return to question</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-foreground transition-transform duration-200 group-hover:-translate-x-0.5">
                <RotateCw className="h-3.5 w-3.5 -scale-x-100" aria-hidden="true" />
                Show question
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
