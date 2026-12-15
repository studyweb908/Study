"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BellRing, Sparkles, Volume2, X } from "lucide-react";
import { getToken } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { playCompletionChime } from "@/lib/notification-sound";

export type AppNotification = {
  id: string;
  action: string;
  subject: string;
  time: string;
  href?: string;
  kind?: "default" | "reminder" | "ai";
  ctaLabel?: string;
};

export type NotifyOptions = {
  action: string;
  subject: string;
  href?: string;
  kind?: "default" | "reminder" | "ai";
  ctaLabel?: string;
  playSound?: boolean;
};

type NotificationContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  dismissNotification: (id: string) => void;
  markAllAsRead: () => void;
  refreshFromProgress: () => Promise<void>;
  notify: (options: NotifyOptions) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

function socketBaseUrl() {
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api || api.startsWith("/")) return null;
  return api.replace(/\/api\/?$/, "");
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toast, setToast] = useState<(AppNotification & { withSound?: boolean }) | null>(null);
  const dismissedIds = useRef<Set<string>>(new Set());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [clearedTimestamp, setClearedTimestamp] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const stored = localStorage.getItem("studymind_notifications_cleared_at");
    return stored ? Number(stored) : 0;
  });

  const dismissNotification = useCallback((id: string) => {
    dismissedIds.current.add(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setToast((t) => (t?.id === id ? null : t));
  }, []);

  const markAllAsRead = useCallback(() => {
    const now = Date.now();
    setClearedTimestamp(now);
    if (typeof window !== "undefined") {
      localStorage.setItem("studymind_notifications_cleared_at", now.toString());
    }
    setNotifications((prev) => {
      for (const n of prev) dismissedIds.current.add(n.id);
      return [];
    });
    setToast(null);
  }, []);

  const showToast = useCallback(
    (payload: AppNotification & { withSound?: boolean }) => {
      setToast(payload);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => {
        setToast((t) => (t?.id === payload.id ? null : t));
      }, 6500);
    },
    []
  );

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
      setNotifications((prev) => [item, ...prev].slice(0, 20));
      showToast({ ...item, withSound: Boolean(options.playSound) });
      if (options.playSound) {
        void playCompletionChime();
      }
    },
    [showToast]
  );

  const refreshFromProgress = useCallback(async () => {
    const { progressApi } = await import("@/lib/api");
    try {
      const data = await progressApi.get();
      const clearedAt = clearedTimestamp;
      const mapped = (data.recentActivity || [])
        .filter((n) => {
          const t = new Date(n.time).getTime();
          return !clearedAt || t > clearedAt;
        })
        .slice(0, 8)
        .map((n, i) => ({
          id: n.id ? `progress-${n.id}` : `progress-${i}-${n.time}`,
          action: n.action,
          subject: n.subject,
          time: n.time,
          href: "/activity",
          kind: "default" as const,
        }));
      setNotifications((prev) => {
        const byId = new Map<string, AppNotification>();
        for (const item of [...mapped, ...prev]) {
          const t = new Date(item.time).getTime();
          if (clearedAt && t <= clearedAt) continue;
          if (!dismissedIds.current.has(item.id)) {
            byId.set(item.id, item);
          }
        }
        return [...byId.values()].slice(0, 20);
      });
    } catch {
      /* ignore */
    }
  }, [clearedTimestamp]);

  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setToast(null);
      dismissedIds.current.clear();
      return;
    }

    let cancelled = false;
    const progressTimer = setTimeout(() => {
      if (!cancelled) {
        void refreshFromProgress();
      }
    }, 250);

    const token = getToken();
    const socketUrl = socketBaseUrl();
    let activeSocket: { disconnect: () => void } | null = null;

    if (token && socketUrl) {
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
              return next.slice(0, 20);
            });
            if (payload.kind === "reminder" || /reminder/i.test(payload.action || "")) {
              showToast(payload);
            }
          });
        })
        .catch(() => {
          /* no socket */
        });
    }

    return () => {
      cancelled = true;
      clearTimeout(progressTimer);
      activeSocket?.disconnect();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [userId, refreshFromProgress, showToast]);

  const unreadCount = notifications.length;

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      dismissNotification,
      markAllAsRead,
      refreshFromProgress,
      notify,
    }),
    [notifications, unreadCount, dismissNotification, markAllAsRead, refreshFromProgress, notify]
  );

  const isAiToast = toast?.kind === "ai";

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="notification-toast"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex justify-center px-4 sm:bottom-5 sm:justify-end sm:pr-6"
        >
          <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--dropdown-bg)] shadow-[0_18px_48px_rgba(20,20,20,0.2)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
            <div className="flex items-start gap-3 p-4">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-fg)]">
                {isAiToast ? (
                  <Sparkles className="h-4 w-4" />
                ) : (
                  <BellRing className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {toast.action}
                  </p>
                  {toast.withSound ? (
                    <Volume2
                      className="h-3.5 w-3.5 shrink-0 text-muted"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                  {toast.subject}
                </p>
                {toast.href ? (
                  <Link
                    href={toast.href}
                    className="mt-2 inline-block text-xs font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
                    onClick={() => setToast(null)}
                  >
                    {toast.ctaLabel || (isAiToast ? "View answer" : "Open planner")}
                  </Link>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
                onClick={() => dismissNotification(toast.id)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-0.5 w-full bg-[var(--panel-divider)]">
              <div className="toast-progress-bar h-full w-full bg-[var(--primary)]" />
            </div>
          </div>
        </div>
      ) : null}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used within NotificationProvider");
  }
  return ctx;
}
