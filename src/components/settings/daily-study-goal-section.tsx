"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Clock3, Flame } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { authApi } from "@/lib/api";
import {
  DAILY_STUDY_GOAL_PRESETS,
  MAX_DAILY_STUDY_GOAL_MINUTES,
  MIN_DAILY_STUDY_GOAL_MINUTES,
  formatStudyDuration,
  normalizeDailyStudyGoalMinutes,
} from "@/lib/dashboard-calendar";
import { primeStreakAudio } from "@/lib/streak-sound";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function getGoalPaceTier(minutes: number): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (minutes <= 9) {
    return {
      label: "Quick Warmup",
      badgeClass:
        "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
      barClass: "from-sky-500 to-cyan-500",
    };
  }
  if (minutes <= 25) {
    return {
      label: "Recommended Focus",
      badgeClass:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      barClass: "from-emerald-500 to-teal-500",
    };
  }
  if (minutes <= 60) {
    return {
      label: "Deep Study Block",
      badgeClass:
        "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      barClass: "from-amber-500 to-orange-500",
    };
  }
  return {
    label: "Intensive Marathon",
    badgeClass:
      "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
    barClass: "from-indigo-500 to-violet-500",
  };
}

/**
 * Daily study duration goal editor in Settings -> Streak & Daily Goal.
 * Combines The Outsiders (Shots 1475923389) live scrubbable slider + dynamic tier badge
 * with quick presets and exact custom minute entry, synced immediately to +1 streak logic.
 */
export function DailyStudyGoalSection() {
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const {
    todayKey,
    todaySeconds,
    goalMinutes,
    goalCompletedToday,
    remainingSeconds,
    percentComplete,
    flushStudyTime,
    handleGoalUpdated,
  } = useStudyTime();

  const savedGoal = normalizeDailyStudyGoalMinutes(
    user?.preferences?.dailyStudyGoalMinutes ?? goalMinutes
  );

  const [draftMinutes, setDraftMinutes] = useState<string>(String(savedGoal));
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setDraftMinutes(String(savedGoal));
  }, [savedGoal]);

  const parsedDraft = Number(draftMinutes);
  const activeDraftMinutes = Number.isFinite(parsedDraft)
    ? Math.max(
        MIN_DAILY_STUDY_GOAL_MINUTES,
        Math.min(MAX_DAILY_STUDY_GOAL_MINUTES, Math.round(parsedDraft))
      )
    : savedGoal;
  const sliderMinutes = Math.min(120, activeDraftMinutes);
  const sliderPercent = Math.round(((sliderMinutes - 1) / 119) * 100);
  const paceTier = getGoalPaceTier(activeDraftMinutes);
  const hasUnsavedCustomGoal = activeDraftMinutes !== savedGoal;

  async function saveGoalMinutes(rawValue: number) {
    setErrorMessage("");
    setStatusMessage("");
    primeStreakAudio();

    if (
      !Number.isFinite(rawValue) ||
      rawValue < MIN_DAILY_STUDY_GOAL_MINUTES ||
      rawValue > MAX_DAILY_STUDY_GOAL_MINUTES
    ) {
      setErrorMessage(
        `Enter a daily study goal between ${MIN_DAILY_STUDY_GOAL_MINUTES} and ${MAX_DAILY_STUDY_GOAL_MINUTES} minutes.`
      );
      return;
    }

    const nextMinutes = normalizeDailyStudyGoalMinutes(rawValue);
    setDraftMinutes(String(nextMinutes));
    setSaving(true);

    try {
      await flushStudyTime();
      const res = await authApi.updateProfile({
        preferences: {
          dailyStudyGoalMinutes: nextMinutes,
        },
        ...(todayKey ? { clientDateKey: todayKey } : {}),
      });
      await handleGoalUpdated(res.user, res.goalNewlyCompleted);
      setStatusMessage(
        res.goalNewlyCompleted
          ? `Daily goal set to ${nextMinutes} min — today's study time already hit it! +1 streak earned.`
          : `Daily study goal updated to ${nextMinutes} min per day.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save daily study goal."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    void saveGoalMinutes(Number(draftMinutes));
  }

  return (
    <section
      id="daily-study-goal"
      data-testid="daily-study-goal-section"
      className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/12 text-amber-600 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300">
            <Clock3 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Daily Study Time Goal
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Spend your daily target time reading or studying in StudyWeb to add
              +1 to your streak and trigger your celebration.
            </p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums",
            goalCompletedToday
              ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground"
          )}
        >
          {goalCompletedToday ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Flame className="h-3.5 w-3.5 text-amber-500" />
          )}
          {savedGoal} min / day
        </span>
      </div>

      {/* Live today study timer progress */}
      <div className="mt-4 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground">
            Studied today:{" "}
            <span className="font-mono font-semibold tabular-nums">
              {formatStudyDuration(todaySeconds)}
            </span>{" "}
            <span className="text-muted">/ {savedGoal}m goal</span>
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-muted">
            {goalCompletedToday
              ? "Completed (+1 streak)"
              : `${formatStudyDuration(remainingSeconds)} left · ${percentComplete}%`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Today's study time goal progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentComplete}
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--panel-subtle)]"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              goalCompletedToday
                ? "bg-emerald-500 dark:bg-emerald-400"
                : "bg-gradient-to-r from-[var(--primary)] to-amber-500"
            )}
            style={{ width: `${percentComplete}%` }}
          />
        </div>
      </div>

      {/* Interactive Scrubber Slider + Pace Tier (The Outsiders Shots 1475923389) */}
      <div className="mt-4 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold tabular-nums text-foreground">
              {activeDraftMinutes}
            </span>
            <span className="text-xs font-medium text-muted">min / day target</span>
          </div>
          <motion.span
            key={paceTier.label}
            initial={prefersReduced ? false : { opacity: 0.5, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
              paceTier.badgeClass
            )}
          >
            {paceTier.label}
          </motion.span>
        </div>

        <div className="mt-3">
          <div className="relative flex h-6 items-center">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--panel-subtle)]">
              <div
                className={cn(
                  "h-full rounded-full bg-gradient-to-r transition-all duration-150",
                  paceTier.barClass
                )}
                style={{ width: `${sliderPercent}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Scrub daily study goal minutes"
              data-testid="daily-goal-slider"
              min={1}
              max={120}
              step={1}
              value={sliderMinutes}
              disabled={saving}
              onChange={(e) => {
                setDraftMinutes(e.target.value);
                setErrorMessage("");
                setStatusMessage("");
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--primary)] bg-[var(--surface-solid)] shadow-sm transition-all duration-75"
              style={{ left: `${sliderPercent}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
            <span>1m</span>
            <span>60m</span>
            <span>120m+</span>
          </div>
        </div>
      </div>

      {/* Quick duration presets */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-medium text-muted">
          Quick presets
        </p>
        <div className="flex flex-wrap gap-2">
          {DAILY_STUDY_GOAL_PRESETS.map((mins) => {
            const active = savedGoal === mins;
            return (
              <button
                key={mins}
                type="button"
                disabled={saving}
                aria-pressed={active}
                data-testid={`daily-goal-preset-${mins}`}
                onClick={() => void saveGoalMinutes(mins)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition sm:min-h-9",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                    : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                )}
              >
                {mins} min
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom minutes form */}
      <form
        onSubmit={handleCustomSubmit}
        className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="daily-study-goal-minutes-input"
            className="mb-1.5 block text-xs font-medium text-muted"
          >
            Or enter custom daily minutes ({MIN_DAILY_STUDY_GOAL_MINUTES}–
            {MAX_DAILY_STUDY_GOAL_MINUTES} min)
          </label>
          <Input
            id="daily-study-goal-minutes-input"
            data-testid="daily-goal-custom-input"
            type="number"
            min={MIN_DAILY_STUDY_GOAL_MINUTES}
            max={MAX_DAILY_STUDY_GOAL_MINUTES}
            value={draftMinutes}
            disabled={saving}
            onChange={(e) => {
              setDraftMinutes(e.target.value);
              setErrorMessage("");
            }}
            className="font-mono text-base sm:text-sm"
          />
        </div>
        <Button
          type="submit"
          data-testid="save-daily-goal-button"
          disabled={saving || !draftMinutes.trim()}
          className={cn(
            "h-11 w-full shrink-0 transition-all sm:h-10 sm:w-auto",
            hasUnsavedCustomGoal && "ring-2 ring-amber-500/40"
          )}
        >
          {saving
            ? "Saving…"
            : hasUnsavedCustomGoal
              ? `Save ${activeDraftMinutes}m goal`
              : "Save daily goal"}
        </Button>
      </form>

      {statusMessage ? (
        <div
          role="status"
          data-testid="daily-goal-status"
          className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
        >
          {errorMessage}
        </div>
      ) : null}
    </section>
  );
}
