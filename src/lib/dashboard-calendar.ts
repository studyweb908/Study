import type { PlannerTaskRecord } from "@/lib/api";

export type DayActivitySummary = {
  dateKey: string;
  activityCount: number;
  tasksTotal: number;
  tasksDone: number;
  actions: string[];
  tasks: PlannerTaskRecord[];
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

export function buildDayActivityMap(input: {
  activities?: { action: string; subject: string; time: string }[];
  activityDates?: string[];
  tasks?: PlannerTaskRecord[];
}): Map<string, DayActivitySummary> {
  const map = new Map<string, DayActivitySummary>();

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

  return map;
}

function getStartOfMondayWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const day = d.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  return d;
}

export function computeStreakSummary(
  activityMap: Map<string, DayActivitySummary>,
  now = new Date()
): StreakSummary {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayKey = toLocalDateKey(today)!;

  const activeKeys = new Set<string>();
  for (const [key, summary] of activityMap.entries()) {
    if (summary.activityCount > 0) {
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
    const key = toLocalDateKey(cursor)!;
    if (!activeKeys.has(key)) break;
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak across all recorded active days
  const sortedDates = [...activeKeys].sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  for (const key of sortedDates) {
    const current = parseLocalDateKey(key).getTime();
    if (prevTime !== null && Math.round((current - prevTime) / ONE_DAY_MS) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = current;
  }

  const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-`;
  let activeDaysThisMonth = 0;
  for (const key of activeKeys) {
    if (key.startsWith(monthPrefix)) activeDaysThisMonth += 1;
  }

  const monday = getStartOfMondayWeek(today);
  const weekDays: WeekStreakDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = toLocalDateKey(d)!;
    const summary = activityMap.get(key);
    const count = summary?.activityCount ?? 0;
    const shortLabel = d.toLocaleDateString("en-US", { weekday: "short" });
    return {
      dateKey: key,
      shortLabel,
      dayLetter: shortLabel.slice(0, 1),
      dayNumber: d.getDate(),
      isToday: key === todayKey,
      isFuture: d.getTime() > today.getTime(),
      active: count > 0,
      count,
    };
  });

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
