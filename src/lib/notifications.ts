export type NotificationKind =
  | "default"
  | "reminder"
  | "ai"
  | "group"
  | "digest";

export type NotificationPreferences = {
  studyReminders: boolean;
  quizResults: boolean;
  groupMessages: boolean;
  weeklyReport: boolean;
  browserPushEnabled: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  studyReminders: true,
  quizResults: true,
  groupMessages: true,
  weeklyReport: true,
  browserPushEnabled: true,
};

export type PushSubscriptionPayload = {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
};

export type StoredNotificationRecord = {
  id: string;
  action: string;
  subject: string;
  href: string;
  kind: NotificationKind;
  time: string;
  ctaLabel?: string;
  pushedAt?: string;
};

export type ReminderCandidateTask = {
  _id: string;
  title: string;
  status: "Pending" | "In Progress" | "Done";
  scheduledTime: string;
  dueDate?: string;
  reminderSent?: boolean;
};

export type DueReminderMatch = {
  task: ReminderCandidateTask;
  scheduledAtMs: number;
  isOverdue: boolean;
};

export function normalizeNotificationPrefs(
  raw: unknown
): NotificationPreferences {
  const obj =
    raw && typeof raw === "object"
      ? (raw as Partial<Record<keyof NotificationPreferences, unknown>>)
      : {};
  return {
    studyReminders:
      typeof obj.studyReminders === "boolean"
        ? obj.studyReminders
        : DEFAULT_NOTIFICATION_PREFS.studyReminders,
    quizResults:
      typeof obj.quizResults === "boolean"
        ? obj.quizResults
        : DEFAULT_NOTIFICATION_PREFS.quizResults,
    groupMessages:
      typeof obj.groupMessages === "boolean"
        ? obj.groupMessages
        : DEFAULT_NOTIFICATION_PREFS.groupMessages,
    weeklyReport:
      typeof obj.weeklyReport === "boolean"
        ? obj.weeklyReport
        : DEFAULT_NOTIFICATION_PREFS.weeklyReport,
    browserPushEnabled:
      typeof obj.browserPushEnabled === "boolean"
        ? obj.browserPushEnabled
        : DEFAULT_NOTIFICATION_PREFS.browserPushEnabled,
  };
}

export function shouldDeliverNotificationKind(
  kind: NotificationKind,
  prefs: NotificationPreferences
): boolean {
  if (kind === "reminder") return prefs.studyReminders;
  if (kind === "group") return prefs.groupMessages;
  if (kind === "digest") return prefs.weeklyReport;
  return true;
}

/**
 * Combines a task's ISO/date string with a scheduled time string (e.g. "10:00 AM", "14:30")
 * into a UTC-consistent epoch timestamp in milliseconds.
 */
export function parseScheduledTaskTimestamp(
  dueDate?: string,
  scheduledTime?: string
): number | null {
  if (!dueDate) return null;
  const parsedDue = new Date(dueDate);
  if (Number.isNaN(parsedDue.getTime())) return null;

  const trimmedTime = (scheduledTime || "").trim();
  if (!trimmedTime) {
    return parsedDue.getTime();
  }

  const twelveHour = trimmedTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const twentyFourHour = trimmedTime.match(/^(\d{1,2}):(\d{2})$/);

  let hours: number | null = null;
  let minutes: number | null = null;

  if (twelveHour) {
    hours = Number(twelveHour[1]);
    minutes = Number(twelveHour[2]);
    const meridiem = twelveHour[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      return parsedDue.getTime();
    }
    if (meridiem === "AM") {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (twentyFourHour) {
    hours = Number(twentyFourHour[1]);
    minutes = Number(twentyFourHour[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return parsedDue.getTime();
    }
  }

  if (hours === null || minutes === null) {
    return parsedDue.getTime();
  }

  // Extract calendar date YYYY-MM-DD and combine with parsed hours/minutes
  const dateMatch = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) {
    const combined = new Date(parsedDue.getTime());
    combined.setHours(hours, minutes, 0, 0);
    return combined.getTime();
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  return new Date(year, month, day, hours, minutes, 0, 0).getTime();
}

export function findDuePlannerReminders(
  tasks: readonly ReminderCandidateTask[],
  nowMs: number,
  options?: {
    leadMinutes?: number;
    lookbackHours?: number;
  }
): DueReminderMatch[] {
  const leadMs = (options?.leadMinutes ?? 15) * 60_000;
  const lookbackMs = (options?.lookbackHours ?? 24) * 3600_000;
  const minWindow = nowMs - lookbackMs;
  const maxWindow = nowMs + leadMs;

  const matches: DueReminderMatch[] = [];
  for (const task of tasks) {
    if (task.status === "Done" || task.reminderSent) continue;
    const scheduledAtMs = parseScheduledTaskTimestamp(
      task.dueDate,
      task.scheduledTime
    );
    if (scheduledAtMs === null) continue;
    if (scheduledAtMs >= minWindow && scheduledAtMs <= maxWindow) {
      matches.push({
        task,
        scheduledAtMs,
        isOverdue: scheduledAtMs <= nowMs,
      });
    }
  }

  matches.sort((a, b) => a.scheduledAtMs - b.scheduledAtMs);
  return matches;
}

export function buildReminderNotificationPayload(
  task: ReminderCandidateTask,
  isOverdue: boolean,
  nowIso: string
): StoredNotificationRecord {
  const timeLabel = task.scheduledTime?.trim()
    ? ` (${task.scheduledTime.trim()})`
    : "";
  return {
    id: `reminder-${task._id}`,
    action: isOverdue ? "Study task due now" : "Upcoming study reminder",
    subject: `${task.title}${timeLabel}`,
    href: "/planner",
    kind: "reminder",
    ctaLabel: "Open planner",
    time: nowIso,
  };
}

export function buildOnOpenNotificationSummary(params: {
  serverNotifications: readonly StoredNotificationRecord[];
  todayPendingTasks: readonly ReminderCandidateTask[];
  clearedAtMs: number;
  todayKey: string;
  alreadySurfacedTodayDigest: boolean;
  nowIso: string;
}): StoredNotificationRecord | null {
  const unreadServer = params.serverNotifications.filter((item) => {
    const ts = new Date(item.time).getTime();
    return Number.isFinite(ts) ? ts > params.clearedAtMs : true;
  });

  if (unreadServer.length === 1) {
    return unreadServer[0];
  }

  if (unreadServer.length > 1) {
    const latest = unreadServer[0];
    return {
      ...latest,
      action: `${unreadServer.length} new notifications`,
      subject: `${latest.action}: ${latest.subject}`,
      ctaLabel: latest.ctaLabel || "Open",
    };
  }

  if (!params.alreadySurfacedTodayDigest && params.todayPendingTasks.length > 0) {
    const activeTasks = params.todayPendingTasks.filter(
      (t) => t.status !== "Done"
    );
    if (activeTasks.length === 0) return null;
    const first = activeTasks[0];
    const extraCount = activeTasks.length - 1;
    const suffix =
      extraCount > 0 ? ` (+${extraCount} more today)` : "";
    const timeNote = first.scheduledTime ? ` at ${first.scheduledTime}` : "";
    return {
      id: `on-open-plan-${params.todayKey}`,
      action:
        activeTasks.length === 1
          ? "Today's study reminder"
          : `${activeTasks.length} study tasks scheduled today`,
      subject: `${first.title}${timeNote}${suffix}`,
      href: "/planner",
      kind: "reminder",
      ctaLabel: "Open planner",
      time: params.nowIso,
    };
  }

  return null;
}

export function mergeUniqueNotifications(
  existing: readonly StoredNotificationRecord[],
  incoming: readonly StoredNotificationRecord[],
  clearedAtMs: number,
  dismissedIds: ReadonlySet<string>,
  limit = 25
): StoredNotificationRecord[] {
  const byId = new Map<string, StoredNotificationRecord>();
  for (const item of [...incoming, ...existing]) {
    if (!item || !item.id || dismissedIds.has(item.id)) continue;
    const ts = new Date(item.time).getTime();
    if (clearedAtMs > 0 && Number.isFinite(ts) && ts <= clearedAtMs) {
      continue;
    }
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, limit);
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData =
    typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
