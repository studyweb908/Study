"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BellRing, ShieldAlert, X } from "lucide-react";
import {
  getToken,
  notificationsApi,
  STUDYWEB_CONTENT_CREATED_EVENT,
} from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { playCompletionChime } from "@/lib/notification-sound";
import {
  buildOnOpenNotificationSummary,
  mergeUniqueNotifications,
  normalizeNotificationPrefs,
  shouldDeliverExternalSystemNotification,
  shouldShowNotificationPermissionPrompt,
  urlBase64ToUint8Array,
  type BrowserNotificationPermissionState,
  type NotificationKind,
  type PushSubscriptionPayload,
  type StoredNotificationRecord,
} from "@/lib/notifications";
import { cn } from "@/lib/utils";

export type AppNotification = {
  id: string;
  action: string;
  subject: string;
  time: string;
  href?: string;
  kind?: NotificationKind;
  ctaLabel?: string;
};

export type NotifyOptions = {
  action: string;
  subject: string;
  href?: string;
  kind?: NotificationKind;
  ctaLabel?: string;
  playSound?: boolean;
};

type ActionResult = {
  ok: boolean;
  message: string;
};

type NotificationContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  dismissNotification: (id: string) => void;
  markAllAsRead: () => void;
  refreshFromProgress: () => Promise<void>;
  notify: (options: NotifyOptions) => void;
  pushSupported: boolean;
  permissionStatus: BrowserNotificationPermissionState;
  permissionChecked: boolean;
  promptDismissedThisVisit: boolean;
  dismissPromptThisVisit: () => void;
  pushSubscribed: boolean;
  pushBusy: boolean;
  enableBrowserNotifications: () => Promise<ActionResult>;
  enablePushOnGestureIfDefault: () => Promise<void>;
  disableBrowserNotifications: () => Promise<void>;
  sendTestPushNotification: () => Promise<ActionResult>;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

const ON_OPEN_DIGEST_KEY = "studyweb_on_open_digest_date";
const CLEARED_AT_KEY = "studymind_notifications_cleared_at";
const NOTIF_PREFS_KEY = "studymind_notification_prefs";

function socketBaseUrl() {
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api || api.startsWith("/")) return null;
  return api.replace(/\/api\/?$/, "");
}

function getLocalTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function checkPushSupport(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

function toPushPayload(sub: PushSubscription): PushSubscriptionPayload | null {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return null;
  }
  return {
    endpoint: json.endpoint,
    expirationTime: json.expirationTime ?? null,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  };
}

async function registerStudyWebSw(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    return registration;
  } catch {
    return null;
  }
}

async function showSystemNotificationViaSw(
  payload: AppNotification
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (!shouldDeliverExternalSystemNotification(Notification.permission)) {
    return false;
  }
  try {
    const registration =
      ("serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration("/").catch(() => null)
        : null) || (await registerStudyWebSw());

    if (registration && "showNotification" in registration) {
      await registration.showNotification(payload.action || "StudyWeb", {
        body: payload.subject,
        icon: "/assets/aistudio/logo3_df1df4b8.png",
        badge: "/assets/aistudio/logo3_df1df4b8.png",
        tag: payload.id,
        data: {
          url: payload.href || "/dashboard",
          id: payload.id,
          action: payload.action,
          subject: payload.subject,
          kind: payload.kind || "default",
          ctaLabel: payload.ctaLabel,
          time: payload.time,
        },
      });
      return true;
    }

    new Notification(payload.action || "StudyWeb", {
      body: payload.subject,
      icon: "/assets/aistudio/logo3_df1df4b8.png",
      tag: payload.id,
    });
    return true;
  } catch {
    return false;
  }
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const dismissedIds = useRef<Set<string>>(new Set());
  const knownServerIdsRef = useRef<Set<string>>(new Set());
  const initializedServerSyncRef = useRef(false);
  const onOpenHandledRef = useRef<string | null>(null);

  const [pushSupported, setPushSupported] = useState(false);
  const [permissionStatus, setPermissionStatus] =
    useState<BrowserNotificationPermissionState>("unsupported");
  const [permissionChecked, setPermissionChecked] = useState(false);
  // Visit-only dismissal so every new visit reminds the user if permission is still not granted.
  const [promptDismissedThisVisit, setPromptDismissedThisVisit] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const [clearedTimestamp, setClearedTimestamp] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const stored = localStorage.getItem(CLEARED_AT_KEY);
    return stored ? Number(stored) || 0 : 0;
  });

  const deliverOutsideApp = useCallback(
    (payload: AppNotification & { withSound?: boolean }) => {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        shouldDeliverExternalSystemNotification(Notification.permission)
      ) {
        void showSystemNotificationViaSw(payload);
        if (payload.withSound) {
          void playCompletionChime();
        }
      }
    },
    []
  );

  const dismissNotification = useCallback((id: string) => {
    dismissedIds.current.add(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const dismissPromptThisVisit = useCallback(() => {
    setPromptDismissedThisVisit(true);
  }, []);

  const markAllAsRead = useCallback(() => {
    const now = Date.now();
    setClearedTimestamp(now);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(CLEARED_AT_KEY, now.toString());
      } catch {
        // ignore storage errors
      }
    }
    setNotifications((prev) => {
      for (const n of prev) dismissedIds.current.add(n.id);
      return [];
    });
    void notificationsApi.clearAll().catch(() => {});
  }, []);

  const syncBrowserPushSubscription = useCallback(
    async (requestIfDefault: boolean): Promise<ActionResult> => {
      if (typeof window === "undefined" || !("Notification" in window)) {
        return {
          ok: false,
          message: "This browser does not support device or push notifications.",
        };
      }

      let permission = Notification.permission;
      if (permission === "default" && requestIfDefault) {
        permission = await Notification.requestPermission();
      }
      setPermissionStatus(permission);

      if (permission !== "granted") {
        setPushSubscribed(false);
        return {
          ok: false,
          message:
            permission === "denied"
              ? "Notifications are blocked in browser site settings. Allow notifications for StudyWeb to receive alerts outside the app."
              : "Notification permission was not granted.",
        };
      }

      const registration = await registerStudyWebSw();
      if (!registration || !("pushManager" in registration)) {
        return {
          ok: true,
          message:
            "System notifications enabled! Alerts will appear on your device outside the app.",
        };
      }

      try {
        const readyReg =
          (await navigator.serviceWorker.ready.catch(() => registration)) ||
          registration;
        let sub = await readyReg.pushManager.getSubscription();

        if (!sub) {
          const { publicKey } = await notificationsApi.getVapidPublicKey();
          if (!publicKey) {
            return {
              ok: false,
              message: "Push server key is unavailable right now.",
            };
          }
          sub = await readyReg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          });
        }

        const payload = toPushPayload(sub);
        if (!payload) {
          return {
            ok: false,
            message: "Browser returned an incomplete push subscription.",
          };
        }

        await notificationsApi.subscribe(payload);
        setPushSubscribed(true);
        return {
          ok: true,
          message:
            "Notifications enabled! Essential StudyWeb alerts will now arrive directly on your device.",
        };
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : "Could not register background push subscription in this browser.",
        };
      }
    },
    []
  );

  const enableBrowserNotifications = useCallback(async (): Promise<ActionResult> => {
    setPushBusy(true);
    try {
      const result = await syncBrowserPushSubscription(true);
      if (result.ok) {
        setPromptDismissedThisVisit(false);
        try {
          const raw = localStorage.getItem(NOTIF_PREFS_KEY);
          const current = normalizeNotificationPrefs(
            raw ? JSON.parse(raw) : undefined
          );
          localStorage.setItem(
            NOTIF_PREFS_KEY,
            JSON.stringify({ ...current, browserPushEnabled: true })
          );
        } catch {
          // ignore storage errors
        }
      }
      return result;
    } finally {
      setPushBusy(false);
    }
  }, [syncBrowserPushSubscription]);

  const enablePushOnGestureIfDefault = useCallback(async () => {
    try {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { browserPushEnabled?: boolean };
        if (parsed?.browserPushEnabled === false) return;
      }
      if (Notification.permission === "default") {
        await syncBrowserPushSubscription(true);
      } else if (Notification.permission === "granted" && !pushSubscribed) {
        await syncBrowserPushSubscription(false);
      }
    } catch {
      // Never block CTA interactions if push permission check fails
    }
  }, [pushSubscribed, syncBrowserPushSubscription]);

  const disableBrowserNotifications = useCallback(async () => {
    setPushBusy(true);
    try {
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker
          .getRegistration("/")
          .catch(() => null);
        const sub = await reg?.pushManager?.getSubscription().catch(() => null);
        const endpoint = sub?.endpoint;
        if (sub) {
          await sub.unsubscribe().catch(() => {});
        }
        await notificationsApi.unsubscribe(endpoint).catch(() => {});
      } else {
        await notificationsApi.unsubscribe().catch(() => {});
      }
      setPushSubscribed(false);
    } finally {
      setPushBusy(false);
    }
  }, []);

  const sendTestPushNotification = useCallback(async (): Promise<ActionResult> => {
    setPushBusy(true);
    try {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        await syncBrowserPushSubscription(true);
      }

      const res = await notificationsApi.testPush();
      const item: AppNotification = {
        id: res.notification.id,
        action: res.notification.action,
        subject: res.notification.subject,
        time: res.notification.time,
        href: res.notification.href,
        kind: res.notification.kind,
        ctaLabel: res.notification.ctaLabel,
      };
      setNotifications((prev) =>
        mergeUniqueNotifications(
          prev as StoredNotificationRecord[],
          [res.notification],
          0,
          dismissedIds.current
        )
      );

      let sentSystem = false;
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        shouldDeliverExternalSystemNotification(Notification.permission)
      ) {
        sentSystem = await showSystemNotificationViaSw(item);
        void playCompletionChime();
      }

      return {
        ok: true,
        message:
          res.sentPushCount > 0 || sentSystem
            ? "Test alert sent outside the app to your device notifications."
            : "Allow browser notifications for StudyWeb above so alerts can appear on your device.",
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to send test notification.",
      };
    } finally {
      setPushBusy(false);
    }
  }, [syncBrowserPushSubscription]);

  const notify = useCallback(
    (options: NotifyOptions) => {
      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: AppNotification = {
        id,
        action: options.action,
        subject: options.subject,
        time: new Date().toISOString(),
        href: options.href,
        kind: options.kind ?? "default",
        ctaLabel: options.ctaLabel,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 25));
      deliverOutsideApp({ ...item, withSound: Boolean(options.playSound) });
    },
    [deliverOutsideApp]
  );

  const lastSyncAtRef = useRef<number>(0);
  const syncInFlightRef = useRef<Promise<void> | null>(null);

  const syncAllNotifications = useCallback(
    async (triggerOnOpenAlert: boolean, force = false) => {
      if (!getToken()) return;
      const now = Date.now();
      if (!force && !triggerOnOpenAlert && now - lastSyncAtRef.current < 45_000) {
        return;
      }
      if (syncInFlightRef.current) {
        return syncInFlightRef.current;
      }
      lastSyncAtRef.current = now;
      const run = (async () => {
        const { progressApi } = await import("@/lib/api");
        const [syncRes, progressRes] = await Promise.allSettled([
          notificationsApi.sync(),
          progressApi.get(),
        ]);

      const serverItems: StoredNotificationRecord[] =
        syncRes.status === "fulfilled" ? syncRes.value.notifications || [] : [];
      const todayTasks =
        syncRes.status === "fulfilled" ? syncRes.value.todayTasks || [] : [];
      const newlyTriggeredCount =
        syncRes.status === "fulfilled" ? syncRes.value.newlyTriggeredCount : 0;

      if (
        syncRes.status === "fulfilled" &&
        syncRes.value.pushSubscriptionCount > 0
      ) {
        setPushSubscribed(true);
      }

      const progressItems: StoredNotificationRecord[] =
        progressRes.status === "fulfilled"
          ? (progressRes.value.recentActivity || [])
              .slice(0, 8)
              .map((n, i) => ({
                id: n.id ? `progress-${n.id}` : `progress-${i}-${n.time}`,
                action: n.action,
                subject: n.subject,
                time: n.time,
                href: "/activity",
                kind: "default" as const,
              }))
          : [];

      const combined = [...serverItems, ...progressItems];
      setNotifications((prev) =>
        mergeUniqueNotifications(
          prev as StoredNotificationRecord[],
          combined,
          clearedTimestamp,
          dismissedIds.current
        )
      );

      const freshServerItems = initializedServerSyncRef.current
        ? serverItems.filter((item) => {
            if (!item?.id || dismissedIds.current.has(item.id)) return false;
            if (knownServerIdsRef.current.has(item.id)) return false;
            const ts = new Date(item.time).getTime();
            if (clearedTimestamp > 0 && Number.isFinite(ts) && ts <= clearedTimestamp) {
              return false;
            }
            return true;
          })
        : [];

      for (const item of serverItems) {
        if (item?.id) knownServerIdsRef.current.add(item.id);
      }
      initializedServerSyncRef.current = true;

      if (freshServerItems.length > 0 && !triggerOnOpenAlert) {
        const newest = [...freshServerItems].sort(
          (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
        )[0];
        if (newest) {
          deliverOutsideApp({ ...newest, withSound: newest.kind === "reminder" });
        }
      }

      if (triggerOnOpenAlert || newlyTriggeredCount > 0) {
        const todayKey = getLocalTodayKey();
        let alreadySurfaced = false;
        try {
          alreadySurfaced =
            localStorage.getItem(ON_OPEN_DIGEST_KEY) === todayKey;
        } catch {
          alreadySurfaced = false;
        }

        const summary = buildOnOpenNotificationSummary({
          serverNotifications: serverItems,
          todayPendingTasks: todayTasks,
          clearedAtMs: clearedTimestamp,
          todayKey,
          alreadySurfacedTodayDigest: triggerOnOpenAlert ? alreadySurfaced : true,
          nowIso: new Date().toISOString(),
        });

        if (summary && !dismissedIds.current.has(summary.id)) {
          if (summary.id.startsWith("on-open-plan-")) {
            try {
              localStorage.setItem(ON_OPEN_DIGEST_KEY, todayKey);
            } catch {
              // ignore storage errors
            }
          }
          setNotifications((prev) =>
            mergeUniqueNotifications(
              prev as StoredNotificationRecord[],
              [summary],
              clearedTimestamp,
              dismissedIds.current
            )
          );
          if (newlyTriggeredCount > 0) {
            deliverOutsideApp(summary);
          }
        }
      }
      })();
      syncInFlightRef.current = run;
      try {
        await run;
      } finally {
        if (syncInFlightRef.current === run) {
          syncInFlightRef.current = null;
        }
      }
    },
    [clearedTimestamp, deliverOutsideApp]
  );

  const refreshFromProgress = useCallback(async () => {
    try {
      await syncAllNotifications(false, true);
    } catch {
      // Fault-isolated
    }
  }, [syncAllNotifications]);

  useEffect(() => {
    const supported = checkPushSupport();
    setPushSupported(supported);
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermissionStatus(Notification.permission);
    } else {
      setPermissionStatus("unsupported");
    }
    setPermissionChecked(true);
  }, []);

  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setPushSubscribed(false);
      dismissedIds.current.clear();
      knownServerIdsRef.current.clear();
      initializedServerSyncRef.current = false;
      onOpenHandledRef.current = null;
      return;
    }

    let cancelled = false;

    const initPushAndSync = async () => {
      try {
        await registerStudyWebSw();
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          await syncBrowserPushSubscription(false);
        }
      } catch {
        // Keep core app running if SW registration fails
      }

      if (cancelled) return;
      const shouldShowOpenAlert = onOpenHandledRef.current !== userId;
      onOpenHandledRef.current = userId;
      await syncAllNotifications(shouldShowOpenAlert);
    };

    let initTimer: ReturnType<typeof setTimeout> | null = null;
    let idleHandle: number | null = null;
    initTimer = setTimeout(() => {
      if (cancelled) return;
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleHandle = window.requestIdleCallback(
          () => {
            if (!cancelled) void initPushAndSync();
          },
          { timeout: 1800 }
        );
      } else {
        void initPushAndSync();
      }
    }, 900);

    const pollTimer = setInterval(() => {
      if (!cancelled) {
        void syncAllNotifications(false);
      }
    }, 60_000);

    const handleVisibilityOrFocus = () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        if (typeof window !== "undefined" && "Notification" in window) {
          const nextPerm = Notification.permission;
          setPermissionStatus(nextPerm);
          if (nextPerm === "granted") {
            void syncBrowserPushSubscription(false);
          }
        }
        void syncAllNotifications(false);
      }
    };

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        notification?: StoredNotificationRecord;
      };
      if (
        !data ||
        (data.type !== "STUDYWEB_PUSH_RECEIVED" &&
          data.type !== "STUDYWEB_NOTIFICATION_OPENED") ||
        !data.notification
      ) {
        return;
      }
      const incoming = data.notification;
      if (dismissedIds.current.has(incoming.id)) return;
      setNotifications((prev) =>
        mergeUniqueNotifications(
          prev as StoredNotificationRecord[],
          [incoming],
          0,
          dismissedIds.current
        )
      );
    };

    let createdSyncTimer: ReturnType<typeof setTimeout> | null = null;
    const handleContentCreated = () => {
      if (cancelled) return;
      if (createdSyncTimer) clearTimeout(createdSyncTimer);
      createdSyncTimer = setTimeout(() => {
        if (!cancelled) {
          void syncAllNotifications(false);
        }
      }, 350);
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener(STUDYWEB_CONTENT_CREATED_EVENT, handleContentCreated);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    const token = getToken();
    const socketUrl = socketBaseUrl();
    let activeSocket: { disconnect: () => void } | null = null;
    let socketTimer: ReturnType<typeof setTimeout> | null = null;

    if (token && socketUrl) {
      socketTimer = setTimeout(() => {
        if (cancelled) return;
        void import("socket.io-client")
          .then(({ io }) => {
            if (cancelled) return;
            const socket = io(socketUrl, {
              auth: { token },
              transports: ["websocket", "polling"],
              reconnection: true,
            });
            activeSocket = socket;
            socket.on("notification", (payload: AppNotification) => {
              if (dismissedIds.current.has(payload.id)) return;
              setNotifications((prev) => {
                const next = [payload, ...prev.filter((p) => p.id !== payload.id)];
                return next.slice(0, 25);
              });
              if (
                payload.kind === "reminder" ||
                /reminder/i.test(payload.action || "")
              ) {
                deliverOutsideApp(payload);
              }
            });
          })
          .catch(() => {
            /* no socket */
          });
      }, 1500);
    }

    return () => {
      cancelled = true;
      if (initTimer) clearTimeout(initTimer);
      if (socketTimer) clearTimeout(socketTimer);
      if (idleHandle !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
      if (createdSyncTimer) clearTimeout(createdSyncTimer);
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener(
        STUDYWEB_CONTENT_CREATED_EVENT,
        handleContentCreated
      );
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      activeSocket?.disconnect();
    };
  }, [userId, deliverOutsideApp, syncAllNotifications, syncBrowserPushSubscription]);

  const unreadCount = notifications.length;

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      dismissNotification,
      markAllAsRead,
      refreshFromProgress,
      notify,
      pushSupported,
      permissionStatus,
      permissionChecked,
      promptDismissedThisVisit,
      dismissPromptThisVisit,
      pushSubscribed,
      pushBusy,
      enableBrowserNotifications,
      enablePushOnGestureIfDefault,
      disableBrowserNotifications,
      sendTestPushNotification,
    }),
    [
      notifications,
      unreadCount,
      dismissNotification,
      markAllAsRead,
      refreshFromProgress,
      notify,
      pushSupported,
      permissionStatus,
      permissionChecked,
      promptDismissedThisVisit,
      dismissPromptThisVisit,
      pushSubscribed,
      pushBusy,
      enableBrowserNotifications,
      enablePushOnGestureIfDefault,
      disableBrowserNotifications,
      sendTestPushNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function NotificationPermissionBanner({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { user } = useAuth();
  const {
    permissionChecked,
    permissionStatus,
    promptDismissedThisVisit,
    dismissPromptThisVisit,
    pushBusy,
    enableBrowserNotifications,
  } = useNotifications();
  const [feedback, setFeedback] = useState("");

  if (
    !user ||
    !permissionChecked ||
    !shouldShowNotificationPermissionPrompt({
      permissionStatus,
      dismissedThisVisit: promptDismissedThisVisit,
    })
  ) {
    return null;
  }

  const isDenied = permissionStatus === "denied";

  async function handleAllow() {
    setFeedback("");
    const result = await enableBrowserNotifications();
    if (!result.ok && result.message) {
      setFeedback(result.message);
    }
  }

  return (
    <section
      data-testid="notification-permission-prompt"
      aria-label="Enable StudyWeb device notifications"
      className={cn(
        "hidden md:block rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-foreground sm:px-3.5 sm:py-2.5",
        compact ? "mb-2" : "mb-2.5 sm:mb-3"
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-700 sm:h-8 sm:w-8 dark:text-amber-300">
            {isDenied ? (
              <ShieldAlert className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <BellRing className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground sm:text-[13px]">
              {isDenied
                ? "Device notifications are turned off for StudyWeb"
                : "Allow notifications for StudyWeb"}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
              {isDenied
                ? "Enable site notifications in browser settings for outside-app reminders, then tap Check again."
                : "Receive essential study reminders on your device outside the app."}
            </p>
            {feedback ? (
              <p className="mt-1 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                {feedback}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <button
            type="button"
            data-testid="notification-permission-allow-button"
            disabled={pushBusy}
            onClick={() => void handleAllow()}
            className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-60 sm:px-3.5"
          >
            {pushBusy
              ? "Checking..."
              : isDenied
                ? "Check again"
                : "Allow notifications"}
          </button>
          <button
            type="button"
            data-testid="notification-permission-dismiss-button"
            aria-label="Remind me next visit"
            onClick={dismissPromptThisVisit}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted transition hover:text-foreground sm:min-h-9 sm:min-w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used within NotificationProvider"
    );
  }
  return ctx;
}
