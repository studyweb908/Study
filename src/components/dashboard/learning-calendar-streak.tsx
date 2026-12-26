"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { SplitFlapCounter } from "@/components/ui/split-flap-counter";
import { useAuth } from "@/components/providers/auth-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { StreakFlameCounter } from "@/components/dashboard/streak-flame-counter";
import { FocusHourglassEmblem } from "@/components/dashboard/living-flame-pulse";
import { AdaptiveGoalTuner } from "@/components/study/adaptive-goal-tuner";
import { authApi } from "@/lib/api";
import { computeBonusGoalMinutes } from "@/lib/study-engagement";
import {
  STREAK_GOAL_OPTIONS,
  buildCalendarMonthGrid,
  computeStreakMilestoneProgress,
  formatStudyDuration,
  parseLocalDateKey,
  resolveDefaultStreakGoal,
  toLocalDateKey,
  type DayActivitySummary,
  type StreakGoalDays,
  type StreakSummary,
} from "@/lib/dashboard-calendar";
import { cn } from "@/lib/utils";

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const INTENSITY_STYLES: Record<0 | 1 | 2 | 3, string> = {
  0: "bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]",
  1: "bg-emerald-500/15 text-foreground hover:bg-emerald-500/22 dark:bg-emerald-400/15 dark:hover:bg-emerald-400/22",
  2: "bg-emerald-500/30 text-foreground hover:bg-emerald-500/38 dark:bg-emerald-400/28 dark:hover:bg-emerald-400/36",
  3: "bg-emerald-600/80 text-white hover:bg-emerald-600 dark:bg-emerald-500/75 dark:text-neutral-950 dark:hover:bg-emerald-400",
};

type LearningCalendarStreakProps = {
  today: Date | null;
  viewYear: number | null;
  viewMonth: number | null;
  selectedDateKey: string;
  onChangeMonth: (year: number, month: number) => void;
  onSelectDate: (dateKey: string) => void;
  onResetToToday: () => void;
  activityMap: Map<string, DayActivitySummary>;
  streak: StreakSummary;
};

const EMPTY_WEEK_PLACEHOLDERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const EMPTY_GRID_SLOTS = Array.from({ length: 35 }, (_, i) => i);

export function LearningCalendarStreak({
  today,
  viewYear,
  viewMonth,
  selectedDateKey,
  onChangeMonth,
  onSelectDate,
  onResetToToday,
  activityMap,
  streak,
}: LearningCalendarStreakProps) {
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const [goalOverride, setGoalOverride] = useState<StreakGoalDays | null>(null);
  const [tunerOpen, setTunerOpen] = useState(false);
  const [extendingBonus, setExtendingBonus] = useState(false);
  const {
    todaySeconds,
    goalMinutes,
    goalCompletedToday,
    percentComplete,
    flushStudyTime,
    handleGoalUpdated,
    openStreakPreview,
  } = useStudyTime();
  const todayKey = today ? toLocalDateKey(today) : null;

  async function handleExtendGoalTenMinutes() {
    if (extendingBonus || !user) return;
    const nextGoal = computeBonusGoalMinutes(goalMinutes, 10);
    setExtendingBonus(true);
    try {
      await flushStudyTime();
      const res = await authApi.updateProfile({
        preferences: { dailyStudyGoalMinutes: nextGoal },
        ...(todayKey ? { clientDateKey: todayKey } : {}),
      });
      await handleGoalUpdated(res.user, res.goalNewlyCompleted);
    } catch {
      // Keep non-blocking
    } finally {
      setExtendingBonus(false);
    }
  }
  const isReady =
    today !== null && viewYear !== null && viewMonth !== null && todayKey !== null;

  const isViewingCurrentMonth =
    isReady && viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const monthLabel = isReady
    ? new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "Calendar";

  const gridCells = useMemo(
    () =>
      isReady
        ? buildCalendarMonthGrid(viewYear, viewMonth, activityMap, today)
        : [],
    [isReady, viewYear, viewMonth, activityMap, today]
  );

  const selectedSummary = selectedDateKey ? activityMap.get(selectedDateKey) : undefined;
  const selectedDateLabel =
    isReady && selectedDateKey
      ? parseLocalDateKey(selectedDateKey).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
      : "Today";

  const weekActiveCount = streak.weekDays.filter((d) => d.active).length;
  const selectedGoal = goalOverride ?? resolveDefaultStreakGoal(streak.currentStreak);
  const milestone = computeStreakMilestoneProgress(
    streak.currentStreak,
    selectedGoal
  );

  function goPrevMonth() {
    if (!isReady) return;
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  }

  function goNextMonth() {
    if (!isReady) return;
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  }

  return (
    <section
      aria-label="Learning calendar and study streak"
      className="grid gap-4 lg:grid-cols-12"
    >
      <GlassCard className="p-4 sm:p-6 lg:col-span-7" data-testid="learning-calendar-card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--section-border)] bg-[var(--section-tint)] text-[var(--primary)]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Learning Calendar
              </h2>
              <p className="text-xs text-muted">
                Daily study sessions and scheduled focus blocks
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end">
            {isReady && (!isViewingCurrentMonth || selectedDateKey !== todayKey) ? (
              <button
                type="button"
                onClick={onResetToToday}
                className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-8 sm:px-2.5"
              >
                <RotateCcw className="h-3 w-3" />
                Today
              </button>
            ) : null}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                disabled={!isReady}
                aria-label="Previous month"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-50 sm:h-8 sm:w-8"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span
                data-testid="calendar-month-label"
                className="min-w-[7.5rem] text-center text-xs font-semibold tabular-nums text-foreground sm:min-w-[8.5rem]"
              >
                {monthLabel}
              </span>

              <button
                type="button"
                onClick={goNextMonth}
                disabled={!isReady}
                aria-label="Next month"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-50 sm:h-8 sm:w-8"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 pb-1.5 text-center sm:gap-1.5">
          {WEEKDAY_HEADERS.map((day) => (
            <div
              key={day}
              className="py-1 font-mono text-[10px] font-medium text-muted sm:text-[11px]"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={monthLabel}>
          {isReady
            ? gridCells.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                const ariaDesc = `${cell.date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}, ${cell.activityCount} study ${
                  cell.activityCount === 1 ? "activity" : "activities"
                }${cell.tasksTotal > 0 ? `, ${cell.tasksTotal} planned` : ""}`;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => onSelectDate(cell.dateKey)}
                    aria-label={ariaDesc}
                    aria-pressed={isSelected}
                    className={cn(
                      "relative flex min-h-10 flex-col items-center justify-center rounded-xl border text-xs font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-11",
                      cell.inCurrentMonth ? "opacity-100" : "opacity-35",
                      INTENSITY_STYLES[cell.intensity],
                      isSelected
                        ? "border-[var(--primary)] ring-1 ring-[var(--primary)]"
                        : cell.isToday
                          ? "border-foreground/45"
                          : "border-transparent"
                    )}
                  >
                    <span className="font-mono leading-none">{cell.dayNumber}</span>
                    {cell.tasksTotal > 0 || cell.isToday ? (
                      <span className="mt-1 flex items-center gap-0.5 text-[9px] leading-none">
                        {cell.tasksTotal > 0 ? (
                          <span
                            className={cn(
                              "font-mono",
                              cell.intensity === 3 ? "opacity-90" : "text-muted"
                            )}
                          >
                            {cell.tasksDone}/{cell.tasksTotal}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "font-medium",
                              cell.intensity === 3 ? "opacity-95" : "text-foreground/75"
                            )}
                          >
                            Today
                          </span>
                        )}
                      </span>
                    ) : null}
                  </button>
                );
              })
            : EMPTY_GRID_SLOTS.map((slot) => (
                <div
                  key={slot}
                  aria-hidden="true"
                  className="h-10 rounded-xl bg-[var(--panel-subtle)] opacity-50"
                />
              ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--panel-divider)] pt-3.5 text-xs">
          <div className="min-w-0 flex-1" data-testid="selected-day-summary">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold text-foreground">{selectedDateLabel}</span>
              {isReady && selectedDateKey === todayKey ? (
                <span className="text-muted">· Today</span>
              ) : null}
              <span className="text-muted">
                ·{" "}
                {selectedSummary && selectedSummary.activityCount > 0
                  ? `${selectedSummary.activityCount} study ${
                      selectedSummary.activityCount === 1 ? "session" : "sessions"
                    }`
                  : "No logged sessions"}
              </span>
              {selectedSummary && selectedSummary.tasksTotal > 0 ? (
                <span className="text-muted">
                  · {selectedSummary.tasksDone}/{selectedSummary.tasksTotal} tasks done
                </span>
              ) : null}
            </div>
            {selectedSummary && selectedSummary.actions.length > 0 ? (
              <p className="mt-1 truncate text-[11px] text-muted">
                {selectedSummary.actions[0]}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted">
            <span>Less</span>
            <span
              className="h-3 w-3 rounded border border-[var(--panel-border)] bg-[var(--panel-subtle)]"
              title="0 sessions"
            />
            <span
              className="h-3 w-3 rounded bg-emerald-500/20 dark:bg-emerald-400/20"
              title="1 session"
            />
            <span
              className="h-3 w-3 rounded bg-emerald-500/40 dark:bg-emerald-400/35"
              title="2-3 sessions"
            />
            <span
              className="h-3 w-3 rounded bg-emerald-600/85 dark:bg-emerald-500/80"
              title="4+ sessions"
            />
            <span>More</span>
          </div>
        </div>
      </GlassCard>

      <GlassCard
        glow={streak.activeToday}
        className="relative flex flex-col justify-between p-4 sm:p-6 lg:col-span-5"
        data-testid="study-streak-card"
      >
        {/* Subtle luminous shimmer across active streak card (Shots 1491541098) */}
        {streak.activeToday && !prefersReduced ? (
          <motion.span
            aria-hidden="true"
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: "220%", opacity: [0, 0.35, 0] }}
            transition={{
              duration: 2.4,
              repeat: Infinity,
              repeatDelay: 5.5,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-400/12 to-transparent"
          />
        ) : null}

        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors",
                  streak.activeToday
                    ? "border-amber-500/35 bg-amber-500/12 text-amber-600 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300"
                    : "border-orange-500/25 bg-orange-500/12 text-orange-600 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300"
                )}
              >
                <Flame className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">Study Streak</h2>
                <p className="truncate text-xs text-muted">
                  {streak.activeToday
                    ? "Daily goal met · Streak extended (+1)"
                    : `${goalMinutes}m daily goal · +1 streak`}
                </p>
              </div>
            </div>

            <Link
              href="/progress"
              prefetch={false}
              className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap px-1.5 text-xs font-semibold text-indigo-600 transition hover:opacity-80 sm:min-h-0 sm:px-0 dark:text-indigo-400"
            >
              Progress
            </Link>
          </div>

          <div className="mt-5">
            <button
              type="button"
              data-testid="streak-counter-preview-trigger"
              onClick={() => {
                openStreakPreview({
                  currentStreak: streak.currentStreak,
                  activeToday: streak.activeToday,
                  weekDays: streak.weekDays,
                });
              }}
              aria-label={`Preview ${streak.currentStreak}-day Duolingo streak animation`}
              title="Click to preview Duolingo streak animation"
              className="group -m-2 inline-flex cursor-pointer items-center rounded-2xl p-2 text-left transition hover:bg-[var(--panel-subtle)]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <StreakFlameCounter
                count={streak.currentStreak}
                active={streak.activeToday}
                size="lg"
              />
            </button>
          </div>

          {/* Live Daily Study Time Goal Bar */}
          <div className="mt-4 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/75 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <FocusHourglassEmblem
                  active={todaySeconds > 0}
                  completed={goalCompletedToday}
                  size="sm"
                />
                Daily study goal
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatStudyDuration(todaySeconds)} / {goalMinutes}m
                </span>
                <button
                  type="button"
                  data-testid="dashboard-tune-goal-toggle"
                  aria-expanded={tunerOpen}
                  onClick={() => setTunerOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                >
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  {tunerOpen ? "Done" : "Tune"}
                </button>
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="Daily study goal timer"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentComplete}
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-solid)]"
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

            {goalCompletedToday && !tunerOpen ? (
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-2 text-[11px]">
                <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                  Baseline met! Ready for more?
                </span>
                <button
                  type="button"
                  disabled={extendingBonus}
                  data-testid="dashboard-bonus-goal-btn"
                  onClick={() => void handleExtendGoalTenMinutes()}
                  className="shrink-0 rounded-lg border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 font-mono font-semibold text-amber-800 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
                >
                  {extendingBonus ? "Adding…" : "+10m bonus"}
                </button>
              </div>
            ) : null}

            {tunerOpen ? (
              <AdaptiveGoalTuner compact className="mt-2.5" />
            ) : null}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-y border-[var(--panel-divider)] py-3.5">
            <div>
              <p className="text-[11px] font-medium text-muted">Best streak</p>
              <div className="mt-0.5 flex items-baseline gap-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                <SplitFlapCounter
                  value={streak.longestStreak}
                  variant="inline"
                  size="md"
                  className="text-lg font-semibold"
                />
                <span className="text-sm font-medium text-muted">
                  {streak.longestStreak === 1 ? "day" : "days"}
                </span>
              </div>
            </div>
            <div className="border-l border-[var(--panel-divider)] pl-4">
              <p className="text-[11px] font-medium text-muted">Active this month</p>
              <div className="mt-0.5 flex items-baseline gap-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                <SplitFlapCounter
                  value={streak.activeDaysThisMonth}
                  variant="inline"
                  size="md"
                  className="text-lg font-semibold"
                />
                <span className="text-sm font-medium text-muted">
                  {streak.activeDaysThisMonth === 1 ? "day" : "days"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">This week</span>
              <span className="font-mono tabular-nums text-muted">
                {weekActiveCount} / 7 days
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {streak.weekDays.length > 0
                ? streak.weekDays.map((day, idx) => {
                    const stateLabel = day.active
                      ? "Completed"
                      : day.isToday
                        ? "Today, pending"
                        : day.isFuture
                          ? "Upcoming"
                          : "Missed";

                    return (
                      <motion.button
                        key={day.dateKey}
                        type="button"
                        initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : {
                                delay: idx * 0.045,
                                type: "spring",
                                stiffness: 360,
                                damping: 26,
                              }
                        }
                        onClick={() => onSelectDate(day.dateKey)}
                        aria-label={`${day.shortLabel} ${day.dayNumber}: ${stateLabel}`}
                        className={cn(
                          "flex min-h-[3.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                          day.active
                            ? day.isToday
                              ? "border-amber-500/45 bg-gradient-to-b from-amber-500/15 to-emerald-500/15 text-foreground shadow-xs dark:border-amber-400/40"
                              : "border-emerald-600/35 bg-emerald-500/15 text-foreground dark:border-emerald-400/35 dark:bg-emerald-400/15"
                            : day.isToday
                              ? "border-foreground/40 bg-[var(--panel-subtle)] text-foreground"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted opacity-75 hover:opacity-100"
                        )}
                      >
                        <span className="font-mono text-[10px] font-medium">
                          {day.shortLabel.slice(0, 2)}
                        </span>
                        <motion.span
                          initial={
                            prefersReduced || !day.active
                              ? false
                              : { scale: 0.65, opacity: 0.6 }
                          }
                          animate={{ scale: 1, opacity: 1 }}
                          transition={
                            prefersReduced
                              ? { duration: 0 }
                              : {
                                  delay: idx * 0.045 + 0.08,
                                  type: "spring",
                                  stiffness: 420,
                                  damping: 20,
                                }
                          }
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px]",
                            day.active
                              ? day.isToday
                                ? "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-[0_0_10px_rgba(245,158,11,0.45)]"
                                : "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-neutral-950"
                              : "border border-current/25"
                          )}
                        >
                          {day.active ? (
                            <Check className="h-3 w-3" strokeWidth={2.5} />
                          ) : (
                            day.dayNumber
                          )}
                        </motion.span>
                      </motion.button>
                    );
                  })
                : EMPTY_WEEK_PLACEHOLDERS.map((label) => (
                    <div
                      key={label}
                      aria-hidden="true"
                      className="flex min-h-[3.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1 py-2 text-muted opacity-60"
                    >
                      <span className="font-mono text-[10px] font-medium">{label}</span>
                      <span className="h-5 w-5 rounded-full border border-current/25" />
                    </div>
                  ))}
            </div>
          </div>
        </div>

        {/* Interactive Streak Goal Checkpoint Timeline (Shots 1940928114, 1927582961) */}
        <div className="mt-5 border-t border-[var(--panel-divider)] pt-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold text-foreground">
                Streak goal checkpoint
              </span>
              <p className="text-[11px] text-muted">
                {milestone.reached
                  ? `${milestone.targetDays}-day milestone reached`
                  : `${milestone.remainingDays} ${
                      milestone.remainingDays === 1 ? "day" : "days"
                    } to ${milestone.targetDays}-day goal`}
              </p>
            </div>

            <div
              role="group"
              aria-label="Select streak goal milestone"
              className="inline-flex items-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5"
            >
              {STREAK_GOAL_OPTIONS.map((goal) => {
                const active = selectedGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGoalOverride(goal)}
                    className={cn(
                      "relative rounded-lg px-2 py-1 font-mono text-[10px] font-semibold tabular-nums transition-colors",
                      active ? "text-[var(--primary-fg)]" : "text-muted hover:text-foreground"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="streak-goal-selector"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 30 }
                        }
                        className="absolute inset-0 rounded-lg bg-[var(--primary)] shadow-xs"
                      />
                    ) : null}
                    <span className="relative z-10">{goal}d</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="progressbar"
              aria-label={`${selectedGoal}-day streak milestone`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={milestone.percent}
              className="relative h-2 flex-1 overflow-hidden rounded-full bg-[var(--panel-subtle)]"
            >
              <motion.div
                initial={false}
                animate={{ scaleX: milestone.percent / 100 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 220, damping: 28 }
                }
                className={cn(
                  "h-full w-full origin-left rounded-full transition-colors duration-300",
                  milestone.reached
                    ? "bg-gradient-to-r from-amber-500 to-emerald-500"
                    : "bg-gradient-to-r from-[var(--primary)] to-amber-500"
                )}
              />
            </div>

            <motion.button
              type="button"
              data-testid="streak-checkpoint-trigger"
              onClick={() =>
                openStreakPreview({
                  currentStreak: streak.currentStreak,
                  activeToday: streak.activeToday,
                  weekDays: streak.weekDays,
                })
              }
              whileHover={prefersReduced ? undefined : { scale: 1.08 }}
              whileTap={prefersReduced ? undefined : { scale: 0.92 }}
              key={`goal-node-${milestone.targetDays}-${milestone.reached ? "hit" : "prog"}`}
              initial={prefersReduced ? false : { scale: 0.85 }}
              animate={{ scale: milestone.reached ? [1, 1.15, 1] : 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                milestone.reached
                  ? "border-amber-400/70 bg-amber-500/20 text-amber-600 shadow-[0_0_12px_rgba(245,158,11,0.35)] dark:text-amber-300"
                  : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-amber-600 hover:border-amber-400/60 hover:bg-amber-500/15 dark:text-amber-300"
              )}
              aria-label={`Preview ${streak.currentStreak}-day streak animation`}
              title={`Preview ${streak.currentStreak}-day streak animation`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
