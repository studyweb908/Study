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

export type CreatedStudyResourceKind =
  | "quiz"
  | "focus_drill"
  | "flashcards"
  | "mind_map"
  | "summary"
  | "note"
  | "workspace"
  | "study_pack";

export function buildCreationNotificationPayload(params: {
  kind: CreatedStudyResourceKind;
  title: string;
  workspaceName?: string;
  workspaceId?: string;
  resourceId?: string;
  nowIso: string;
}): StoredNotificationRecord {
  const cleanTitle = (params.title || "Untitled").trim().slice(0, 120);
  const wsPrefix = params.workspaceName?.trim()
    ? `${params.workspaceName.trim()}: `
    : "";
  const wsHref = params.workspaceId
    ? `/workspace/${params.workspaceId}`
    : undefined;

  switch (params.kind) {
    case "quiz":
      return {
        id: `created-quiz-${params.resourceId || Date.now()}`,
        action: "New quiz ready",
        subject: `${wsPrefix}${cleanTitle} is ready to practice.`,
        href: wsHref || (params.resourceId ? `/quizzes/${params.resourceId}` : "/quizzes"),
        kind: "ai",
        ctaLabel: "Take quiz",
        time: params.nowIso,
      };
    case "focus_drill":
      return {
        id: `created-drill-${params.resourceId || Date.now()}`,
        action: "Focus drill ready",
        subject: `${wsPrefix}${cleanTitle} is ready for targeted practice.`,
        href: wsHref || (params.resourceId ? `/quizzes/${params.resourceId}` : "/quizzes"),
        kind: "ai",
        ctaLabel: "Start drill",
        time: params.nowIso,
      };
    case "flashcards":
      return {
        id: `created-flashcards-${params.resourceId || Date.now()}`,
        action: "Flashcard deck created",
        subject: `${wsPrefix}${cleanTitle} is ready for active recall.`,
        href: wsHref || "/flashcards",
        kind: "ai",
        ctaLabel: "Study cards",
        time: params.nowIso,
      };
    case "mind_map":
      return {
        id: `created-mindmap-${params.resourceId || Date.now()}`,
        action: "Mind map created",
        subject: `${wsPrefix}${cleanTitle} is mapped and ready to explore.`,
        href: wsHref || "/mind-maps",
        kind: "ai",
        ctaLabel: "View mind map",
        time: params.nowIso,
      };
    case "summary":
      return {
        id: `created-summary-${params.resourceId || Date.now()}`,
        action: "Summary ready",
        subject: `${wsPrefix}${cleanTitle} has been distilled for review.`,
        href: wsHref || "/summariser",
        kind: "ai",
        ctaLabel: "Read summary",
        time: params.nowIso,
      };
    case "note":
      return {
        id: `created-note-${params.resourceId || Date.now()}`,
        action: "Study material added",
        subject: `${wsPrefix}${cleanTitle} is saved in your library.`,
        href: wsHref || "/notes",
        kind: "default",
        ctaLabel: "Open notes",
        time: params.nowIso,
      };
    case "workspace":
      return {
        id: `created-workspace-${params.resourceId || Date.now()}`,
        action: "Workspace created",
        subject: `${cleanTitle} is set up and ready for studying.`,
        href: wsHref || "/workspace",
        kind: "default",
        ctaLabel: "Open workspace",
        time: params.nowIso,
      };
    case "study_pack":
      return {
        id: `created-pack-${params.resourceId || Date.now()}`,
        action: "Study pack created",
        subject: `${wsPrefix}${cleanTitle} (summary, quiz & flashcards) is ready.`,
        href: wsHref || "/workspace",
        kind: "ai",
        ctaLabel: "Open study pack",
        time: params.nowIso,
      };
  }
}

/**
 * Formats an epoch timestamp into YYYY-MM-DD in the user's stored timezone offset
 * (where offsetMinutes matches Date.prototype.getTimezoneOffset(), i.e. UTC - local).
 */
export function getCalendarDateKeyForOffset(
  epochMs: number,
  tzOffsetMinutes = 0
): string {
  const safeOffset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : 0;
  const shifted = new Date(epochMs - safeOffset * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getLocalHourForOffset(
  epochMs: number,
  tzOffsetMinutes = 0
): number {
  const safeOffset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : 0;
  const shifted = new Date(epochMs - safeOffset * 60_000);
  return shifted.getUTCHours();
}

export const STREAK_RISK_NOTIFICATION_ACTION = "You are losing today's streak!";
export const STREAK_RISK_NOTIFICATION_BODY =
  "You are losing today's streak. Start studying to revive your streak.";

export function evaluateDailyStreakReminder(params: {
  nowMs: number;
  lastLoginDateKey?: string | null;
  lastActivityDateKey?: string | null;
  sentDateKeys?: readonly string[];
  studyRemindersEnabled: boolean;
  timezoneOffsetMinutes?: number;
  minHourLocal?: number;
}): {
  shouldSend: boolean;
  todayKey: string;
  localHour: number;
  reason:
    | "reminders_disabled"
    | "before_reminder_hour"
    | "logged_in_today"
    | "studied_today"
    | "already_sent_today"
    | "due";
} {
  const tzOffset = params.timezoneOffsetMinutes ?? 0;
  const todayKey = getCalendarDateKeyForOffset(params.nowMs, tzOffset);
  const localHour = getLocalHourForOffset(params.nowMs, tzOffset);
  const minHour = params.minHourLocal ?? 17;

  if (!params.studyRemindersEnabled) {
    return { shouldSend: false, todayKey, localHour, reason: "reminders_disabled" };
  }

  if (localHour < minHour) {
    return { shouldSend: false, todayKey, localHour, reason: "before_reminder_hour" };
  }

  if (params.lastLoginDateKey === todayKey) {
    return { shouldSend: false, todayKey, localHour, reason: "logged_in_today" };
  }

  if (params.lastActivityDateKey === todayKey) {
    return { shouldSend: false, todayKey, localHour, reason: "studied_today" };
  }

  if ((params.sentDateKeys || []).includes(todayKey)) {
    return { shouldSend: false, todayKey, localHour, reason: "already_sent_today" };
  }

  return { shouldSend: true, todayKey, localHour, reason: "due" };
}

export function buildStreakRiskNotificationPayload(
  todayKey: string,
  nowIso: string
): StoredNotificationRecord {
  return {
    id: `streak-risk-${todayKey}`,
    action: STREAK_RISK_NOTIFICATION_ACTION,
    subject: STREAK_RISK_NOTIFICATION_BODY,
    href: "/dashboard",
    kind: "reminder",
    ctaLabel: "Revive streak",
    time: nowIso,
  };
}

export const DAILY_STUDY_NOTIFICATION_DEFAULT_HOUR = 9;

export function evaluateDailyStudyNotification(params: {
  nowMs: number;
  sentDateKeys?: readonly string[];
  studyRemindersEnabled: boolean;
  browserPushEnabled: boolean;
  hasPushSubscription: boolean;
  timezoneOffsetMinutes?: number;
  minHourLocal?: number;
}): {
  shouldSend: boolean;
  todayKey: string;
  localHour: number;
  reason:
    | "push_disabled"
    | "reminders_disabled"
    | "before_daily_hour"
    | "already_sent_today"
    | "due";
} {
  const tzOffset = params.timezoneOffsetMinutes ?? 0;
  const todayKey = getCalendarDateKeyForOffset(params.nowMs, tzOffset);
  const localHour = getLocalHourForOffset(params.nowMs, tzOffset);
  const minHour = params.minHourLocal ?? DAILY_STUDY_NOTIFICATION_DEFAULT_HOUR;

  if (!params.browserPushEnabled || !params.hasPushSubscription) {
    return { shouldSend: false, todayKey, localHour, reason: "push_disabled" };
  }

  if (!params.studyRemindersEnabled) {
    return {
      shouldSend: false,
      todayKey,
      localHour,
      reason: "reminders_disabled",
    };
  }

  if (localHour < minHour) {
    return {
      shouldSend: false,
      todayKey,
      localHour,
      reason: "before_daily_hour",
    };
  }

  if ((params.sentDateKeys || []).includes(todayKey)) {
    return {
      shouldSend: false,
      todayKey,
      localHour,
      reason: "already_sent_today",
    };
  }

  return { shouldSend: true, todayKey, localHour, reason: "due" };
}

export function buildDailyStudyNotificationPayload(params: {
  todayKey: string;
  nowIso: string;
  pendingTasks?: readonly ReminderCandidateTask[];
}): StoredNotificationRecord {
  const activeTasks = (params.pendingTasks || []).filter(
    (t) => t.status !== "Done"
  );

  if (activeTasks.length > 0) {
    const first = activeTasks[0];
    const timeNote = first.scheduledTime?.trim()
      ? ` (${first.scheduledTime.trim()})`
      : "";
    return {
      id: `daily-study-${params.todayKey}`,
      action: "Daily study check-in",
      subject:
        activeTasks.length === 1
          ? `You have 1 task planned today: ${first.title}${timeNote}.`
          : `You have ${activeTasks.length} tasks planned today — start with ${first.title}${timeNote}.`,
      href: "/planner",
      kind: "reminder",
      ctaLabel: "View today's plan",
      time: params.nowIso,
    };
  }

  return {
    id: `daily-study-${params.todayKey}`,
    action: "Daily study check-in",
    subject:
      "Your daily study session is ready. Review flashcards, explore a mind map, or take a quick quiz today.",
    href: "/dashboard",
    kind: "reminder",
    ctaLabel: "Start studying",
    time: params.nowIso,
  };
}

export type BrowserNotificationPermissionState =
  | NotificationPermission
  | "unsupported";

export function shouldShowNotificationPermissionPrompt(params: {
  permissionStatus: BrowserNotificationPermissionState;
  dismissedThisVisit?: boolean;
}): boolean {
  if (params.dismissedThisVisit) return false;
  return (
    params.permissionStatus === "default" ||
    params.permissionStatus === "denied"
  );
}

export function shouldDeliverExternalSystemNotification(
  permissionStatus: BrowserNotificationPermissionState
): boolean {
  return permissionStatus === "granted";
}


