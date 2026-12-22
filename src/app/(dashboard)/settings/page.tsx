"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bell,
  BellRing,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import {
  authApi,
  plannerApi,
  progressApi,
  type PlannerTaskRecord,
  type ProgressPayload,
} from "@/lib/api";
import {
  buildDayActivityMap,
  computeStreakSummary,
  type StreakSummary,
} from "@/lib/dashboard-calendar";
import { isDemoEmail } from "@/lib/demo-seed";
import { mainNav } from "@/lib/navigation";
import {
  DEFAULT_MOBILE_NAV_ROUTES,
  getCustomizableMobileNavItems,
  MOBILE_NAV_STORAGE_KEY,
  MOBILE_PRIMARY_LABELS,
  moveMobileNavSlot,
  normalizeMobileNavRoutes,
  readStoredMobileNavRoutes,
  saveStoredMobileNavRoutes,
  swapOrSetMobileNavSlot,
} from "@/lib/mobile-nav";
import {
  DEFAULT_NOTIFICATION_PREFS,
  normalizeNotificationPrefs,
  type NotificationPreferences,
} from "@/lib/notifications";
import { getSectionTheme } from "@/lib/section-themes";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { useTheme, type ThemeMode } from "@/components/providers/theme-provider";
import { StudyProfileSection } from "@/components/settings/study-profile-section";
import { DeleteAccountSection } from "@/components/settings/delete-account-section";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { cn } from "@/lib/utils";

type SettingsTab = "account" | "customization" | "notifications";

const ALLOWED_NAV_ROUTES = mainNav.map((item) => item.href);

const NAV_ICON_MAP = new Map<string, LucideIcon>(
  mainNav.map((item) => [item.href, item.icon])
);

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted">{label}</label>
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="pr-11 text-base sm:pr-10 sm:text-sm"
          autoComplete="new-password"
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow((s) => !s)}
          className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:right-2 sm:h-8 sm:w-8"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { user, setUser, refreshUser, requestLogout } = useAuth();
  const { theme: themeMode, setTheme } = useTheme();
  const {
    pushSupported,
    permissionStatus,
    pushSubscribed,
    pushBusy,
    enableBrowserNotifications,
    disableBrowserNotifications,
    sendTestPushNotification,
  } = useNotifications();
  const fileRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>("account");
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || "");
  const [authProvider, setAuthProvider] = useState<"google" | "local">(
    user?.authProvider || "local"
  );
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingNav, setSavingNav] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [mobileNavRoutes, setMobileNavRoutes] = useState<string[]>([
    ...DEFAULT_MOBILE_NAV_ROUTES,
  ]);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [pushAction, setPushAction] = useState<
    "enable" | "disable" | "test" | null
  >(null);

  const [streakProgress, setStreakProgress] = useState<ProgressPayload | null>(null);
  const [streakTodayTasks, setStreakTodayTasks] = useState<PlannerTaskRecord[]>([]);
  const [streakWeekTasks, setStreakWeekTasks] = useState<PlannerTaskRecord[]>([]);
  const [streakLoading, setStreakLoading] = useState(true);
  const [streakError, setStreakError] = useState(false);
  const [streakNow, setStreakNow] = useState<Date | null>(null);

  const isGoogle = authProvider === "google";
  const isDemoUser = isDemoEmail(user?.email);

  useEffect(() => {
    setStreakNow(new Date());
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setBio((prev) => prev || user.bio || "");
      setAvatarUrl(user.avatar || "");
      setAuthProvider(user.authProvider || "local");
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    async function loadStreakData() {
      setStreakLoading(true);
      setStreakError(false);
      try {
        const [progressRes, todayRes, weekRes] = await Promise.allSettled([
          progressApi.get(),
          plannerApi.listToday(),
          plannerApi.listWeek(),
        ]);
        if (cancelled) return;
        let anySucceeded = false;
        if (progressRes.status === "fulfilled") {
          setStreakProgress(progressRes.value);
          anySucceeded = true;
        }
        if (todayRes.status === "fulfilled") {
          setStreakTodayTasks(todayRes.value.tasks ?? []);
          anySucceeded = true;
        }
        if (weekRes.status === "fulfilled") {
          setStreakWeekTasks(weekRes.value.tasks ?? []);
          anySucceeded = true;
        }
        if (!anySucceeded) {
          setStreakError(true);
        }
      } catch {
        if (!cancelled) setStreakError(true);
      } finally {
        if (!cancelled) setStreakLoading(false);
      }
    }
    void loadStreakData();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const streakSummary: StreakSummary = useMemo(() => {
    if (!streakNow) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        activeToday: false,
        activeDaysThisMonth: 0,
        totalActiveDays: 0,
        weekDays: [],
      };
    }
    const activityMap = buildDayActivityMap({
      activities: streakProgress?.recentActivity,
      activityDates: streakProgress?.activityDates,
      tasks: streakWeekTasks.length > 0 ? streakWeekTasks : streakTodayTasks,
    });
    return computeStreakSummary(activityMap, streakNow);
  }, [streakProgress, streakWeekTasks, streakTodayTasks, streakNow]);

  const userMobileNavRoutes = user?.preferences?.mobileNavRoutes;
  const userNotifPrefs = user?.preferences?.notificationPrefs;

  useEffect(() => {
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_NAV_STORAGE_KEY)
    );
    if (hasLocal) {
      const stored = readStoredMobileNavRoutes(ALLOWED_NAV_ROUTES);
      if (stored) setMobileNavRoutes(stored);
      return;
    }
    if (userMobileNavRoutes?.length) {
      setMobileNavRoutes(
        normalizeMobileNavRoutes(userMobileNavRoutes, ALLOWED_NAV_ROUTES)
      );
      return;
    }
    setMobileNavRoutes([...DEFAULT_MOBILE_NAV_ROUTES]);
  }, [userMobileNavRoutes]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("studymind_notification_prefs");
      if (raw) {
        setNotifPrefs(normalizeNotificationPrefs(JSON.parse(raw)));
        return;
      }
    } catch {
      /* ignore */
    }
    if (userNotifPrefs) {
      setNotifPrefs(normalizeNotificationPrefs(userNotifPrefs));
    }
  }, [userNotifPrefs]);

  const previewTabs = useMemo(
    () => getCustomizableMobileNavItems(mainNav, mobileNavRoutes),
    [mobileNavRoutes]
  );

  function handleLogout() {
    requestLogout();
  }

  async function saveAccount() {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const { user: updated } = await authApi.updateProfile({
        name,
        bio,
        password: !isGoogle && password ? password : undefined,
        newPassword: !isGoogle && newPassword ? newPassword : undefined,
        preferences: {
          theme: themeMode === "light" ? "Light" : "Dark",
        },
      });
      setUser({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar,
        bio: updated.bio,
        authProvider: updated.authProvider,
        preferences: updated.preferences,
      });
      setMessage("Profile updated successfully.");
      setPassword("");
      setNewPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveMobileBottomNav(
    nextRoutes: readonly string[] = mobileNavRoutes
  ) {
    setError("");
    setMessage("");
    setSavingNav(true);
    const normalized = normalizeMobileNavRoutes(nextRoutes, ALLOWED_NAV_ROUTES);
    setMobileNavRoutes(normalized);
    saveStoredMobileNavRoutes(normalized);

    try {
      const { user: updated } = await authApi.updateProfile({
        preferences: {
          mobileNavRoutes: normalized,
        },
      });
      setUser({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar,
        bio: updated.bio,
        authProvider: updated.authProvider,
        preferences: updated.preferences,
      });
      setMessage("Mobile bottom navigation saved.");
    } catch {
      // Local storage is already saved and live-applied even if network sync is offline
      setMessage("Mobile bottom navigation saved on this device.");
    } finally {
      setSavingNav(false);
    }
  }

  function handleSlotChange(slotIndex: number, nextHref: string) {
    setMobileNavRoutes((prev) =>
      swapOrSetMobileNavSlot(prev, slotIndex, nextHref)
    );
    setSelectedSlot(slotIndex);
    setMessage("");
  }

  function handleMoveSlot(fromIndex: number, delta: -1 | 1) {
    const toIndex = fromIndex + delta;
    if (toIndex < 0 || toIndex >= mobileNavRoutes.length) return;
    setMobileNavRoutes((prev) => moveMobileNavSlot(prev, fromIndex, toIndex));
    setSelectedSlot(toIndex);
    setMessage("");
  }

  async function handleResetMobileNav() {
    const defaults = [...DEFAULT_MOBILE_NAV_ROUTES];
    setMobileNavRoutes(defaults);
    setSelectedSlot(0);
    await saveMobileBottomNav(defaults);
  }

  async function onAvatarSelected(file: File | undefined) {
    if (!file || isGoogle) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG, PNG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5MB.");
      return;
    }
    setError("");
    setMessage("");
    setUploading(true);
    try {
      const { user: updated } = await authApi.uploadAvatar(file);
      setAvatarUrl(updated.avatar || "");
      setUser({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar,
        bio: updated.bio,
        authProvider: updated.authProvider || "local",
        preferences: updated.preferences,
      });
      await refreshUser().catch(() => {});
      setMessage("Profile photo updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function toggleNotif(
    key: Exclude<keyof NotificationPreferences, "browserPushEnabled">
  ) {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("studymind_notification_prefs", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      void authApi
        .updateProfile({ preferences: { notificationPrefs: next } })
        .catch(() => {});
      return next;
    });
  }

  async function handleEnablePush() {
    setError("");
    setMessage("");
    setPushAction("enable");
    try {
      const res = await enableBrowserNotifications();
      if (res.ok) {
        setMessage(res.message);
        setNotifPrefs((prev) => {
          const next = { ...prev, browserPushEnabled: true };
          void authApi
            .updateProfile({ preferences: { notificationPrefs: next } })
            .catch(() => {});
          return next;
        });
      } else {
        setError(res.message);
      }
    } finally {
      setPushAction(null);
    }
  }

  async function handleDisablePush() {
    setError("");
    setMessage("");
    setPushAction("disable");
    try {
      await disableBrowserNotifications();
      setNotifPrefs((prev) => {
        const next = { ...prev, browserPushEnabled: false };
        try {
          localStorage.setItem(
            "studymind_notification_prefs",
            JSON.stringify(next)
          );
        } catch {
          /* ignore */
        }
        void authApi
          .updateProfile({ preferences: { notificationPrefs: next } })
          .catch(() => {});
        return next;
      });
      setMessage("Background browser push notifications turned off for this device.");
    } finally {
      setPushAction(null);
    }
  }

  async function handleTestPush() {
    setError("");
    setMessage("");
    setPushAction("test");
    try {
      const res = await sendTestPushNotification();
      if (res.ok) {
        setMessage(res.message);
      } else {
        setError(res.message);
      }
    } finally {
      setPushAction(null);
    }
  }

  const initials = (name || user?.name || "?")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Settings"
          subtitle="Manage your account, bottom navigation, and preferences"
        />
      }
    >
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-6 sm:pb-4">
        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </div>
        ) : null}
        {message ? (
          <div
            role="status"
            className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
          >
            {message}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-full">
            <SlidingTabs<SettingsTab>
              layoutId="settings-tab-indicator"
              value={activeTab}
              onChange={(next) => {
                const order: SettingsTab[] = ["account", "customization", "notifications"];
                setTabDirection(order.indexOf(next) >= order.indexOf(activeTab) ? 1 : -1);
                setActiveTab(next);
                setError("");
                setMessage("");
              }}
              ariaLabel="Settings sections"
              items={[
                { value: "account", label: "Account" },
                { value: "customization", label: "Customization", icon: SlidersHorizontal },
                { value: "notifications", label: "Notifications" },
              ]}
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="settings-header-logout-button"
            onClick={handleLogout}
            className="h-10 w-full border-red-500/30 text-red-600 hover:bg-red-500/10 hover:text-red-700 sm:h-8 sm:w-auto dark:text-red-400 dark:hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
        {activeTab === "account" ? (
          <motion.div
            key="settings-account"
            initial={{ opacity: 0, x: tabDirection * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDirection * -14 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <GlassCard className="p-5 sm:p-6">
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4 border-b border-[var(--panel-divider)] pb-5">
                  <div className="relative">
                    <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--primary)] text-xl font-semibold text-[var(--primary-fg)] shadow-sm">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        initials
                      )}
                    </div>
                    {!isGoogle ? (
                      <button
                        type="button"
                        aria-label="Upload profile photo"
                        disabled={uploading}
                        onClick={() => fileRef.current?.click()}
                        className="absolute -bottom-1.5 -right-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-sm transition hover:bg-[var(--panel-hover)] disabled:opacity-60 sm:-bottom-1 sm:-right-1 sm:h-8 sm:w-8"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => void onAvatarSelected(e.target.files?.[0])}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold text-foreground">
                        {name || user?.name || "Your profile"}
                      </h2>
                      <span
                        data-testid="profile-streak-badge"
                        className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/25 bg-orange-500/12 px-2.5 py-0.5 text-xs font-semibold text-orange-600 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300"
                      >
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        {streakLoading
                          ? "Loading streak…"
                          : `${streakSummary.currentStreak} ${
                              streakSummary.currentStreak === 1 ? "day" : "days"
                            } streak`}
                      </span>
                    </div>
                    <p className="truncate text-sm text-muted">{user?.email}</p>
                    <p className="mt-1 text-xs text-muted">
                      {isGoogle
                        ? "Signed in with Google — profile photo synced automatically."
                        : avatarUrl
                          ? "Custom profile photo"
                          : "Upload a portrait to personalize your workspace."}
                    </p>
                    {!isGoogle ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="mt-2.5 h-10 sm:h-8"
                        disabled={uploading}
                        onClick={() => fileRef.current?.click()}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {uploading ? "Uploading…" : avatarUrl ? "Change photo" : "Add photo"}
                      </Button>
                    ) : (
                      <span className="mt-2 inline-block text-xs font-medium text-muted">
                        Google account
                      </span>
                    )}
                  </div>
                </div>

                {/* Study Streak Summary */}
                <section
                  data-testid="profile-streak-card"
                  className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-orange-500/25 bg-orange-500/12 text-orange-600 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300">
                        <Flame className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                          Study streak
                        </p>
                        <div className="mt-0.5 flex items-baseline gap-2">
                          <span
                            data-testid="profile-streak-count"
                            className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground"
                          >
                            {streakLoading ? "—" : streakSummary.currentStreak}
                          </span>
                          <span className="text-sm font-medium text-muted">
                            {streakSummary.currentStreak === 1 ? "day streak" : "days streak"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Link
                      href="/progress"
                      prefetch={false}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-0"
                    >
                      Progress
                      <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
                    </Link>
                  </div>

                  <p className="mt-2.5 text-xs text-muted">
                    {streakError
                      ? "Streak data is temporarily unavailable. Your profile settings remain fully editable."
                      : streakLoading
                        ? "Checking your study activity…"
                        : streakSummary.activeToday
                          ? "Active today — your study streak is secured for today."
                          : streakSummary.currentStreak > 0
                            ? "Complete one study action today to extend your active streak."
                            : "Upload material, complete a quiz, or finish a study task today to start your streak."}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3 sm:gap-2.5">
                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span className="truncate">Best streak</span>
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                        {streakLoading
                          ? "—"
                          : `${streakSummary.longestStreak} ${
                              streakSummary.longestStreak === 1 ? "day" : "days"
                            }`}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span className="truncate">This month</span>
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                        {streakLoading
                          ? "—"
                          : `${streakSummary.activeDaysThisMonth} ${
                              streakSummary.activeDaysThisMonth === 1 ? "day" : "days"
                            }`}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <Flame className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                        <span className="truncate">Total active</span>
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                        {streakLoading
                          ? "—"
                          : `${streakSummary.totalActiveDays} ${
                              streakSummary.totalActiveDays === 1 ? "day" : "days"
                            }`}
                      </p>
                    </div>
                  </div>

                  {/* Compact Mon-Sun weekly activity strip */}
                  <div className="mt-3.5 grid grid-cols-7 gap-1 sm:gap-1.5">
                    {streakSummary.weekDays.map((day) => (
                      <div
                        key={day.dateKey}
                        title={`${day.shortLabel} ${day.dayNumber}: ${
                          day.active ? `${day.count} study action${day.count === 1 ? "" : "s"}` : "No activity"
                        }`}
                        className={cn(
                          "flex flex-col items-center justify-center rounded-xl border py-1.5 text-center transition-colors",
                          day.active
                            ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300"
                            : day.isToday
                              ? "border-[var(--primary)]/50 bg-[var(--surface-solid)] text-foreground"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)]/60 text-muted",
                          day.isFuture && "opacity-55"
                        )}
                      >
                        <span className="text-[10px] font-semibold leading-none">
                          {day.shortLabel}
                        </span>
                        <span className="mt-1 font-mono text-[11px] font-medium tabular-nums leading-none">
                          {day.dayNumber}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <UserRound className="h-4 w-4 text-muted" />
                    <h3 className="text-sm font-semibold text-foreground">Personal details</h3>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">
                        Full name
                      </label>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">
                        Email
                      </label>
                      <Input value={user?.email || ""} disabled className="text-base sm:text-sm" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-muted">Bio</label>
                      <Input
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="A short note about your study goals"
                        className="text-base sm:text-sm"
                      />
                    </div>
                  </div>
                </section>

                <FeatureErrorBoundary
                  title="Study profile section unavailable"
                  description="Your other account settings remain accessible."
                  resetLabel="Reload study profile"
                >
                  <StudyProfileSection />
                </FeatureErrorBoundary>

                <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--panel-divider)] pt-5">
                  <div className="flex items-start gap-2.5">
                    <Palette className="mt-0.5 h-4 w-4 text-muted" />
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Appearance</h3>
                      <p className="mt-0.5 text-xs text-muted">
                        Switch between light and dark theme across StudyWeb.
                      </p>
                    </div>
                  </div>
                  <SlidingTabs<ThemeMode>
                    layoutId="settings-theme-indicator"
                    value={themeMode}
                    onChange={(mode) => setTheme(mode)}
                    size="sm"
                    ariaLabel="Workspace theme"
                    items={[
                      { value: "light", label: "Light", icon: Sun },
                      { value: "dark", label: "Dark", icon: Moon },
                    ]}
                  />
                </section>

                {isGoogle ? (
                  <section className="space-y-1.5 border-t border-[var(--panel-divider)] pt-5">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-muted" />
                      <h3 className="text-sm font-semibold text-foreground">Password</h3>
                    </div>
                    <p className="text-xs leading-relaxed text-muted">
                      Password management is handled through your Google account.
                    </p>
                  </section>
                ) : isDemoUser ? (
                  <section className="space-y-1.5 border-t border-[var(--panel-divider)] pt-5">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-muted" />
                      <h3 className="text-sm font-semibold text-foreground">Demo profile</h3>
                    </div>
                    <p className="text-xs leading-relaxed text-muted">
                      You are signed in with the demo workspace. Profile details, photo, theme,
                      bottom navigation, and notification preferences can be edited freely.
                    </p>
                  </section>
                ) : (
                  <section className="space-y-4 border-t border-[var(--panel-divider)] pt-5">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-muted" />
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">Password</h3>
                        <p className="text-xs text-muted">
                          Leave blank to keep your current password.
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <PasswordField
                        label="Current password"
                        value={password}
                        onChange={setPassword}
                        placeholder="Enter current password"
                      />
                      <PasswordField
                        label="New password"
                        value={newPassword}
                        onChange={setNewPassword}
                        placeholder="Enter new password"
                      />
                    </div>
                  </section>
                )}

                <div className="flex justify-end border-t border-[var(--panel-divider)] pt-5">
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => void saveAccount()}
                    disabled={saving || !name.trim()}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              </div>
            </GlassCard>

            {/* Explicit Account Session & Log Out Card */}
            <GlassCard className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">Account session</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Signed in as{" "}
                    <span className="font-medium text-foreground">
                      {user?.email || "your StudyWeb account"}
                    </span>
                    . Log out anytime to switch accounts or protect your device.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  data-testid="settings-logout-button"
                  onClick={handleLogout}
                  className="w-full shrink-0 border-red-500/35 bg-red-500/8 text-red-600 hover:bg-red-500/15 hover:text-red-700 sm:w-auto dark:text-red-400 dark:hover:text-red-300"
                >
                  <LogOut className="h-4 w-4" />
                  Log out of StudyWeb
                </Button>
              </div>
            </GlassCard>

            <FeatureErrorBoundary
              title="Account deletion section unavailable"
              description="Your profile and other account settings remain accessible."
              resetLabel="Reload"
            >
              <DeleteAccountSection />
            </FeatureErrorBoundary>
          </motion.div>
        ) : null}

        {activeTab === "customization" ? (
          <motion.div
            key="settings-customization"
            initial={{ opacity: 0, x: tabDirection * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDirection * -14 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {/* 1. Classic 5-Tab Mobile Bottom Navigation Bar Preview */}
            <GlassCard className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      Mobile Bottom Navigation Bar
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Choose the 5 shortcuts pinned to your full-width mobile
                      bottom bar and arrange their left-to-right order.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="reset-mobile-nav-button"
                  onClick={() => void handleResetMobileNav()}
                  disabled={savingNav}
                  className="h-10 w-full sm:h-8 sm:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset default
                </Button>
              </div>

              <div className="mt-5 space-y-3">
                <p className="text-xs font-semibold text-muted">
                  Live bottom bar preview
                </p>

                <div
                  data-testid="bottom-nav-preview"
                  className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--background)] pt-6 shadow-sm"
                >
                  <div className="mx-4 mb-4 rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 px-3 py-3 text-center text-xs text-muted">
                    Viewing:{" "}
                    <span className="font-semibold text-foreground">
                      {previewTabs[selectedSlot]?.label}
                    </span>{" "}
                    ({previewTabs[selectedSlot]?.href})
                  </div>
                  <div className="glass-bottom-bar grid h-16 grid-cols-5 items-center gap-0.5 px-1">
                    {previewTabs.map((tab, idx) => {
                      const Icon =
                        NAV_ICON_MAP.get(tab.href) ?? LayoutDashboard;
                      const active = selectedSlot === idx;
                      return (
                        <button
                          key={`${tab.href}-${idx}`}
                          type="button"
                          onClick={() => setSelectedSlot(idx)}
                          aria-pressed={active}
                          className={cn(
                            "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 text-[10px] sm:text-[11px] leading-none transition-colors",
                            active
                              ? "bg-[var(--section-tint)] font-semibold text-[var(--primary)]"
                              : "font-medium text-muted hover:text-foreground"
                          )}
                        >
                          <Icon
                            className="h-[19px] w-[19px] shrink-0"
                            strokeWidth={active ? 2.2 : 1.85}
                          />
                          <span className="max-w-full truncate">
                            {tab.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </GlassCard>

            {/* 2. 5 Bottom Bar Slots */}
            <GlassCard className="p-5 sm:p-6">
              <div className="space-y-4">
                <div className="border-b border-[var(--panel-divider)] pb-3.5">
                  <h3 className="text-sm font-semibold text-foreground">
                    Bottom Bar Slots (5 Tabs)
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Selecting an already-assigned destination swaps positions
                    cleanly without duplicates.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {previewTabs.map((tab, idx) => {
                    const Icon = NAV_ICON_MAP.get(tab.href) ?? LayoutDashboard;
                    const sectionTheme = getSectionTheme(tab.href);
                    const isHighlighted = selectedSlot === idx;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex flex-col gap-2.5 rounded-2xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                          isHighlighted
                            ? "border-[var(--primary)]/50 bg-[var(--section-tint)]/60"
                            : "border-[var(--panel-border)] bg-[var(--background)]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="font-mono text-xs font-semibold tabular-nums text-muted">
                            0{idx + 1}
                          </span>
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]",
                              sectionTheme.iconClass
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {tab.label}
                            </p>
                            <p className="truncate text-xs text-muted">
                              Slot {idx + 1} · {tab.href}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Bottom bar slot ${idx + 1}`}
                            data-testid={`mobile-nav-slot-${idx + 1}`}
                            value={mobileNavRoutes[idx] || tab.href}
                            onChange={(e) =>
                              handleSlotChange(idx, e.target.value)
                            }
                            className="h-11 min-w-[160px] flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-10 sm:w-52 sm:flex-none sm:text-sm"
                          >
                            {mainNav.map((navOption) => {
                              const shortLabel =
                                MOBILE_PRIMARY_LABELS[navOption.href] ??
                                navOption.label;
                              const optionText =
                                shortLabel === navOption.label
                                  ? shortLabel
                                  : `${shortLabel} (${navOption.label})`;
                              return (
                                <option
                                  key={navOption.href}
                                  value={navOption.href}
                                >
                                  {optionText}
                                </option>
                              );
                            })}
                          </select>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Move slot ${idx + 1} left`}
                              disabled={idx === 0}
                              onClick={() => handleMoveSlot(idx, -1)}
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40 sm:h-10 sm:w-9"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move slot ${idx + 1} right`}
                              disabled={idx === previewTabs.length - 1}
                              onClick={() => handleMoveSlot(idx, 1)}
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40 sm:h-10 sm:w-9"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </GlassCard>

            {/* Save Customization Footer */}
            <GlassCard className="p-4 sm:p-5">
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted">
                  Changes apply across your mobile bottom bar once saved.
                </p>
                <Button
                  type="button"
                  data-testid="save-mobile-nav-button"
                  className="w-full sm:w-auto"
                  disabled={savingNav}
                  onClick={() => void saveMobileBottomNav()}
                >
                  {savingNav ? "Saving…" : "Save bottom bar"}
                </Button>
              </div>
            </GlassCard>
          </motion.div>
        ) : null}

        {activeTab === "notifications" ? (
          <motion.div
            key="settings-notifications"
            initial={{ opacity: 0, x: tabDirection * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDirection * -14 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
          <GlassCard className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
              <div className="flex items-start gap-2.5">
                <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Browser &amp; Closed-Browser Push Alerts
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Receive StudyWeb study reminders, group messages, and AI
                    updates both when you open the app and when you leave or
                    close Chrome.
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold",
                  pushSubscribed && permissionStatus === "granted"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : permissionStatus === "denied"
                      ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                )}
              >
                {pushSubscribed && permissionStatus === "granted"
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
              {pushSupported && (!pushSubscribed || permissionStatus !== "granted") ? (
                <Button
                  type="button"
                  data-testid="enable-push-button"
                  disabled={pushBusy || permissionStatus === "denied"}
                  onClick={() => void handleEnablePush()}
                  className="h-11 w-full sm:h-10 sm:w-auto"
                >
                  <Bell className="h-4 w-4" />
                  {pushAction === "enable"
                    ? "Enabling…"
                    : "Enable background notifications"}
                </Button>
              ) : null}

              {pushSupported && pushSubscribed && permissionStatus === "granted" ? (
                <Button
                  type="button"
                  variant="outline"
                  data-testid="disable-push-button"
                  disabled={pushBusy}
                  onClick={() => void handleDisablePush()}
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
                onClick={() => void handleTestPush()}
                className="h-11 w-full sm:h-10 sm:w-auto"
              >
                <Send className="h-4 w-4" />
                {pushAction === "test" ? "Sending…" : "Send test notification"}
              </Button>
            </div>

            {permissionStatus === "denied" ? (
              <p className="mt-3 text-xs text-red-600 dark:text-red-400">
                Notifications are blocked for this site in your browser settings.
                Click the lock/site icon next to the address bar and set
                Notifications to Allow.
              </p>
            ) : (
              <p className="mt-3 text-xs text-muted">
                Tip: In Chrome desktop settings, ensure notifications are allowed
                for this site so Service Worker push alerts continue arriving
                even when the browser is closed.
              </p>
            )}
          </GlassCard>

          <GlassCard className="p-5 sm:p-6">
            <div className="mb-4 border-b border-[var(--panel-divider)] pb-4">
              <h2 className="text-sm font-semibold text-foreground">
                Notification preferences
              </h2>
              <p className="mt-1 text-xs text-muted">
                Choose which study alerts and summaries StudyWeb surfaces for you.
              </p>
            </div>

            <div className="divide-y divide-[var(--panel-divider)]">
              {(
                [
                  {
                    key: "studyReminders" as const,
                    title: "Study reminders",
                    description:
                      "Get notified when a scheduled planner task is approaching or when you open StudyWeb.",
                  },
                  {
                    key: "quizResults" as const,
                    title: "Quiz results",
                    description:
                      "Receive updates when a quiz finishes, including score and weak topics.",
                  },
                  {
                    key: "groupMessages" as const,
                    title: "Group messages",
                    description:
                      "Stay informed about new discussions, notes, and announcements in your study groups.",
                  },
                  {
                    key: "weeklyReport" as const,
                    title: "Weekly progress digest",
                    description:
                      "A concise recap of study hours, quiz mastery, and completed tasks each week.",
                  },
                ]
              ).map((item) => {
                const on = notifPrefs[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-4 py-4 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        {item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${item.title}: ${on ? "On" : "Off"}`}
                      onClick={() => toggleNotif(item.key)}
                      className={cn(
                        "relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors sm:h-6 sm:w-11",
                        on
                          ? "border-[var(--primary)] bg-[var(--primary)]"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-150 sm:h-4 sm:w-4",
                          on
                            ? "translate-x-5 bg-[var(--primary-fg)]"
                            : "translate-x-0 bg-foreground/45"
                        )}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </GlassCard>
          </motion.div>
        ) : null}
        </AnimatePresence>
      </div>
    </PageShell>
  );
}
