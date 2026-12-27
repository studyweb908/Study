"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  ListChecks,
  Minus,
  Plus,
  SlidersHorizontal,
  Sparkles,
  ToggleLeft,
} from "lucide-react";
import {
  QUIZ_FORMAT_PRESETS,
  QUIZ_QUESTION_TYPES,
  inferQuizFormatPreset,
  type QuizQuestionType,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type Difficulty = "Easy" | "Medium" | "Hard";

const DIFFICULTIES: {
  value: Difficulty;
  hint: string;
  activeClass: string;
}[] = [
  {
    value: "Easy",
    hint: "Core recall",
    activeClass:
      "border-emerald-500/60 bg-emerald-500/12 text-foreground ring-1 ring-emerald-500/35",
  },
  {
    value: "Medium",
    hint: "Balanced",
    activeClass:
      "border-[var(--primary)] bg-[var(--primary)]/12 text-foreground ring-1 ring-[var(--primary)]/35",
  },
  {
    value: "Hard",
    hint: "Deep & tricky",
    activeClass:
      "border-rose-500/60 bg-rose-500/12 text-foreground ring-1 ring-rose-500/35",
  },
];

const QUICK_COUNTS = [5, 8, 10, 15, 20] as const;

const PRIMARY_STYLE_CARDS: {
  id: "mixed" | "mcq" | "true_false" | "deep";
  label: string;
  subtitle: string;
  icon: typeof Sparkles;
  types: QuizQuestionType[];
}[] = [
  {
    id: "mixed",
    label: "Smart Mix",
    subtitle: "All core types",
    icon: Layers,
    types: ["mcq", "true_false", "fill_blank", "match"],
  },
  {
    id: "mcq",
    label: "Multiple Choice",
    subtitle: "4-option flow",
    icon: ListChecks,
    types: ["mcq"],
  },
  {
    id: "true_false",
    label: "True / False",
    subtitle: "Quick checks",
    icon: ToggleLeft,
    types: ["true_false"],
  },
  {
    id: "deep",
    label: "Deep Reasoning",
    subtitle: "Open & applied",
    icon: Sparkles,
    types: ["scenario", "conceptual"],
  },
];

const EXTRA_PRESET_IDS = new Set(["all", "fill_blank", "match", "short"]);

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
  const [showCustomize, setShowCustomize] = useState(false);
  const activePreset = inferQuizFormatPreset(selectedTypes);
  const extraPresets = QUIZ_FORMAT_PRESETS.filter((p) =>
    EXTRA_PRESET_IDS.has(p.id)
  );

  function toggleType(type: QuizQuestionType) {
    if (selectedTypes.includes(type)) {
      if (selectedTypes.length === 1) return;
      onSelectedTypesChange(selectedTypes.filter((t) => t !== type));
    } else {
      onSelectedTypesChange([...selectedTypes, type]);
    }
  }

  function stepCount(delta: number) {
    const next = Math.max(3, Math.min(20, questionCount + delta));
    onQuestionCountChange(next);
  }

  return (
    <div
      data-testid={testIdPrefix}
      className={cn("space-y-4", compact && "space-y-3 text-xs")}
    >
      {/* Question Style — Fast visual picker */}
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">
            Question style
          </span>
          <span className="text-[11px] text-muted">
            {selectedTypes.length} active format
            {selectedTypes.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {PRIMARY_STYLE_CARDS.map((card) => {
            const active = activePreset === card.id;
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`${testIdPrefix}-preset-${card.id}`}
                aria-pressed={active}
                onClick={() => onSelectedTypesChange([...card.types])}
                className={cn(
                  "flex touch-manipulation flex-col items-start gap-1.5 rounded-2xl border p-2.5 text-left transition sm:flex-row sm:items-start sm:gap-2.5 sm:p-3",
                  compact ? "min-h-11" : "min-h-[64px] sm:min-h-[60px]",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)]/10 text-foreground ring-1 ring-[var(--primary)]/35"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/45 text-muted hover:border-foreground/25 hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition sm:mt-0.5 sm:h-8 sm:w-8",
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "bg-[var(--surface-solid)] text-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="min-w-0 w-full flex-1">
                  <span className="block text-xs font-semibold leading-tight text-foreground sm:text-[13px]">
                    {card.label}
                  </span>
                  {!compact ? (
                    <span className="mt-0.5 block text-[11px] leading-tight text-muted">
                      {card.subtitle}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty & Length row */}
      <div className="grid gap-3.5 sm:grid-cols-12">
        {/* Difficulty */}
        <div className="sm:col-span-6">
          <span className="mb-2 block text-xs font-semibold text-foreground">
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
                    "flex touch-manipulation flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition",
                    compact ? "min-h-10" : "min-h-12",
                    active
                      ? item.activeClass
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/40 text-muted hover:border-foreground/25 hover:text-foreground"
                  )}
                >
                  <span className="text-xs font-semibold leading-tight text-foreground">
                    {item.value}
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

        {/* Question Length */}
        <div className="sm:col-span-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              Questions
            </span>
            <span
              data-testid={`${testIdPrefix}-count-value`}
              className="font-mono text-xs font-semibold tabular-nums text-[var(--primary)]"
            >
              {questionCount} Qs
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              aria-label="Decrease question count"
              onClick={() => stepCount(-1)}
              disabled={questionCount <= 3}
              className="flex h-10 w-8 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/45 text-foreground transition hover:border-foreground/25 disabled:opacity-40 sm:h-10 sm:w-9"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <div className="grid min-w-0 flex-1 grid-cols-5 gap-1">
              {QUICK_COUNTS.map((count) => {
                const active = questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    data-testid={`${testIdPrefix}-count-${count}`}
                    aria-pressed={active}
                    onClick={() => onQuestionCountChange(count)}
                    className={cn(
                      "flex h-10 min-w-0 items-center justify-center rounded-xl border font-mono text-xs font-semibold tabular-nums transition",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/45 text-muted hover:border-foreground/25 hover:text-foreground"
                    )}
                  >
                    {count}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Increase question count"
              onClick={() => stepCount(1)}
              disabled={questionCount >= 20}
              className="flex h-10 w-8 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/45 text-foreground transition hover:border-foreground/25 disabled:opacity-40 sm:h-10 sm:w-9"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible fine-tuning */}
      <div className="border-t border-[var(--panel-divider)] pt-2.5">
        <button
          type="button"
          data-testid={`${testIdPrefix}-customize-toggle`}
          aria-expanded={showCustomize}
          onClick={() => setShowCustomize((prev) => !prev)}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-9"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>Customize exact question mix</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
            <span>
              {selectedTypes.length}/{QUIZ_QUESTION_TYPES.length}
            </span>
            {showCustomize ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        {showCustomize ? (
          <div className="mt-2.5 space-y-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/35 p-3">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {extraPresets.map((preset) => {
                const active = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`${testIdPrefix}-preset-${preset.id}`}
                    aria-pressed={active}
                    onClick={() => onSelectedTypesChange([...preset.types])}
                    className={cn(
                      "flex min-h-10 items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition sm:min-h-8",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)]/10 font-semibold text-foreground"
                        : "border-[var(--panel-border)] bg-[var(--surface-solid)]/60 text-muted hover:border-foreground/25 hover:text-foreground"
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
                      "flex min-h-10 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition sm:min-h-8",
                      active
                        ? "border-foreground/35 bg-[var(--surface-solid)] font-medium text-foreground"
                        : "border-[var(--panel-border)] bg-transparent text-muted hover:border-foreground/20 hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-muted/50 bg-transparent"
                      )}
                    >
                      {active ? (
                        <Check className="h-3 w-3 stroke-[2.5]" />
                      ) : null}
                    </span>
                    <span className="truncate">{qt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
