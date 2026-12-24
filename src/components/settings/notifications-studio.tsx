"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, BellRing, Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import type { NotificationPreferences } from "@/lib/notifications";
import { cn } from "@/lib/utils";

type ToggleKey = Exclude<keyof NotificationPreferences, "browserPushEnabled">;

type NotificationsStudioProps = {
  notifPrefs: NotificationPreferences;
  pushSupported: boolean;
  permissionStatus: NotificationPermission | "unsupported";
  pushSubscribed: boolean;
  pushBusy: boolean;
  pushAction: "enable" | "disable" | "test" | null;
  layout?: "stacked" | "split";
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTestPush: () => void;
  onToggleNotif: (key: ToggleKey) => void;
};

const PREFERENCE_ROWS: {
  key: ToggleKey;
  title: string;
  description: string;
  activeDetail: string;
}[] = [
  {
    key: "studyReminders",
    title: "Study reminders",
    description:
      "Get notified when a scheduled planner task is approaching or when you open StudyWeb.",
    activeDetail: "Surfaces overdue & upcoming planner alerts plus streak safety nudges.",
  },
  {
    key: "quizResults",
    title: "Quiz results",
    description:
      "Receive updates when a quiz finishes, including score and weak topics.",
    activeDetail: "Highlights score milestones and topics queued for review.",
  },
  {
    key: "groupMessages",
    title: "Group messages",
    description:
      "Stay informed about new discussions, notes, and announcements in your study groups.",
    activeDetail: "Delivers unread messages & shared deck mentions cleanly.",
  },
  {
    key: "weeklyReport",
    title: "Weekly progress digest",
    description:
      "A concise recap of study hours, quiz mastery, and completed tasks each week.",
    activeDetail: "Compiled every Sunday evening based on your logged study blocks.",
  },
];

/**
 * Aave Bell Ring (Shots 1601782438) + Quartr Checkbox Pulse (Shots 1860547486)
 * + Sudoku Conditional Reminder Reveal (Shots 1253728990) inspired Notification Studio.
 */
export function NotificationsStudio({
  notifPrefs,
  pushSupported,
  permissionStatus,
  pushSubscribed,
  pushBusy,
  pushAction,
  layout = "split",
  onEnablePush,
  onDisablePush,
  onTestPush,
  onToggleNotif,
}: NotificationsStudioProps) {
  const prefersReduced = useReducedMotion();
  const pushActive = pushSubscribed && permissionStatus === "granted";

  return (
    <div
      className={
        layout === "split"
          ? "grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start"
          : "space-y-4"
      }
    >
      <GlassCard
        className={cn(
          "p-5 sm:p-6",
          layout === "split" && "xl:sticky xl:top-6 xl:col-span-5"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
          <div className="flex items-start gap-3">
            <motion.div
              animate={
                !pushActive && permissionStatus !== "denied" && !prefersReduced
                  ? { rotate: [0, -10, 10, -6, 4, 0] }
                  : { rotate: 0 }
              }
              transition={
                !pushActive && permissionStatus !== "denied" && !prefersReduced
                  ? { duration: 0.9, repeat: Infinity, repeatDelay: 4.5, ease: "easeInOut" }
                  : { duration: 0.2 }
              }
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                pushActive
                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                  : "border-[var(--section-border)] bg-[var(--section-tint)] text-[var(--primary)]"
              )}
            >
              <BellRing className="h-4.5 w-4.5" />
            </motion.div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Browser &amp; Closed-Browser Push Alerts
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Receive StudyWeb study reminders, group messages, and AI updates both inside the app and when Chrome runs in the background.
              </p>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              pushActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : permissionStatus === "denied"
                  ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                  : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                pushActive
                  ? "bg-emerald-500"
                  : permissionStatus === "denied"
                    ? "bg-red-500"
                    : "bg-muted"
              )}
            />
            {pushActive
              ? "Active (background push on)"
              : permissionStatus === "granted"
                ? "Permission granted"
                : permissionStatus === "denied"
                  ? "Blocked in browser"
                  : pushSupported
                    ? "Not enabled"
                    : "In-app only"}
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          {pushSupported && !pushActive ? (
            <Button
              type="button"
              data-testid="enable-push-button"
              disabled={pushBusy || permissionStatus === "denied"}
              onClick={onEnablePush}
              className="h-11 w-full sm:h-10 sm:w-auto"
            >
              <Bell className="h-4 w-4" />
              {pushAction === "enable"
                ? "Enabling…"
                : "Enable background notifications"}
            </Button>
          ) : null}

          {pushSupported && pushActive ? (
            <Button
              type="button"
              variant="outline"
              data-testid="disable-push-button"
              disabled={pushBusy}
              onClick={onDisablePush}
              className="h-11 w-full sm:h-10 sm:w-auto"
            >
              {pushAction === "disable"
                ? "Turning off…"
                : "Turn off background push"}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            data-testid="test-push-button"
            disabled={pushBusy}
            onClick={onTestPush}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            <Send className="h-4 w-4" />
            {pushAction === "test" ? "Sending…" : "Send test notification"}
          </Button>
        </div>

        {permissionStatus === "denied" ? (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400">
            Notifications are blocked for this site in your browser settings. Click the lock/site icon beside the address bar and set Notifications to Allow.
          </p>
        ) : (
          <p className="mt-3 text-xs text-muted">
            Tip: Keep site notifications allowed in your browser so Service Worker push alerts arrive cleanly even when closed.
          </p>
        )}
      </GlassCard>

      <GlassCard className={cn("p-5 sm:p-6", layout === "split" && "xl:col-span-7")}>
        <div className="mb-4 border-b border-[var(--panel-divider)] pb-4">
          <h2 className="text-sm font-semibold text-foreground">
            Notification Preferences
          </h2>
          <p className="mt-1 text-xs text-muted">
            Choose which study alerts and digests StudyWeb surfaces for you.
          </p>
        </div>

        <div className="divide-y divide-[var(--panel-divider)]">
          {PREFERENCE_ROWS.map((item) => {
            const on = notifPrefs[item.key];
            return (
              <div
                key={item.key}
                className="py-4 first:pt-1 last:pb-1"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {item.title}
                      </p>
                      <motion.span
                        initial={false}
                        animate={
                          on
                            ? { scale: prefersReduced ? 1 : [0.75, 1.15, 1], opacity: 1 }
                            : { scale: 0.75, opacity: 0 }
                        }
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" strokeWidth={2.8} />
                      </motion.span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {item.description}
                    </p>
                  </div>

                  <motion.button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${item.title}: ${on ? "On" : "Off"}`}
                    whileTap={prefersReduced ? undefined : { scale: 0.94 }}
                    onClick={() => onToggleNotif(item.key)}
                    className={cn(
                      "relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors sm:h-6 sm:w-11",
                      on
                        ? "border-[var(--primary)] bg-[var(--primary)]"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                    )}
                  >
                    <motion.span
                      layout
                      transition={
                        prefersReduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 520, damping: 32 }
                      }
                      className={cn(
                        "inline-block h-5 w-5 rounded-full shadow-sm sm:h-4 sm:w-4",
                        on
                          ? "ml-auto bg-[var(--primary-fg)]"
                          : "mr-auto bg-foreground/45"
                      )}
                    />
                  </motion.button>
                </div>

                {/* Sudoku (Shots 1253728990): subtle conditional detail reveal when switched ON */}
                <AnimatePresence initial={false}>
                  {on ? (
                    <motion.div
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="mt-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 px-3 py-2 text-[11px] font-medium text-muted">
                        {item.activeDetail}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
