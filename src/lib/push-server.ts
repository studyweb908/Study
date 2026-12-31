import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
} from "web-push";
import {
  buildCreationNotificationPayload,
  buildDailyStudyNotificationPayload,
  buildReminderNotificationPayload,
  buildStreakRiskNotificationPayload,
  evaluateDailyStreakReminder,
  evaluateDailyStudyNotification,
  findDuePlannerReminders,
  getCalendarDateKeyForOffset,
  normalizeNotificationPrefs,
  shouldDeliverNotificationKind,
  type CreatedStudyResourceKind,
  type NotificationKind,
  type PushSubscriptionPayload,
  type StoredNotificationRecord,
} from "@/lib/notifications";
import type { PlannerTaskRecord } from "@/lib/api";
import type { DbGroupRow, DbUser, supabaseDb } from "@/lib/supabase-server";

export type DbAdapter = typeof supabaseDb;

type StoredSubscriptionEntry = {
  subscription: PushSubscriptionPayload;
  userAgent?: string;
  updatedAt: string;
};

type VapidKeys = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

const globalPushKey = "__studywebPushState__" as const;

type GlobalPushState = typeof globalThis & {
  [globalPushKey]?: {
    vapidKeys: VapidKeys | null;
    schedulerStarted: boolean;
    schedulerTimer: ReturnType<typeof setInterval> | null;
    lastBootstrapMs: number;
    activeUserIds: Set<string>;
    dbRef: DbAdapter | null;
  };
};

function getPushState() {
  const g = globalThis as GlobalPushState;
  if (!g[globalPushKey]) {
    g[globalPushKey] = {
      vapidKeys: null,
      schedulerStarted: false,
      schedulerTimer: null,
      lastBootstrapMs: 0,
      activeUserIds: new Set<string>(),
      dbRef: null,
    };
  }
  return g[globalPushKey];
}

const VAPID_FILE_PATH = path.join(os.tmpdir(), "studyweb-vapid-keys.json");

export function getOrCreateVapidKeys(): VapidKeys {
  const state = getPushState();
  if (state.vapidKeys) return state.vapidKeys;

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:studyweb908@gmail.com";

  if (envPub && envPriv) {
    state.vapidKeys = { publicKey: envPub, privateKey: envPriv, subject };
    return state.vapidKeys;
  }

  try {
    if (fs.existsSync(VAPID_FILE_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(VAPID_FILE_PATH, "utf8")
      ) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        state.vapidKeys = {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject,
        };
        return state.vapidKeys;
      }
    }
  } catch {
    // Regenerate below
  }

  const generated = generateVAPIDKeys();
  const keys: VapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
  };
  try {
    fs.writeFileSync(VAPID_FILE_PATH, JSON.stringify(keys), { mode: 0o600 });
  } catch {
    // Ignore tmpfs write failure; in-memory cache still holds keys
  }
  state.vapidKeys = keys;
  return keys;
}

function getConfiguredWebPush() {
  const keys = getOrCreateVapidKeys();
  setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  return { sendNotification, keys };
}

function readPrivateSubs(user: DbUser): StoredSubscriptionEntry[] {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._pushSubscriptions;
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is StoredSubscriptionEntry => {
    if (!item || typeof item !== "object") return false;
    const entry = item as Partial<StoredSubscriptionEntry>;
    return Boolean(
      entry.subscription &&
        typeof entry.subscription.endpoint === "string" &&
        entry.subscription.keys &&
        typeof entry.subscription.keys.p256dh === "string" &&
        typeof entry.subscription.keys.auth === "string"
    );
  });
}

function readPrivateNotifications(user: DbUser): StoredNotificationRecord[] {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._notifications;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is StoredNotificationRecord =>
      Boolean(
        item &&
          typeof item === "object" &&
          typeof (item as StoredNotificationRecord).id === "string"
      )
  );
}

function readTimezoneOffsetMinutes(user: DbUser): number {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._clientTimezoneOffsetMinutes;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
}

function readStreakReminderDates(user: DbUser): string[] {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._streakReminderDates;
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string");
}

function readDailyNotificationDates(user: DbUser): string[] {
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  const raw = prefs._dailyNotificationDates;
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string");
}

export function registerUserForReminderScheduler(userId: string): void {
  if (!userId) return;
  getPushState().activeUserIds.add(userId);
}

export async function recordUserPresence(
  db: DbAdapter,
  user: DbUser,
  options?: {
    login?: boolean;
    activity?: boolean;
    tzOffsetMinutes?: number;
  }
): Promise<void> {
  try {
    registerUserForReminderScheduler(user.id);
    const currentPrefs = (user.preferences || {}) as Record<string, unknown>;
    const tzOffset =
      typeof options?.tzOffsetMinutes === "number" &&
      Number.isFinite(options.tzOffsetMinutes)
        ? Math.max(-840, Math.min(840, Math.round(options.tzOffsetMinutes)))
        : readTimezoneOffsetMinutes(user);

    const nowMs = Date.now();
    const todayKey = getCalendarDateKeyForOffset(nowMs, tzOffset);
    const prevTz = currentPrefs._clientTimezoneOffsetMinutes;
    const prevLoginKey = currentPrefs._lastLoginDateKey;
    const prevActivityKey = currentPrefs._lastActivityDateKey;

    const needsTzUpdate =
      typeof options?.tzOffsetMinutes === "number" && prevTz !== tzOffset;
    const needsLoginUpdate = Boolean(options?.login && prevLoginKey !== todayKey);
    const needsActivityUpdate = Boolean(
      options?.activity && prevActivityKey !== todayKey
    );

    if (!needsTzUpdate && !needsLoginUpdate && !needsActivityUpdate) {
      return;
    }

    const latestUser = (await db.findUserById(user.id)) || user;
    const freshPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
    const nextPrefs: Record<string, unknown> = {
      ...freshPrefs,
      _clientTimezoneOffsetMinutes: tzOffset,
      ...(needsLoginUpdate
        ? {
            _lastLoginDateKey: todayKey,
            _lastLoginAt: new Date(nowMs).toISOString(),
          }
        : {}),
      ...(needsActivityUpdate
        ? {
            _lastActivityDateKey: todayKey,
          }
        : {}),
    };

    await db.updateUser(user.id, {
      preferences: nextPrefs as DbUser["preferences"],
    });
    user.preferences = nextPrefs as DbUser["preferences"];
  } catch {
    // Presence tracking is strictly fault-isolated
  }
}

export async function savePushSubscriptionForUser(
  db: DbAdapter,
  user: DbUser,
  subscription: PushSubscriptionPayload,
  userAgent?: string,
  tzOffsetMinutes?: number
): Promise<number> {
  const latestUser = (await db.findUserById(user.id)) || user;
  const currentSubs = readPrivateSubs(latestUser);
  const filtered = currentSubs.filter(
    (item) => item.subscription.endpoint !== subscription.endpoint
  );
  const nextSubs: StoredSubscriptionEntry[] = [
    {
      subscription,
      userAgent,
      updatedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, 8);

  const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const resolvedTz =
    typeof tzOffsetMinutes === "number" && Number.isFinite(tzOffsetMinutes)
      ? Math.max(-840, Math.min(840, Math.round(tzOffsetMinutes)))
      : readTimezoneOffsetMinutes(latestUser);
  const todayKey = getCalendarDateKeyForOffset(Date.now(), resolvedTz);

  const normalizedNotifPrefs = normalizeNotificationPrefs(
    currentPrefs.notificationPrefs
  );

  const nextPrefs = {
    ...currentPrefs,
    notificationPrefs: {
      ...normalizedNotifPrefs,
      browserPushEnabled: true,
    },
    _pushSubscriptions: nextSubs,
    _clientTimezoneOffsetMinutes: resolvedTz,
    ...(currentPrefs._lastLoginDateKey ? {} : { _lastLoginDateKey: todayKey }),
  };
  await db.updateUser(user.id, {
    preferences: nextPrefs as DbUser["preferences"],
  });
  user.preferences = nextPrefs as DbUser["preferences"];
  registerUserForReminderScheduler(user.id);
  return nextSubs.length;
}

export async function removePushSubscriptionForUser(
  db: DbAdapter,
  user: DbUser,
  endpoint?: string
): Promise<number> {
  const latestUser = (await db.findUserById(user.id)) || user;
  const currentSubs = readPrivateSubs(latestUser);
  const nextSubs = endpoint
    ? currentSubs.filter((item) => item.subscription.endpoint !== endpoint)
    : [];

  const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const normalizedNotifPrefs = normalizeNotificationPrefs(
    currentPrefs.notificationPrefs
  );
  const nextPrefs = {
    ...currentPrefs,
    ...(nextSubs.length === 0
      ? {
          notificationPrefs: {
            ...normalizedNotifPrefs,
            browserPushEnabled: false,
          },
        }
      : {}),
    _pushSubscriptions: nextSubs,
  };
  await db.updateUser(user.id, {
    preferences: nextPrefs as DbUser["preferences"],
  });
  user.preferences = nextPrefs as DbUser["preferences"];
  return nextSubs.length;
}

export async function clearUserStoredNotifications(
  db: DbAdapter,
  user: DbUser
): Promise<void> {
  const latestUser = (await db.findUserById(user.id)) || user;
  const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const nextPrefs = {
    ...currentPrefs,
    _notifications: [],
  };
  await db.updateUser(user.id, {
    preferences: nextPrefs as DbUser["preferences"],
  });
  user.preferences = nextPrefs as DbUser["preferences"];
}

export async function dispatchNotificationToUser(
  db: DbAdapter,
  user: DbUser,
  input: {
    id?: string;
    action: string;
    subject: string;
    href?: string;
    kind?: NotificationKind;
    ctaLabel?: string;
    time?: string;
    bypassPrefs?: boolean;
  }
): Promise<{
  notification: StoredNotificationRecord;
  sentPushCount: number;
  totalSubscriptions: number;
}> {
  const latestUser = (await db.findUserById(user.id)) || user;
  const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
  const notifPrefs = normalizeNotificationPrefs(currentPrefs.notificationPrefs);
  const kind = input.kind ?? "default";
  const nowIso = input.time || new Date().toISOString();

  const notification: StoredNotificationRecord = {
    id: input.id || `notif-${crypto.randomUUID()}`,
    action: input.action,
    subject: input.subject,
    href: input.href || "/dashboard",
    kind,
    ctaLabel: input.ctaLabel,
    time: nowIso,
  };

  if (!input.bypassPrefs && !shouldDeliverNotificationKind(kind, notifPrefs)) {
    return {
      notification,
      sentPushCount: 0,
      totalSubscriptions: readPrivateSubs(latestUser).length,
    };
  }

  const existingNotifs = readPrivateNotifications(latestUser);
  const nextNotifs = [
    notification,
    ...existingNotifs.filter((n) => n.id !== notification.id),
  ].slice(0, 30);

  const subs = readPrivateSubs(latestUser);
  let sentPushCount = 0;
  const expiredEndpoints = new Set<string>();

  if (subs.length > 0 && (input.bypassPrefs || notifPrefs.browserPushEnabled)) {
    const { sendNotification: sendPush } = getConfiguredWebPush();
    const pushBody = JSON.stringify({
      id: notification.id,
      title: notification.action,
      action: notification.action,
      body: notification.subject,
      subject: notification.subject,
      href: notification.href,
      kind: notification.kind,
      ctaLabel: notification.ctaLabel,
      time: notification.time,
      tag: notification.id,
    });

    await Promise.all(
      subs.map(async (entry) => {
        try {
          await sendPush(entry.subscription, pushBody, {
            TTL: 60 * 60 * 12,
            urgency: kind === "reminder" ? "high" : "normal",
          });
          sentPushCount += 1;
        } catch (err: unknown) {
          const statusCode =
            err && typeof err === "object" && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredEndpoints.add(entry.subscription.endpoint);
          }
        }
      })
    );
  }

  const survivingSubs =
    expiredEndpoints.size > 0
      ? subs.filter((s) => !expiredEndpoints.has(s.subscription.endpoint))
      : subs;

  if (sentPushCount > 0) {
    notification.pushedAt = new Date().toISOString();
  }

  const nextPrefs = {
    ...currentPrefs,
    _notifications: nextNotifs,
    _pushSubscriptions: survivingSubs,
  };
  await db.updateUser(latestUser.id, {
    preferences: nextPrefs as DbUser["preferences"],
  });
  user.preferences = nextPrefs as DbUser["preferences"];

  return {
    notification,
    sentPushCount,
    totalSubscriptions: survivingSubs.length,
  };
}

export async function notifyUserContentCreated(
  db: DbAdapter,
  user: DbUser,
  input: {
    kind: CreatedStudyResourceKind;
    title: string;
    workspaceName?: string;
    workspaceId?: string;
    resourceId?: string;
  }
): Promise<void> {
  try {
    const payload = buildCreationNotificationPayload({
      ...input,
      nowIso: new Date().toISOString(),
    });
    await dispatchNotificationToUser(db, user, payload);
  } catch (err) {
    console.warn(
      "[StudyWeb creation notification skipped]",
      err instanceof Error ? err.message : String(err)
    );
  }
}

export async function checkAndSendDailyStreakReminderForUser(
  db: DbAdapter,
  user: DbUser,
  options?: { minHourLocal?: number }
): Promise<{
  sent: boolean;
  reason: string;
  sentPushCount: number;
}> {
  try {
    const latestUser = (await db.findUserById(user.id)) || user;
    const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
    const notifPrefs = normalizeNotificationPrefs(currentPrefs.notificationPrefs);
    const tzOffset = readTimezoneOffsetMinutes(latestUser);
    const sentDateKeys = readStreakReminderDates(latestUser);
    const envMinHour = process.env.STREAK_REMINDER_HOUR
      ? Number(process.env.STREAK_REMINDER_HOUR)
      : undefined;
    const minHourLocal =
      options?.minHourLocal ??
      (envMinHour !== undefined && Number.isFinite(envMinHour)
        ? envMinHour
        : 17);

    const evaluation = evaluateDailyStreakReminder({
      nowMs: Date.now(),
      lastLoginDateKey:
        typeof currentPrefs._lastLoginDateKey === "string"
          ? currentPrefs._lastLoginDateKey
          : null,
      lastActivityDateKey:
        typeof currentPrefs._lastActivityDateKey === "string"
          ? currentPrefs._lastActivityDateKey
          : null,
      sentDateKeys,
      studyRemindersEnabled: notifPrefs.studyReminders,
      timezoneOffsetMinutes: tzOffset,
      minHourLocal,
    });

    if (!evaluation.shouldSend) {
      return { sent: false, reason: evaluation.reason, sentPushCount: 0 };
    }

    const nextSentDates = [
      evaluation.todayKey,
      ...sentDateKeys.filter((d) => d !== evaluation.todayKey),
    ].slice(0, 14);

    const updatedPrefs = {
      ...currentPrefs,
      _streakReminderDates: nextSentDates,
    };
    await db.updateUser(latestUser.id, {
      preferences: updatedPrefs as DbUser["preferences"],
    });
    latestUser.preferences = updatedPrefs as DbUser["preferences"];

    const payload = buildStreakRiskNotificationPayload(
      evaluation.todayKey,
      new Date().toISOString()
    );
    const res = await dispatchNotificationToUser(db, latestUser, payload);
    return {
      sent: true,
      reason: "sent",
      sentPushCount: res.sentPushCount,
    };
  } catch (err) {
    console.warn(
      "[StudyWeb streak reminder skipped]",
      err instanceof Error ? err.message : String(err)
    );
    return { sent: false, reason: "error", sentPushCount: 0 };
  }
}

export async function checkAndSendDailyStudyNotificationForUser(
  db: DbAdapter,
  user: DbUser,
  options?: { minHourLocal?: number; pendingTasks?: PlannerTaskRecord[]; skipRefetch?: boolean }
): Promise<{
  sent: boolean;
  reason: string;
  sentPushCount: number;
}> {
  try {
    const latestUser = options?.skipRefetch
      ? user
      : (await db.findUserById(user.id)) || user;
    const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
    const notifPrefs = normalizeNotificationPrefs(currentPrefs.notificationPrefs);
    const subs = readPrivateSubs(latestUser);
    const tzOffset = readTimezoneOffsetMinutes(latestUser);
    const sentDateKeys = readDailyNotificationDates(latestUser);
    const envDailyHour = process.env.DAILY_NOTIFICATION_HOUR
      ? Number(process.env.DAILY_NOTIFICATION_HOUR)
      : undefined;
    const minHourLocal =
      options?.minHourLocal ??
      (envDailyHour !== undefined && Number.isFinite(envDailyHour)
        ? envDailyHour
        : 9);

    const evaluation = evaluateDailyStudyNotification({
      nowMs: Date.now(),
      sentDateKeys,
      studyRemindersEnabled: notifPrefs.studyReminders,
      browserPushEnabled: notifPrefs.browserPushEnabled,
      hasPushSubscription: subs.length > 0,
      timezoneOffsetMinutes: tzOffset,
      minHourLocal,
    });

    if (!evaluation.shouldSend) {
      return { sent: false, reason: evaluation.reason, sentPushCount: 0 };
    }

    const nextSentDates = [
      evaluation.todayKey,
      ...sentDateKeys.filter((d) => d !== evaluation.todayKey),
    ].slice(0, 14);

    const updatedPrefs = {
      ...currentPrefs,
      _dailyNotificationDates: nextSentDates,
    };
    await db.updateUser(latestUser.id, {
      preferences: updatedPrefs as DbUser["preferences"],
    });
    latestUser.preferences = updatedPrefs as DbUser["preferences"];

    const tasks =
      options?.pendingTasks ??
      (await db.listPlannerTasks(latestUser.id)).filter(
        (t) =>
          (t.dueDate || "").slice(0, 10) === evaluation.todayKey &&
          t.status !== "Done"
      );

    const payload = buildDailyStudyNotificationPayload({
      todayKey: evaluation.todayKey,
      nowIso: new Date().toISOString(),
      pendingTasks: tasks,
    });
    const res = await dispatchNotificationToUser(db, latestUser, payload);
    return {
      sent: true,
      reason: "sent",
      sentPushCount: res.sentPushCount,
    };
  } catch (err) {
    console.warn(
      "[StudyWeb daily notification skipped]",
      err instanceof Error ? err.message : String(err)
    );
    return { sent: false, reason: "error", sentPushCount: 0 };
  }
}

export async function syncUserDueRemindersAndNotifications(
  db: DbAdapter,
  user: DbUser,
  options?: { tzOffsetMinutes?: number }
): Promise<{
  notifications: StoredNotificationRecord[];
  todayTasks: PlannerTaskRecord[];
  newlyTriggeredCount: number;
  pushSubscriptionCount: number;
}> {
  const [, tasks] = await Promise.all([
    recordUserPresence(db, user, {
      login: true,
      tzOffsetMinutes: options?.tzOffsetMinutes,
    }),
    db.listPlannerTasks(user.id),
  ]);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const todayKey = getCalendarDateKeyForOffset(
    nowMs,
    readTimezoneOffsetMinutes(user)
  );

  const todayTasks = tasks.filter(
    (t) => (t.dueDate || "").slice(0, 10) === todayKey && t.status !== "Done"
  );

  const dueReminders = findDuePlannerReminders(tasks, nowMs, {
    leadMinutes: 15,
    lookbackHours: 24,
  });

  let newlyTriggeredCount = 0;
  let currentUser = user;

  for (const match of dueReminders) {
    try {
      await db.updatePlannerTask(match.task._id, user.id, {
        reminderSent: true,
      });
      const payload = buildReminderNotificationPayload(
        match.task,
        match.isOverdue,
        nowIso
      );
      await dispatchNotificationToUser(db, currentUser, payload);
      newlyTriggeredCount += 1;
    } catch {
      // Isolate individual reminder failure
    }
  }

  if (dueReminders.length > 0) {
    currentUser = (await db.findUserById(user.id)) || currentUser;
  }

  const dailyRes = await checkAndSendDailyStudyNotificationForUser(
    db,
    currentUser,
    { pendingTasks: todayTasks, skipRefetch: true }
  );
  if (dailyRes.sent) {
    newlyTriggeredCount += 1;
    currentUser = (await db.findUserById(user.id)) || currentUser;
  }

  const notifications = readPrivateNotifications(currentUser);
  const pushSubscriptionCount = readPrivateSubs(currentUser).length;

  return {
    notifications,
    todayTasks,
    newlyTriggeredCount,
    pushSubscriptionCount,
  };
}

export async function notifyGroupMembersOnEvent(
  db: DbAdapter,
  group: DbGroupRow,
  actorUserId: string,
  input: {
    action: string;
    subject: string;
    href?: string;
  }
): Promise<void> {
  const targetMemberIds = group.memberRoles
    .map((m) => m.userId)
    .filter((uid) => uid && uid !== actorUserId);

  if (targetMemberIds.length === 0) return;

  const recipients = await db.findUsersByIds(targetMemberIds);
  await Promise.allSettled(
    recipients.map((recipient) =>
      dispatchNotificationToUser(db, recipient, {
        action: input.action,
        subject: input.subject,
        href: input.href || "/groups",
        kind: "group",
        ctaLabel: "Open group",
      })
    )
  );
}

async function bootstrapSubscribedUsers(db: DbAdapter): Promise<void> {
  const state = getPushState();
  const now = Date.now();
  if (now - state.lastBootstrapMs < 5 * 60_000) return;
  state.lastBootstrapMs = now;
  try {
    const subscribedUsers = await db.listUsersWithPushSubscriptions();
    for (const u of subscribedUsers) {
      state.activeUserIds.add(u.id);
    }
  } catch {
    // Keep scheduler running even if DB bootstrap query fails
  }
}

export async function runScheduledNotificationSweep(
  db: DbAdapter,
  options?: { minHourLocal?: number; dailyMinHourLocal?: number }
): Promise<{
  checkedUsers: number;
  streakRemindersSent: number;
  dailyNotificationsSent: number;
  plannerRemindersTriggered: number;
}> {
  await bootstrapSubscribedUsers(db);
  const state = getPushState();
  const ids = Array.from(state.activeUserIds);

  let streakRemindersSent = 0;
  let dailyNotificationsSent = 0;
  let plannerRemindersTriggered = 0;

  await Promise.allSettled(
    ids.map(async (uid) => {
      const user = await db.findUserById(uid);
      if (!user) return;
      const subs = readPrivateSubs(user);
      if (subs.length === 0) return;

      const tasks = await db.listPlannerTasks(user.id);
      const dueReminders = findDuePlannerReminders(tasks, Date.now(), {
        leadMinutes: 15,
        lookbackHours: 24,
      });
      const nowIso = new Date().toISOString();
      for (const match of dueReminders) {
        try {
          await db.updatePlannerTask(match.task._id, user.id, {
            reminderSent: true,
          });
          await dispatchNotificationToUser(
            db,
            user,
            buildReminderNotificationPayload(match.task, match.isOverdue, nowIso)
          );
          plannerRemindersTriggered += 1;
        } catch {
          // Isolate per-task reminder errors
        }
      }

      const streakRes = await checkAndSendDailyStreakReminderForUser(
        db,
        user,
        options
      );
      if (streakRes.sent) {
        streakRemindersSent += 1;
      }

      const todayKey = getCalendarDateKeyForOffset(
        Date.now(),
        readTimezoneOffsetMinutes(user)
      );
      const todayTasks = tasks.filter(
        (t) =>
          (t.dueDate || "").slice(0, 10) === todayKey && t.status !== "Done"
      );
      const dailyRes = await checkAndSendDailyStudyNotificationForUser(
        db,
        user,
        {
          minHourLocal: options?.dailyMinHourLocal,
          pendingTasks: todayTasks,
        }
      );
      if (dailyRes.sent) {
        dailyNotificationsSent += 1;
      }
    })
  );

  return {
    checkedUsers: ids.length,
    streakRemindersSent,
    dailyNotificationsSent,
    plannerRemindersTriggered,
  };
}

export function ensureBackgroundReminderScheduler(db: DbAdapter): void {
  const state = getPushState();
  state.dbRef = db;
  if (state.schedulerStarted) return;
  state.schedulerStarted = true;

  void bootstrapSubscribedUsers(db);

  state.schedulerTimer = setInterval(() => {
    const adapter = state.dbRef;
    if (!adapter) return;
    void runScheduledNotificationSweep(adapter);
  }, 30_000);

  if (state.schedulerTimer && typeof state.schedulerTimer.unref === "function") {
    state.schedulerTimer.unref();
  }
}
