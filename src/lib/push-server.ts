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
  buildReminderNotificationPayload,
  findDuePlannerReminders,
  normalizeNotificationPrefs,
  shouldDeliverNotificationKind,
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
      Boolean(item && typeof item === "object" && typeof (item as StoredNotificationRecord).id === "string")
  );
}

export function registerUserForReminderScheduler(userId: string): void {
  if (!userId) return;
  getPushState().activeUserIds.add(userId);
}

export async function savePushSubscriptionForUser(
  db: DbAdapter,
  user: DbUser,
  subscription: PushSubscriptionPayload,
  userAgent?: string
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
  const nextPrefs = {
    ...currentPrefs,
    _pushSubscriptions: nextSubs,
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
  const nextPrefs = {
    ...currentPrefs,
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

export async function syncUserDueRemindersAndNotifications(
  db: DbAdapter,
  user: DbUser
): Promise<{
  notifications: StoredNotificationRecord[];
  todayTasks: PlannerTaskRecord[];
  newlyTriggeredCount: number;
  pushSubscriptionCount: number;
}> {
  registerUserForReminderScheduler(user.id);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const todayKey = nowIso.slice(0, 10);

  const tasks = await db.listPlannerTasks(user.id);
  const todayTasks = tasks.filter(
    (t) => (t.dueDate || "").slice(0, 10) === todayKey && t.status !== "Done"
  );

  const dueReminders = findDuePlannerReminders(tasks, nowMs, {
    leadMinutes: 15,
    lookbackHours: 24,
  });

  let newlyTriggeredCount = 0;
  let currentUser = (await db.findUserById(user.id)) || user;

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
      currentUser = (await db.findUserById(user.id)) || currentUser;
      newlyTriggeredCount += 1;
    } catch {
      // Isolate individual reminder failure
    }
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

export function ensureBackgroundReminderScheduler(db: DbAdapter): void {
  const state = getPushState();
  state.dbRef = db;
  if (state.schedulerStarted) return;
  state.schedulerStarted = true;

  state.schedulerTimer = setInterval(() => {
    const adapter = state.dbRef;
    if (!adapter || state.activeUserIds.size === 0) return;
    const ids = Array.from(state.activeUserIds);
    void Promise.allSettled(
      ids.map(async (uid) => {
        const user = await adapter.findUserById(uid);
        if (!user) return;
        const subs = readPrivateSubs(user);
        if (subs.length === 0) return;
        await syncUserDueRemindersAndNotifications(adapter, user);
      })
    );
  }, 30_000);

  if (state.schedulerTimer && typeof state.schedulerTimer.unref === "function") {
    state.schedulerTimer.unref();
  }
}
