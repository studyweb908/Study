"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  RotateCcw,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import {
  buildCalendarMonthGrid,
  parseLocalDateKey,
  toLocalDateKey,
  type DayActivitySummary,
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
  const todayKey = today ? toLocalDateKey(today) : null;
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
  const weekPercent = Math.round((weekActiveCount / 7) * 100);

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

      <GlassCard className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-5" data-testid="study-streak-card">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-500/25 bg-orange-500/12 text-orange-600 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300">
                <Flame className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">Study Streak</h2>
                <p className="truncate text-xs text-muted">
                  {streak.activeToday
                    ? "Active today · Streak secured"
                    : "Complete 1 study action today"}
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

          <div className="mt-6 flex items-baseline gap-2.5">
            <span
              data-testid="streak-count"
              className="font-mono text-5xl font-bold tracking-tight tabular-nums text-foreground"
            >
              {streak.currentStreak}
            </span>
            <span className="text-sm font-medium text-muted">
              {streak.currentStreak === 1 ? "day streak" : "days streak"}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-y border-[var(--panel-divider)] py-3.5">
            <div>
              <p className="text-[11px] font-medium text-muted">Best streak</p>
              <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
                {streak.longestStreak} {streak.longestStreak === 1 ? "day" : "days"}
              </p>
            </div>
            <div className="border-l border-[var(--panel-divider)] pl-4">
              <p className="text-[11px] font-medium text-muted">Active this month</p>
              <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
                {streak.activeDaysThisMonth}{" "}
                {streak.activeDaysThisMonth === 1 ? "day" : "days"}
              </p>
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
                ? streak.weekDays.map((day) => {
                    const stateLabel = day.active
                      ? "Completed"
                      : day.isToday
                        ? "Today, pending"
                        : day.isFuture
                          ? "Upcoming"
                          : "Missed";

                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => onSelectDate(day.dateKey)}
                        aria-label={`${day.shortLabel} ${day.dayNumber}: ${stateLabel}`}
                        className={cn(
                          "flex min-h-[3.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                          day.active
                            ? "border-emerald-600/35 bg-emerald-500/15 text-foreground dark:border-emerald-400/35 dark:bg-emerald-400/15"
                            : day.isToday
                              ? "border-foreground/40 bg-[var(--panel-subtle)] text-foreground"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted opacity-75 hover:opacity-100"
                        )}
                      >
                        <span className="font-mono text-[10px] font-medium">
                          {day.shortLabel.slice(0, 2)}
                        </span>
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px]",
                            day.active
                              ? "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-neutral-950"
                              : "border border-current/25"
                          )}
                        >
                          {day.active ? (
                            <Check className="h-3 w-3" strokeWidth={2.5} />
                          ) : (
                            day.dayNumber
                          )}
                        </span>
                      </button>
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

        <div className="mt-5 pt-2">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
            <span>Weekly consistency goal</span>
            <span className="font-mono tabular-nums text-foreground">{weekPercent}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
            <div
              className="h-full w-full origin-left rounded-full bg-[var(--primary)] transition-transform duration-300"
              style={{ transform: `scaleX(${weekPercent / 100})` }}
            />
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
