"use client";

import { useId, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Flame, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { authApi } from "@/lib/api";
import {
  MAX_DAILY_STUDY_GOAL_MINUTES,
  MIN_DAILY_STUDY_GOAL_MINUTES,
  normalizeDailyStudyGoalMinutes,
} from "@/lib/dashboard-calendar";
import { getAdaptiveGoalZone } from "@/lib/study-engagement";
import { triggerLightHaptic } from "@/lib/phase1-motion";
import { primeStreakAudio } from "@/lib/streak-sound";
import { cn } from "@/lib/utils";

type AdaptiveGoalTunerProps = {
  compact?: boolean;
  onSaved?: (minutes: number) => void;
  className?: string;
};

const COMPACT_PRESETS = [10, 20, 35, 60] as const;

/**
 * Gentler Streak-inspired adaptive daily goal tuner (`21ar/open-ui Shots 1246765491`).
 * Uses a real native <input type="range"> per Modern Web Guidance with zone-responsive
 * track fill, contextual badge, output estimates, and color-shifting Commit button.
 */
export function AdaptiveGoalTuner({
  compact = false,
  onSaved,
  className,
}: AdaptiveGoalTunerProps) {
  const sliderId = useId();
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const { todayKey, goalMinutes, flushStudyTime, handleGoalUpdated } =
    useStudyTime();

  const savedGoal = normalizeDailyStudyGoalMinutes(
    user?.preferences?.dailyStudyGoalMinutes ?? goalMinutes
  );

  const [editedMinutes, setEditedMinutes] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  const sliderMinutes = Math.max(
    MIN_DAILY_STUDY_GOAL_MINUTES,
    Math.min(120, Math.round(editedMinutes ?? savedGoal))
  );
  const zone = getAdaptiveGoalZone(sliderMinutes);
  const isDirty = sliderMinutes !== savedGoal;

  async function commitMinutes(targetMinutes: number) {
    if (saving) return;
    const normalized = Math.max(
      MIN_DAILY_STUDY_GOAL_MINUTES,
      Math.min(MAX_DAILY_STUDY_GOAL_MINUTES, Math.round(targetMinutes))
    );
    primeStreakAudio();
    setEditedMinutes(normalized);
    setSaving(true);
    setFeedback("");

    try {
      await flushStudyTime();
      const res = await authApi.updateProfile({
        preferences: {
          dailyStudyGoalMinutes: normalized,
        },
        ...(todayKey ? { clientDateKey: todayKey } : {}),
      });
      await handleGoalUpdated(res.user, res.goalNewlyCompleted);
      setEditedMinutes(null);
      setFeedback(
        res.goalNewlyCompleted
          ? `Target ${normalized}m met today · +1 streak!`
          : `Saved ${normalized} min/day target`
      );
      onSaved?.(normalized);
    } catch {
      setFeedback("Could not update goal right now");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      data-testid="adaptive-goal-tuner"
      className={cn(
        "rounded-xl border p-3 transition-colors duration-200",
        zone.surfaceTintClass,
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-lg font-extrabold tabular-nums text-foreground sm:text-xl">
            {sliderMinutes}
          </span>
          <span className="text-[11px] font-medium text-muted">min / day</span>
        </div>

        <motion.span
          key={zone.id}
          initial={prefersReduced ? false : { opacity: 0.6, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReduced ? 0 : 0.14 }}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
            zone.badgeClass
          )}
        >
          <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
          {zone.label}
        </motion.span>
      </div>

      <p className="mt-1 text-[11px] text-muted">
        {zone.tagline} · ~{zone.estimatedCards} cards & {zone.estimatedQuizzes}{" "}
        {zone.estimatedQuizzes === 1 ? "quiz" : "quizzes"}
      </p>

      <div className="mt-2">
        <label htmlFor={sliderId} className="sr-only">
          Adjust daily study time target in minutes
        </label>
        <input
          id={sliderId}
          type="range"
          data-testid="adaptive-goal-range"
          min={1}
          max={120}
          step={1}
          value={sliderMinutes}
          aria-valuetext={`${sliderMinutes} minutes per day, ${zone.label}`}
          disabled={saving}
          onChange={(e) => {
            const nextVal = Number(e.target.value);
            if (nextVal !== sliderMinutes && nextVal % 5 === 0) {
              triggerLightHaptic(5);
            }
            setEditedMinutes(nextVal);
            setFeedback("");
          }}
          style={
            {
              "--attr-min": 1,
              "--attr-max": 120,
              "--control-value": sliderMinutes,
              "--slider-fill-color": zone.accentHex,
            } as CSSProperties
          }
          className="adaptive-goal-range"
        />
        <div className="-mt-1 flex justify-between font-mono text-[10px] text-muted">
          <span>5m Light</span>
          <span>25m Flow</span>
          <span>60m+ Cram</span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        {compact ? (
          <div className="flex flex-wrap items-center gap-1">
            {COMPACT_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={saving}
                onClick={() => {
                  triggerLightHaptic(9);
                  void commitMinutes(mins);
                }}
                className={cn(
                  "min-h-7 rounded-lg border px-2 font-mono text-[11px] font-semibold tabular-nums transition",
                  sliderMinutes === mins
                    ? zone.badgeClass
                    : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                )}
              >
                {mins}m
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          data-testid="adaptive-goal-commit"
          disabled={saving || (!isDirty && Boolean(feedback))}
          onClick={() => void commitMinutes(sliderMinutes)}
          className={cn(
            "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold shadow-xs transition-colors disabled:opacity-60",
            compact ? "ml-auto" : "w-full sm:w-auto",
            zone.ctaClass
          )}
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Saving…
            </>
          ) : isDirty ? (
            <>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Set {sliderMinutes}m target
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Active: {savedGoal}m
            </>
          )}
        </button>
      </div>

      {feedback ? (
        <p className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
