import type { PlannerTaskRecord } from "@/lib/api";

export type DayActivitySummary = {
  dateKey: string;
  activityCount: number;
  tasksTotal: number;
  tasksDone: number;
  actions: string[];
  tasks: PlannerTaskRecord[];
  studySeconds?: number;
  goalCompleted?: boolean;
  streakEligible?: boolean;
};

export type CalendarDayCell = {
  dateKey: string;
  date: Date;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  activityCount: number;
  tasksTotal: number;
  tasksDone: number;
  intensity: 0 | 1 | 2 | 3;
};

export type WeekStreakDay = {
  dateKey: string;
  shortLabel: string;
  dayLetter: string;
  dayNumber: number;
  isToday: boolean;
  isFuture: boolean;
  active: boolean;
  count: number;
};

export type StreakSummary = {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  activeDaysThisMonth: number;
  totalActiveDays: number;
  weekDays: WeekStreakDay[];
};

export function toLocalDateKey(input: Date | string): string | null {
  const d = typeof input === "string" ? new Date(input) : new Date(input.getTime());
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function getTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const DAILY_STUDY_GOAL_PRESETS = [5, 10, 15, 20, 30, 45, 60] as const;
export const DEFAULT_DAILY_STUDY_GOAL_MINUTES = 15;
export const MIN_DAILY_STUDY_GOAL_MINUTES = 1;
export const MAX_DAILY_STUDY_GOAL_MINUTES = 240;

export function normalizeDailyStudyGoalMinutes(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAILY_STUDY_GOAL_MINUTES;
  return Math.max(
    MIN_DAILY_STUDY_GOAL_MINUTES,
    Math.min(MAX_DAILY_STUDY_GOAL_MINUTES, Math.round(n))
  );
}

export function formatStudyDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, "0")}s`;
  }
  return `${secs}s`;
}

export function pruneStudyTimeByDate(
  raw: unknown,
  keepDays = 90,
  now = new Date()
): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const cutoff = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - keepDays,
    0,
    0,
    0,
    0
  ).getTime();
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const secs = Number(v);
    if (!Number.isFinite(secs) || secs <= 0) continue;
    if (parseLocalDateKey(k).getTime() < cutoff) continue;
    out[k] = Math.min(86_400, Math.round(secs));
  }
  return out;
}

export function buildDayActivityMap(input: {
  activities?: { action: string; subject: string; time: string }[];
  activityDates?: string[];
  tasks?: PlannerTaskRecord[];
  studyTimeByDate?: Record<string, number>;
  streakCompletedDates?: string[];
  dailyGoalMinutes?: number;
  todayKey?: string | null;
  strictDailyGoalForToday?: boolean;
}): Map<string, DayActivitySummary> {
  const map = new Map<string, DayActivitySummary>();
  const goalMinutes = normalizeDailyStudyGoalMinutes(input.dailyGoalMinutes);
  const goalSeconds = goalMinutes * 60;
  const completedSet = new Set(
    (input.streakCompletedDates ?? []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );

  const ensure = (dateKey: string): DayActivitySummary => {
    let entry = map.get(dateKey);
    if (!entry) {
      entry = {
        dateKey,
        activityCount: 0,
        tasksTotal: 0,
        tasksDone: 0,
        actions: [],
        tasks: [],
      };
      map.set(dateKey, entry);
    }
    return entry;
  };

  const seenTimestamps = new Set<string>();

  for (const item of input.activities ?? []) {
    const key = toLocalDateKey(item.time);
    if (!key) continue;
    seenTimestamps.add(`${key}|${item.time}`);
    const entry = ensure(key);
    entry.activityCount += 1;
    const label = item.subject ? `${item.action}: ${item.subject}` : item.action;
    if (entry.actions.length < 8) {
      entry.actions.push(label);
    }
  }

  for (const iso of input.activityDates ?? []) {
    const key = toLocalDateKey(iso);
    if (!key) continue;
    if (seenTimestamps.has(`${key}|${iso}`)) continue;
    const entry = ensure(key);
    entry.activityCount += 1;
  }

  for (const task of input.tasks ?? []) {
    const key = task.dueDate ? toLocalDateKey(task.dueDate) : null;
    if (!key) continue;
    const entry = ensure(key);
    entry.tasksTotal += 1;
    if (task.status === "Done") {
      entry.tasksDone += 1;
      entry.activityCount += 1;
    }
    entry.tasks.push(task);
  }

  if (input.studyTimeByDate) {
    for (const [key, secs] of Object.entries(input.studyTimeByDate)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      const safeSecs = Math.max(0, Math.round(Number(secs) || 0));
      if (safeSecs <= 0 && !completedSet.has(key)) continue;
      const entry = ensure(key);
      entry.studySeconds = Math.max(entry.studySeconds ?? 0, safeSecs);
    }
  }

  for (const key of completedSet) {
    const entry = ensure(key);
    entry.goalCompleted = true;
    entry.activityCount = Math.max(1, entry.activityCount);
  }

  if (input.strictDailyGoalForToday || input.studyTimeByDate || completedSet.size > 0) {
    for (const [key, entry] of map.entries()) {
      const secs = entry.studySeconds ?? 0;
      const completed = completedSet.has(key) || secs >= goalSeconds;
      entry.goalCompleted = completed;
      if (input.strictDailyGoalForToday && input.todayKey && key === input.todayKey) {
        // Today earns +1 streak only when the user's daily study goal is completed
        entry.streakEligible = completed;
      } else {
        entry.streakEligible = completed || entry.activityCount > 0;
      }
    }
  }

  return map;
}

function getStartOfMondayWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const day = d.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  return d;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function formatValidDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeStreakSummary(
  activityMap: Map<string, DayActivitySummary>,
  now = new Date()
): StreakSummary {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayKey = formatValidDateKey(today);
  const todayTime = today.getTime();

  const activeKeys = new Set<string>();
  for (const [key, summary] of activityMap.entries()) {
    const isEligible =
      summary.streakEligible !== undefined
        ? summary.streakEligible
        : summary.activityCount > 0;
    if (isEligible) {
      activeKeys.add(key);
    }
  }

  const activeToday = activeKeys.has(todayKey);

  // Current streak: count backwards from today if active today,
  // otherwise from yesterday so an unbroken streak isn't zeroed out mid-day.
  const cursor = new Date(today);
  if (!activeToday) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let currentStreak = 0;
  while (true) {
    const key = formatValidDateKey(cursor);
    if (!activeKeys.has(key)) break;
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak across all recorded active days
  const sortedDates = [...activeKeys].sort();
  let longestStreak = 0;
  let running = 0;
  let prevDayEpoch: number | null = null;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  for (const key of sortedDates) {
    const dayEpoch = Math.floor(
      Date.UTC(
        Number(key.slice(0, 4)),
        Number(key.slice(5, 7)) - 1,
        Number(key.slice(8, 10))
      ) / ONE_DAY_MS
    );
    if (prevDayEpoch !== null && dayEpoch - prevDayEpoch === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDayEpoch = dayEpoch;
  }

  const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-`;
  let activeDaysThisMonth = 0;
  for (const key of activeKeys) {
    if (key.startsWith(monthPrefix)) activeDaysThisMonth += 1;
  }

  const monday = getStartOfMondayWeek(today);
  const weekDays: WeekStreakDay[] = new Array(7);
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = formatValidDateKey(d);
    const summary = activityMap.get(key);
    const count = summary?.activityCount ?? 0;
    const isDayActive = activeKeys.has(key);
    const shortLabel = WEEKDAY_SHORT[d.getDay()];
    weekDays[i] = {
      dateKey: key,
      shortLabel,
      dayLetter: shortLabel.slice(0, 1),
      dayNumber: d.getDate(),
      isToday: key === todayKey,
      isFuture: d.getTime() > todayTime,
      active: isDayActive,
      count,
    };
  }

  return {
    currentStreak,
    longestStreak,
    activeToday,
    activeDaysThisMonth,
    totalActiveDays: activeKeys.size,
    weekDays,
  };
}

export function buildCalendarMonthGrid(
  year: number,
  monthIndex: number,
  activityMap: Map<string, DayActivitySummary>,
  now = new Date()
): CalendarDayCell[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayKey = toLocalDateKey(today)!;

  const firstOfMonth = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const firstDayMondayOffset = (firstOfMonth.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const gridStart = new Date(year, monthIndex, 1 - firstDayMondayOffset, 0, 0, 0, 0);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = firstDayMondayOffset + daysInMonth;
  const cellCount = totalSlots > 35 ? 42 : 35;

  return Array.from({ length: cellCount }, (_, idx) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + idx);
    const dateKey = toLocalDateKey(date)!;
    const summary = activityMap.get(dateKey);
    const activityCount = summary?.activityCount ?? 0;
    const tasksTotal = summary?.tasksTotal ?? 0;
    const tasksDone = summary?.tasksDone ?? 0;

    let intensity: 0 | 1 | 2 | 3 = 0;
    if (activityCount >= 4) intensity = 3;
    else if (activityCount >= 2) intensity = 2;
    else if (activityCount >= 1) intensity = 1;

    return {
      dateKey,
      date,
      dayNumber: date.getDate(),
      inCurrentMonth: date.getMonth() === monthIndex && date.getFullYear() === year,
      isToday: dateKey === todayKey,
      isFuture: date.getTime() > today.getTime(),
      activityCount,
      tasksTotal,
      tasksDone,
      intensity,
    };
  });
}

export type DailyGoalSummary = {
  doneCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
};

export function computeDailyGoalProgress(
  doneCount: number,
  totalCount: number
): DailyGoalSummary {
  const safeTotal = Math.max(0, Math.round(totalCount));
  const safeDone = Math.max(0, Math.min(safeTotal, Math.round(doneCount)));
  const percent = safeTotal === 0 ? 0 : Math.round((safeDone / safeTotal) * 100);
  return {
    doneCount: safeDone,
    totalCount: safeTotal,
    percent,
    isComplete: safeTotal > 0 && safeDone >= safeTotal,
  };
}

export const STREAK_GOAL_OPTIONS = [7, 14, 30, 50] as const;
export type StreakGoalDays = (typeof STREAK_GOAL_OPTIONS)[number];

export type StreakMilestoneProgress = {
  targetDays: StreakGoalDays;
  currentDays: number;
  remainingDays: number;
  percent: number;
  reached: boolean;
};

export function resolveDefaultStreakGoal(currentStreak: number): StreakGoalDays {
  const safe = Math.max(0, Math.round(currentStreak));
  return STREAK_GOAL_OPTIONS.find((goal) => safe < goal) ?? 50;
}

export function computeStreakMilestoneProgress(
  currentStreak: number,
  goalDays?: StreakGoalDays
): StreakMilestoneProgress {
  const currentDays = Math.max(0, Math.round(currentStreak));
  const targetDays = goalDays ?? resolveDefaultStreakGoal(currentDays);
  const percent = Math.min(100, Math.round((currentDays / targetDays) * 100));
  return {
    targetDays,
    currentDays,
    remainingDays: Math.max(0, targetDays - currentDays),
    percent,
    reached: currentDays >= targetDays,
  };
}
