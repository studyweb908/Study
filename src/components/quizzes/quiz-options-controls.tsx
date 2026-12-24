"use client";

import { Check } from "lucide-react";
import {
  QUIZ_COUNT_OPTIONS,
  QUIZ_FORMAT_PRESETS,
  QUIZ_QUESTION_TYPES,
  inferQuizFormatPreset,
  type QuizQuestionType,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type Difficulty = "Easy" | "Medium" | "Hard";

const DIFFICULTIES: { value: Difficulty; hint: string; dotClass: string }[] = [
  { value: "Easy", hint: "Core recall", dotClass: "bg-emerald-500" },
  { value: "Medium", hint: "Balanced", dotClass: "bg-amber-500" },
  { value: "Hard", hint: "Deep & tricky", dotClass: "bg-rose-500" },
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
  const presetDescription =
    activePreset === "custom"
      ? `Custom mix (${selectedTypes.length} active)`
      : QUIZ_FORMAT_PRESETS.find((p) => p.id === activePreset)?.description || "";

  function toggleType(type: QuizQuestionType) {
    if (selectedTypes.includes(type)) {
      if (selectedTypes.length === 1) return;
      onSelectedTypesChange(selectedTypes.filter((t) => t !== type));
    } else {
      onSelectedTypesChange([...selectedTypes, type]);
    }
  }

  return (
    <div
      data-testid={testIdPrefix}
      className={cn("divide-y divide-[var(--panel-divider)]", compact ? "text-xs" : "")}
    >
      {/* Row 1: Difficulty + Question Count */}
      <div className={cn("grid gap-3 pb-3 sm:gap-4 lg:grid-cols-12", compact && "pb-2.5")}>
        {/* Difficulty */}
        <div className="lg:col-span-5">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Difficulty
          </span>
          <div
            role="group"
            aria-label="Quiz difficulty"
            className="grid grid-cols-3 gap-1.5"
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
                    "flex flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left transition",
                    compact ? "min-h-8" : "min-h-9 sm:min-h-[42px]",
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 text-foreground ring-1 ring-[var(--primary)]/35"
                      : "border-[var(--panel-border)] bg-transparent text-muted hover:border-foreground/25 hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold leading-tight">
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", item.dotClass)} />
                    <span>{item.value}</span>
                  </span>
                  {!compact ? (
                    <span className="mt-0.5 text-[10px] leading-tight text-muted">
                      {item.hint}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Count */}
        <div className="lg:col-span-7">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Questions
            </span>
            <span
              data-testid={`${testIdPrefix}-count-value`}
              className="font-mono text-xs font-semibold tabular-nums text-[var(--primary)]"
            >
              {questionCount} Qs
            </span>
          </div>
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1">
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
                      "flex h-8 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition sm:h-7",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "border-[var(--panel-border)] bg-transparent text-muted hover:border-foreground/25 hover:text-foreground"
                    )}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tabular-nums text-muted">3</span>
              <input
                type="range"
                min={3}
                max={20}
                step={1}
                aria-label="Custom number of quiz questions"
                value={questionCount}
                onChange={(e) => onQuestionCountChange(Number(e.target.value))}
                className="h-1 w-full cursor-pointer accent-[var(--primary)]"
              />
              <span className="font-mono text-[10px] tabular-nums text-muted">20</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Quiz Format Presets */}
      <div className={cn("py-3", compact && "py-2.5")}>
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Quiz Format
          </span>
          <span className="text-[11px] text-muted">{presetDescription}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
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
                  "flex min-h-8 items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)]/10 font-semibold text-foreground ring-1 ring-[var(--primary)]/30"
                    : "border-[var(--panel-border)] bg-transparent text-muted hover:border-foreground/25 hover:text-foreground"
                )}
              >
                <span className="truncate">{preset.label}</span>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Fine-Tune Question Mix */}
      <div className={cn("pt-3", compact && "pt-2.5")}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Question Mix
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {selectedTypes.length}/{QUIZ_QUESTION_TYPES.length} active
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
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
                  "flex min-h-8 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition",
                  active
                    ? "border-foreground/35 bg-[var(--panel-subtle)] font-medium text-foreground"
                    : "border-[var(--panel-border)] bg-transparent text-muted hover:border-foreground/20 hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition",
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "border-muted/50 bg-transparent"
                  )}
                >
                  {active ? <Check className="h-2.5 w-2.5 stroke-[2.5]" /> : null}
                </span>
                <span className="truncate">{qt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
