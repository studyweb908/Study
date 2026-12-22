"use client";

import { SlidersHorizontal } from "lucide-react";
import {
  QUIZ_COUNT_OPTIONS,
  QUIZ_FORMAT_PRESETS,
  QUIZ_QUESTION_TYPES,
  inferQuizFormatPreset,
  type QuizQuestionType,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type Difficulty = "Easy" | "Medium" | "Hard";

const DIFFICULTIES: { value: Difficulty; hint: string }[] = [
  { value: "Easy", hint: "Core recall" },
  { value: "Medium", hint: "Balanced" },
  { value: "Hard", hint: "Deep & tricky" },
];

export function QuizOptionsControls({
  difficulty,
  onDifficultyChange,
  questionCount,
  onQuestionCountChange,
  selectedTypes,
  onSelectedTypesChange,
  compact = false,
  testIdPrefix = "quiz-options",
}: {
  difficulty: Difficulty;
  onDifficultyChange: (next: Difficulty) => void;
  questionCount: number;
  onQuestionCountChange: (next: number) => void;
  selectedTypes: QuizQuestionType[];
  onSelectedTypesChange: (next: QuizQuestionType[]) => void;
  compact?: boolean;
  testIdPrefix?: string;
}) {
  const activePreset = inferQuizFormatPreset(selectedTypes);

  function toggleType(type: QuizQuestionType) {
    if (selectedTypes.includes(type)) {
      if (selectedTypes.length === 1) return;
      onSelectedTypesChange(selectedTypes.filter((t) => t !== type));
    } else {
      onSelectedTypesChange([...selectedTypes, type]);
    }
  }

  return (
    <div data-testid={testIdPrefix} className={cn("space-y-3.5", compact && "space-y-3")}>
      <div className="grid gap-3 md:grid-cols-2">
        {/* Difficulty Selector */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Difficulty
          </span>
          <div
            role="group"
            aria-label="Quiz difficulty"
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1"
          >
            {DIFFICULTIES.map((item) => {
              const active = difficulty === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  data-testid={`${testIdPrefix}-difficulty-${item.value.toLowerCase()}`}
                  aria-pressed={active}
                  onClick={() => onDifficultyChange(item.value)}
                  className={cn(
                    "flex min-h-9 flex-col items-center justify-center rounded-lg px-2 py-1 text-center transition sm:min-h-8",
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                      : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                  )}
                >
                  <span className="text-xs font-semibold leading-tight">{item.value}</span>
                  {!compact ? (
                    <span
                      className={cn(
                        "text-[10px] leading-tight",
                        active ? "opacity-80" : "opacity-70"
                      )}
                    >
                      {item.hint}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Count Selector (3 - 20) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Number of Questions
            </span>
            <span
              data-testid={`${testIdPrefix}-count-value`}
              className="font-mono text-xs font-bold tabular-nums text-foreground"
            >
              {questionCount} Qs
            </span>
          </div>
          <div className="space-y-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2">
            <div className="flex flex-wrap gap-1">
              {QUIZ_COUNT_OPTIONS.map((count) => {
                const active = questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    data-testid={`${testIdPrefix}-count-${count}`}
                    aria-pressed={active}
                    onClick={() => onQuestionCountChange(count)}
                    className={cn(
                      "min-h-8 flex-1 rounded-lg px-2 py-1 font-mono text-xs font-semibold tabular-nums transition sm:min-h-7",
                      active
                        ? "bg-foreground text-background shadow-xs"
                        : "bg-[var(--surface-solid)]/60 text-muted hover:text-foreground"
                    )}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 px-1">
              <span className="font-mono text-[10px] text-muted">3</span>
              <input
                type="range"
                min={3}
                max={20}
                step={1}
                aria-label="Custom number of quiz questions"
                value={questionCount}
                onChange={(e) => onQuestionCountChange(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-foreground"
              />
              <span className="font-mono text-[10px] text-muted">20</span>
            </div>
          </div>
        </div>
      </div>

      {/* Format Presets */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Quiz Format Preset
          </span>
          <span className="text-[11px] text-muted">
            {activePreset === "custom"
              ? `Custom mix (${selectedTypes.length} format${selectedTypes.length === 1 ? "" : "s"})`
              : QUIZ_FORMAT_PRESETS.find((p) => p.id === activePreset)?.description}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUIZ_FORMAT_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`${testIdPrefix}-preset-${preset.id}`}
                aria-pressed={active}
                onClick={() => onSelectedTypesChange([...preset.types])}
                className={cn(
                  "min-h-9 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-8",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:border-foreground/25 hover:text-foreground"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Multi-Type Fine Tuning */}
      <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/65 p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-muted">
          <SlidersHorizontal className="h-3 w-3" />
          <span>Fine-tune included question types (tap to mix &amp; match)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUIZ_QUESTION_TYPES.map((qt) => {
            const active = selectedTypes.includes(qt.value);
            return (
              <button
                key={qt.value}
                type="button"
                data-testid={`${testIdPrefix}-type-${qt.value}`}
                aria-pressed={active}
                onClick={() => toggleType(qt.value)}
                className={cn(
                  "min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition sm:min-h-7",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                )}
              >
                {qt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
