"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Flame,
  LayoutDashboard,
  Lock,
  LogOut,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trophy,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  authApi,
  plannerApi,
  progressApi,
  STUDYWEB_STREAK_EXTENDED_EVENT,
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
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { AppearanceStudioCard } from "@/components/settings/appearance-studio-card";
import { DailyStudyGoalSection } from "@/components/settings/daily-study-goal-section";
import { DeleteAccountSection } from "@/components/settings/delete-account-section";
import { MobileNavStudio } from "@/components/settings/mobile-nav-studio";
import { NotificationsStudio } from "@/components/settings/notifications-studio";
import { PlanUsageSection } from "@/components/settings/plan-usage-section";
import { StudyProfileSection } from "@/components/settings/study-profile-section";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { cn } from "@/lib/utils";

type SettingsSection =
  | "all"
  | "profile"
  | "goals"
  | "appearance"
  | "navigation"
  | "notifications"
  | "plan"
  | "security";

const ALLOWED_NAV_ROUTES = mainNav.map((item) => item.href);

const NAV_ICON_MAP = new Map<string, LucideIcon>(
  mainNav.map((item) => [item.href, item.icon])
);

const SECTION_KEYWORDS: Record<Exclude<SettingsSection, "all">, string[]> = {
  profile: [
    "profile",
    "account",
    "name",
    "email",
    "bio",
    "avatar",
    "photo",
    "study profile",
    "school",
    "age",
    "location",
    "ai tool",
  ],
  goals: [
    "streak",
    "goal",
    "daily",
    "time",
    "timer",
    "minutes",
    "habit",
    "duolingo",
    "celebration",
    "best streak",
    "week",
  ],
  appearance: [
    "appearance",
    "theme",
    "light",
    "dark",
    "mode",
    "color",
    "display",
    "studio",
    "daylight",
    "midnight",
  ],
  navigation: [
    "bottom bar",
    "navigation",
    "mobile",
    "dock",
    "tabs",
    "shortcuts",
    "reorder",
    "customize",
  ],
  notifications: [
    "notifications",
    "push",
    "alerts",
    "reminders",
    "quiz results",
    "group messages",
    "weekly digest",
    "chrome",
    "bell",
  ],
  plan: [
    "plan",
    "usage",
    "quota",
    "limit",
    "free",
    "pro",
    "upgrade",
    "upi",
    "utr",
    "billing",
    "voice",
    "demo",
  ],
  security: [
    "security",
    "password",
    "auth",
    "google",
    "demo",
    "session",
    "log out",
    "logout",
    "sign out",
    "delete",
    "danger",
  ],
};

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
      <label className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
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

/**
 * Amie (Shots 1317709420) + Joi (Shots 1191553532) inspired collapsible section block:
 * renders concise summary headers when Overview shows all sections, and springs open
 * cleanly in-place with reduced-motion fallback.
 */
function AccordionCardSection({
  icon: Icon,
  title,
  summary,
  badge,
  open,
  onToggle,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  summary: string;
  badge?: string | null;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <section className={cn("space-y-3", className)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-1 py-1 text-left transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-[var(--primary)]">
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              {badge ? (
                <span className="rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-muted">
                  {badge}
                </span>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted">{summary}</p>
          </div>
        </div>

        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: prefersReduced ? 0 : 0.18 }}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-1">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

export default function SettingsPage() {
  const prefersReduced = useReducedMotion();
  const { user, setUser, refreshUser, requestLogout } = useAuth();
  const { theme: themeMode, setTheme } = useTheme();
  const { todayKey, goalMinutes, goalCompletedToday, openStreakPreview } =
    useStudyTime();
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [activeSection, setActiveSection] = useState<SettingsSection>("profile");
  const [searchQuery, setSearchQuery] = useState("");
  const [openPanels, setOpenPanels] = useState<{
    personal: boolean;
    password: boolean;
  }>({
    personal: true,
    password: false,
  });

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
  const [savedMobileNavRoutes, setSavedMobileNavRoutes] = useState<string[]>([
    ...DEFAULT_MOBILE_NAV_ROUTES,
  ]);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [pushAction, setPushAction] = useState<
    "enable" | "disable" | "test" | null
  >(null);

  const [streakProgress, setStreakProgress] = useState<ProgressPayload | null>(
    null
  );
  const [streakTodayTasks, setStreakTodayTasks] = useState<PlannerTaskRecord[]>(
    []
  );
  const [streakWeekTasks, setStreakWeekTasks] = useState<PlannerTaskRecord[]>(
    []
  );
  const [streakLoading, setStreakLoading] = useState(true);
  const [streakError, setStreakError] = useState(false);
  const [streakNow, setStreakNow] = useState<Date | null>(null);

  const isGoogle = authProvider === "google";
  const isDemoUser = isDemoEmail(user?.email);

  useEffect(() => {
    setStreakNow(new Date());
  }, []);

  // Honor deep links (e.g. /settings#daily-study-goal or /settings#plan-usage)
  useEffect(() => {
    const syncHash = () => {
      if (typeof window === "undefined") return;
      if (window.location.hash === "#daily-study-goal") {
        setActiveSection("goals");
        window.setTimeout(() => {
          document
            .getElementById("daily-study-goal")
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
      } else if (window.location.hash === "#plan-usage") {
        setActiveSection("plan");
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  // Press `/` outside inputs to focus quick Settings search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
    const onStreakUpdated = () => {
      void loadStreakData();
    };
    window.addEventListener(STUDYWEB_STREAK_EXTENDED_EVENT, onStreakUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(
        STUDYWEB_STREAK_EXTENDED_EVENT,
        onStreakUpdated
      );
    };
  }, [user?.id]);

  const rawStudyTimeByDate = user?.preferences?.studyTimeByDate;
  const completedStudyDatesKey = useMemo(() => {
    if (!rawStudyTimeByDate) return "";
    const goalSeconds = goalMinutes * 60;
    return Object.entries(rawStudyTimeByDate)
      .filter(([key, secs]) => key !== todayKey && Number(secs) >= goalSeconds)
      .map(([key]) => key)
      .sort()
      .join(",");
  }, [rawStudyTimeByDate, goalMinutes, todayKey]);

  const streakCompletedDatesKey = (
    user?.preferences?.streakCompletedDates ?? []
  ).join(",");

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
    const goalSeconds = goalMinutes * 60;
    const mergedStudyTimeByDate: Record<string, number> = {};
    if (completedStudyDatesKey) {
      for (const key of completedStudyDatesKey.split(",")) {
        if (key) mergedStudyTimeByDate[key] = goalSeconds;
      }
    }
    if (todayKey && goalCompletedToday) {
      mergedStudyTimeByDate[todayKey] = goalSeconds;
    }
    const activityMap = buildDayActivityMap({
      activities: streakProgress?.recentActivity,
      activityDates: streakProgress?.activityDates,
      tasks: streakWeekTasks.length > 0 ? streakWeekTasks : streakTodayTasks,
      studyTimeByDate: mergedStudyTimeByDate,
      streakCompletedDates: streakCompletedDatesKey
        ? streakCompletedDatesKey.split(",")
        : undefined,
      dailyGoalMinutes: goalMinutes,
      todayKey,
      strictDailyGoalForToday: true,
    });
    return computeStreakSummary(activityMap, streakNow);
  }, [
    streakProgress,
    streakWeekTasks,
    streakTodayTasks,
    streakNow,
    completedStudyDatesKey,
    streakCompletedDatesKey,
    goalMinutes,
    todayKey,
    goalCompletedToday,
  ]);

  const userMobileNavRoutesKey =
    user?.preferences?.mobileNavRoutes?.join("|") ?? "";
  const userNotifPrefsKey = user?.preferences?.notificationPrefs
    ? JSON.stringify(user.preferences.notificationPrefs)
    : "";

  useEffect(() => {
    let nextRoutes: string[] = [...DEFAULT_MOBILE_NAV_ROUTES];
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_NAV_STORAGE_KEY)
    );
    if (hasLocal) {
      const stored = readStoredMobileNavRoutes(ALLOWED_NAV_ROUTES);
      if (stored) {
        nextRoutes = stored;
      }
    } else if (userMobileNavRoutesKey) {
      nextRoutes = normalizeMobileNavRoutes(
        userMobileNavRoutesKey.split("|"),
        ALLOWED_NAV_ROUTES
      );
    }
    const nextKey = nextRoutes.join("|");
    setMobileNavRoutes((prev) =>
      prev.join("|") === nextKey ? prev : nextRoutes
    );
    setSavedMobileNavRoutes((prev) =>
      prev.join("|") === nextKey ? prev : nextRoutes
    );
  }, [userMobileNavRoutesKey]);

  useEffect(() => {
    let nextPrefs: NotificationPreferences | null = null;
    try {
      const raw = localStorage.getItem("studymind_notification_prefs");
      if (raw) {
        nextPrefs = normalizeNotificationPrefs(JSON.parse(raw));
      }
    } catch {
      /* ignore */
    }
    if (!nextPrefs && userNotifPrefsKey) {
      try {
        nextPrefs = normalizeNotificationPrefs(JSON.parse(userNotifPrefsKey));
      } catch {
        /* ignore */
      }
    }
    if (!nextPrefs) return;
    const resolved = nextPrefs;
    setNotifPrefs((prev) =>
      prev.studyReminders === resolved.studyReminders &&
      prev.quizResults === resolved.quizResults &&
      prev.groupMessages === resolved.groupMessages &&
      prev.weeklyReport === resolved.weeklyReport &&
      prev.browserPushEnabled === resolved.browserPushEnabled
        ? prev
        : resolved
    );
  }, [userNotifPrefsKey]);

  const previewTabs = useMemo(
    () => getCustomizableMobileNavItems(mainNav, mobileNavRoutes),
    [mobileNavRoutes]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  function sectionVisible(sec: Exclude<SettingsSection, "all">): boolean {
    if (normalizedQuery) {
      return SECTION_KEYWORDS[sec].some((kw) => kw.includes(normalizedQuery)) ||
        normalizedQuery
          .split(/\s+/)
          .some((tok) =>
            SECTION_KEYWORDS[sec].some((kw) => kw.includes(tok))
          );
    }
    return activeSection === "all" || activeSection === sec;
  }

  const anySectionMatched =
    sectionVisible("profile") ||
    sectionVisible("goals") ||
    sectionVisible("appearance") ||
    sectionVisible("navigation") ||
    sectionVisible("notifications") ||
    sectionVisible("plan") ||
    sectionVisible("security");

  const isAccountDirty =
    name.trim() !== (user?.name || "").trim() ||
    bio !== (user?.bio || "") ||
    Boolean(password || newPassword);

  const isNavDirty =
    mobileNavRoutes.join("|") !== savedMobileNavRoutes.join("|");

  function handleSelectSection(next: SettingsSection) {
    setSearchQuery("");
    setActiveSection(next);
    setError("");
    setMessage("");
    if (next === "profile") {
      setOpenPanels((prev) => ({ ...prev, personal: true }));
    } else if (next === "security") {
      setOpenPanels((prev) => ({ ...prev, password: true }));
    }
  }

  function handleDiscardAccountDraft() {
    setName(user?.name || "");
    setBio(user?.bio || "");
    setPassword("");
    setNewPassword("");
    setError("");
    setMessage("");
  }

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
    setSavedMobileNavRoutes(normalized);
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

  function handleReorderRoutes(nextRoutes: string[]) {
    setMobileNavRoutes(nextRoutes);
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

  const toggleNotif = useCallback(
    (key: Exclude<keyof NotificationPreferences, "browserPushEnabled">) => {
      setNotifPrefs((prev) => {
        const next = { ...prev, [key]: !prev[key] };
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
    },
    []
  );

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
      setMessage(
        "Background browser push notifications turned off for this device."
      );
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

  const isProPreview =
    user?.preferences?.demoTestTier === "pro" ||
    (user?.preferences?.demoTestTier !== "free" &&
      user?.preferences?.plan === "pro");

  const navItems: {
    id: SettingsSection;
    label: string;
    icon: LucideIcon;
    badge?: string;
    dot?: boolean;
  }[] = [
    { id: "profile", label: "Profile & Study Bio", icon: UserRound },
    {
      id: "plan",
      label: "Plan & Usage",
      icon: Sparkles,
      badge: isProPreview ? "Pro" : "Free",
    },
    {
      id: "goals",
      label: "Streak & Daily Goal",
      icon: Flame,
      badge: `${goalMinutes}m`,
    },
    {
      id: "appearance",
      label: "Appearance",
      icon: Palette,
      badge: themeMode === "light" ? "Light" : "Dark",
    },
    {
      id: "navigation",
      label: "Bottom Bar",
      icon: Smartphone,
      badge: "5",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: BellRing,
      dot: pushSubscribed && permissionStatus === "granted",
    },
    { id: "security", label: "Security & Data", icon: ShieldCheck },
    { id: "all", label: "View All", icon: SlidersHorizontal },
  ];

  const showProfile = sectionVisible("profile");
  const showPlan = sectionVisible("plan");
  const showGoals = sectionVisible("goals");
  const showAppearance = sectionVisible("appearance");
  const showNavigation = sectionVisible("navigation");
  const showNotifications = sectionVisible("notifications");
  const showSecurity = sectionVisible("security");
  const bentoAll = activeSection === "all" && !normalizedQuery;
  const activeAlertsCount = [
    notifPrefs.studyReminders,
    notifPrefs.quizResults,
    notifPrefs.groupMessages,
    notifPrefs.weeklyReport,
  ].filter(Boolean).length;
  const pushActive = pushSubscribed && permissionStatus === "granted";

  const profileIdentityHeaderNode = (
    <div className="flex flex-wrap items-center gap-4 border-b border-[var(--panel-divider)] pb-5">
      <div className="relative">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--primary)] text-xl font-semibold text-[var(--primary-fg)] shadow-sm">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={80}
              height={80}
              unoptimized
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
          <button
            type="button"
            data-testid="profile-streak-badge"
            onClick={() =>
              openStreakPreview({
                currentStreak: streakSummary.currentStreak,
                activeToday: streakSummary.activeToday,
                weekDays: streakSummary.weekDays,
              })
            }
            title="Preview Duolingo streak celebration"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-orange-500/25 bg-orange-500/12 px-2.5 py-0.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-500/20 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300"
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            {streakLoading
              ? "Loading streak…"
              : `${streakSummary.currentStreak} ${
                  streakSummary.currentStreak === 1 ? "day" : "days"
                } streak`}
          </button>
        </div>
        <p className="truncate text-sm text-muted">{user?.email}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {!isGoogle ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-9 sm:h-8"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="h-3.5 w-3.5" />
              {uploading
                ? "Uploading…"
                : avatarUrl
                  ? "Change photo"
                  : "Add photo"}
            </Button>
          ) : (
            <span className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1 text-xs font-medium text-muted">
              Google account
            </span>
          )}
          <button
            type="button"
            onClick={() => handleSelectSection("goals")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-[var(--primary)]" />
            Daily goal: {goalMinutes}m
          </button>
        </div>
      </div>
    </div>
  );

  const personalDetailsNode = (
    <AccordionCardSection
      icon={UserRound}
      title="Personal details"
      summary={
        name ? `${name}${bio ? ` · ${bio}` : ""}` : "Name, email, and personal study bio"
      }
      badge={isAccountDirty ? "Edited" : null}
      open={openPanels.personal}
      onToggle={() =>
        setOpenPanels((prev) => ({
          ...prev,
          personal: !prev.personal,
        }))
      }
    >
      <div className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 p-4">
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
            <Input
              value={user?.email || ""}
              disabled
              className="text-base sm:text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Bio
            </label>
            <Input
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short note about your study goals"
              className="text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {isAccountDirty ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDiscardAccountDraft}
              disabled={saving}
            >
              Discard
            </Button>
          ) : null}
          <Button
            size="sm"
            onClick={() => void saveAccount()}
            disabled={saving || !name.trim()}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </AccordionCardSection>
  );

  const studyProfileBoundaryNode = (
    <FeatureErrorBoundary
      title="Study profile section unavailable"
      description="Your other account settings remain accessible."
      resetLabel="Reload study profile"
    >
      <StudyProfileSection />
    </FeatureErrorBoundary>
  );

  const streakOverviewNode = (
    <section
      data-testid="profile-streak-card"
      className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              openStreakPreview({
                currentStreak: streakSummary.currentStreak,
                activeToday: streakSummary.activeToday,
                weekDays: streakSummary.weekDays,
              })
            }
            aria-label="Preview Duolingo streak celebration"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-orange-500/25 bg-orange-500/12 text-orange-600 transition hover:scale-105 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300"
          >
            <Flame className="h-5 w-5" />
          </button>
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openStreakPreview({
                currentStreak: streakSummary.currentStreak,
                activeToday: streakSummary.activeToday,
                weekDays: streakSummary.weekDays,
              })
            }
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/20 sm:min-h-0 dark:text-amber-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Preview flame
          </button>
          <Link
            href="/progress"
            prefetch={false}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-0"
          >
            Progress
            <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
          </Link>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-muted">
        {streakError
          ? "Streak data is temporarily unavailable. Your profile settings remain fully editable."
          : streakLoading
            ? "Checking your study activity…"
            : streakSummary.activeToday
              ? "Daily study goal completed today — your study streak is secured (+1)."
              : streakSummary.currentStreak > 0
                ? `Spend ${goalMinutes} min studying in StudyWeb today to extend your streak (+1).`
                : `Spend ${goalMinutes} min studying in StudyWeb today to start your Day 1 streak.`}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2">
        <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 py-2">
          <div className="flex items-center gap-1 text-[10.5px] font-medium leading-tight text-muted">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>Best streak</span>
          </div>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
            {streakLoading
              ? "—"
              : `${streakSummary.longestStreak} ${
                  streakSummary.longestStreak === 1 ? "day" : "days"
                }`}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 py-2">
          <div className="flex items-center gap-1 text-[10.5px] font-medium leading-tight text-muted">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>This month</span>
          </div>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
            {streakLoading
              ? "—"
              : `${streakSummary.activeDaysThisMonth} ${
                  streakSummary.activeDaysThisMonth === 1 ? "day" : "days"
                }`}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 py-2 sm:col-span-1">
          <div className="flex items-center gap-1 text-[10.5px] font-medium leading-tight text-muted">
            <Flame className="h-3.5 w-3.5 shrink-0 text-orange-500" />
            <span>Total active</span>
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

      {/* Mon-Sun weekly activity strip */}
      <div className="mt-3.5 grid grid-cols-7 gap-1 sm:gap-1.5">
        {streakSummary.weekDays.map((day) => (
          <div
            key={day.dateKey}
            title={`${day.shortLabel} ${day.dayNumber}: ${
              day.active
                ? `${day.count} study action${day.count === 1 ? "" : "s"}`
                : "No activity"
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
  );

  const appearanceHeaderNode = (
    <div className="mb-4 flex items-start gap-2.5 border-b border-[var(--panel-divider)] pb-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--section-border)] bg-[var(--section-tint)] text-[var(--primary)]">
        <Palette className="h-4.5 w-4.5" />
      </span>
      <div>
        <h2 className="text-base font-semibold text-foreground">Appearance</h2>
        <p className="mt-0.5 text-xs text-muted">
          Preview and switch StudyWeb between warm Daylight Paper and focused Midnight Studio.
        </p>
      </div>
    </div>
  );

  const themeSurfaceSummaryNode = (
    <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Active surface profile
        </span>
        <span className="rounded-md border border-[var(--section-border)] bg-[var(--section-tint)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--primary)]">
          {themeMode === "light" ? "Daylight Paper" : "Midnight Studio"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[
          { label: "Canvas", swatch: "bg-[var(--background)]" },
          { label: "Surface", swatch: "bg-[var(--surface-solid)]" },
          { label: "Primary", swatch: "bg-[var(--primary)]" },
          { label: "Text", swatch: "bg-[var(--foreground)]" },
        ].map((token) => (
          <div key={token.label} className="space-y-1 text-center">
            <span
              aria-hidden="true"
              className={cn(
                "block h-7 w-full rounded-lg border border-[var(--panel-border)] shadow-2xs",
                token.swatch
              )}
            />
            <span className="block text-[10px] font-medium text-muted">
              {token.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Calibrated contrast ratios keep lecture notes, quizzes, and planner views comfortable across daytime and late-night sessions.
      </p>
    </div>
  );

  const securityCredentialsCardNode = (
    <GlassCard className="p-5 sm:p-6">
      {isGoogle ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted" />
            <h3 className="text-sm font-semibold text-foreground">Password</h3>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Password management is handled securely through your Google account.
          </p>
        </div>
      ) : isDemoUser ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted" />
            <h3 className="text-sm font-semibold text-foreground">Demo profile</h3>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            You are signed in with the demo workspace. Profile details, photo, theme, bottom navigation, and notification preferences can be edited freely.
          </p>
        </div>
      ) : (
        <AccordionCardSection
          icon={Lock}
          title="Password & Credentials"
          summary="Update your StudyWeb sign-in password"
          badge={password || newPassword ? "Pending update" : null}
          open={openPanels.password || activeSection === "security"}
          onToggle={() =>
            setOpenPanels((prev) => ({
              ...prev,
              password: !prev.password,
            }))
          }
        >
          <div className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 p-4">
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
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={() => void saveAccount()}
                disabled={saving || !name.trim()}
              >
                {saving ? "Saving…" : "Update password"}
              </Button>
            </div>
          </div>
        </AccordionCardSection>
      )}
    </GlassCard>
  );

  const securitySessionCardNode = (
    <GlassCard className="p-5 sm:p-6">
      <div className="flex flex-col flex-wrap gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground">Account session</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Signed in as{" "}
            <span className="break-all font-medium text-foreground">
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
  );

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Settings"
          subtitle="Manage your profile, study goals, appearance, navigation, and alerts"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] pb-2">
        {/* Status Toast Banners */}
        <AnimatePresence>
          {error ? (
            <motion.div
              key="settings-error-toast"
              role="alert"
              initial={prefersReduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
              className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400"
            >
              <span>{error}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setError("")}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-red-500/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ) : null}

          {message ? (
            <motion.div
              key="settings-success-toast"
              role="status"
              initial={prefersReduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
              className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
            >
              <span className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" />
                {message}
              </span>
              <button
                type="button"
                aria-label="Dismiss status message"
                onClick={() => setMessage("")}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-emerald-500/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Master-Detail Setting Room Grid (Left Category Rail + Main Bento Studio Column) */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]">
          {/* Left Sticky Navigation Rail (Desktop) & Wrapped Mobile Category Grid */}
          <aside className="min-w-0 max-w-full space-y-3 lg:sticky lg:top-6">
            {/* Search input for instant setting discovery */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                data-testid="settings-search-input"
                aria-label="Search settings"
                placeholder="Search settings…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchQuery("");
                }}
                className="flex h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-12 text-sm text-foreground backdrop-blur-md transition placeholder:text-muted focus-visible:border-[var(--primary)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/20"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Clear settings search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted lg:inline-block"
                >
                  /
                </kbd>
              )}
            </div>

            {/* Category Pill Navigation (Vertical Rail on lg+, Wrapped Pills on <lg so nothing clips) */}
            <nav
              aria-label="Settings categories"
              className="flex w-full min-w-0 max-w-full flex-wrap gap-1.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/75 p-1.5 lg:flex-col lg:flex-nowrap lg:gap-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = !normalizedQuery && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`settings-nav-${item.id}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleSelectSection(item.id)}
                    className={cn(
                      "relative flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:px-3 sm:py-2 sm:text-xs lg:w-full lg:text-[13px]",
                      active
                        ? "text-[var(--primary-fg)]"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="settings-sidebar-indicator"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 460, damping: 34 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-xs"
                      />
                    ) : null}

                    <span className="relative z-10 flex min-w-0 items-center gap-1.5 lg:gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="whitespace-nowrap lg:truncate">
                        {item.label}
                      </span>
                    </span>

                    {item.badge ? (
                      <span
                        className={cn(
                          "relative z-10 hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold lg:inline-block",
                          active
                            ? "bg-white/20 text-[var(--primary-fg)]"
                            : "bg-[var(--surface-solid)] text-muted"
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : item.dot ? (
                      <span
                        className={cn(
                          "relative z-10 h-2 w-2 shrink-0 rounded-full",
                          active ? "bg-emerald-300" : "bg-emerald-500"
                        )}
                      />
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {/* Quick Workspace Snapshot Card (Desktop Rail Grounding) */}
            <div className="hidden space-y-2 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5 lg:block">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Workspace snapshot
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </div>
              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted">Theme</dt>
                  <dd className="font-medium text-foreground">
                    {themeMode === "light" ? "Daylight" : "Midnight"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted">Daily target</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {goalMinutes} min
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted">Streak</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {streakLoading ? "—" : `${streakSummary.currentStreak}d`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted">Alerts</dt>
                  <dd className="font-medium text-foreground">
                    {activeAlertsCount}/4 active
                    {pushActive ? " · Push" : ""}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Quick Sidebar Logout Card (Desktop) */}
            <div className="hidden lg:block">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="settings-header-logout-button"
                onClick={handleLogout}
                className="h-9 w-full justify-start border-red-500/30 text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out of StudyWeb
              </Button>
            </div>
          </aside>

          {/* Main Settings Studio Detail Column */}
          <div className="min-w-0 space-y-5">
            {/* Mobile Logout Shortcut + Active Filter Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
              {activeSection !== "all" && !normalizedQuery ? (
                <button
                  type="button"
                  onClick={() => handleSelectSection("all")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Settings
                </button>
              ) : (
                <span className="text-xs font-medium text-muted">
                  All settings organized below
                </span>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="h-9 border-red-500/30 text-red-600 hover:bg-red-500/10 dark:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </Button>
            </div>

            {activeSection !== "all" && !normalizedQuery ? (
              <div className="hidden items-center justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/60 px-4 py-2.5 lg:flex">
                <span className="text-xs font-medium text-muted">
                  Viewing{" "}
                  <span className="font-semibold text-foreground">
                    {navItems.find((n) => n.id === activeSection)?.label}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectSection("all")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Show all settings
                </button>
              </div>
            ) : null}

            {/* Empty Search Result State */}
            {normalizedQuery && !anySectionMatched ? (
              <GlassCard className="p-8 text-center">
                <p className="text-sm font-semibold text-foreground">
                  No matching settings for &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="mt-1 text-xs text-muted">
                  Try searching for theme, goal, streak, bottom bar, push, password, or delete.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                  className="mt-4"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset search
                </Button>
              </GlassCard>
            ) : null}

            {/* 1 & 2. PROFILE + STREAK & DAILY GOALS BENTO BAND */}
            {showProfile || showGoals ? (
              <div
                className={cn(
                  "grid grid-cols-1 gap-5",
                  bentoAll && "xl:grid-cols-12 xl:items-stretch"
                )}
              >
                {showProfile ? (
                  bentoAll ? (
                    <div className="xl:col-span-7">
                      <GlassCard className="xl:h-full p-4 sm:p-6">
                        <div className="space-y-6">
                          {profileIdentityHeaderNode}
                          {personalDetailsNode}
                          {studyProfileBoundaryNode}
                        </div>
                      </GlassCard>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
                      <GlassCard className="p-5 sm:p-6 xl:sticky xl:top-6 xl:col-span-5">
                        {profileIdentityHeaderNode}
                        <p className="mt-4 text-xs leading-relaxed text-muted">
                          Keep your name, bio, and study background accurate so StudyWeb tailors daily study blocks, AI explanations, and quiz pacing to you.
                        </p>
                      </GlassCard>
                      <GlassCard className="p-5 sm:p-6 xl:col-span-7">
                        <div className="space-y-6">
                          {personalDetailsNode}
                          {studyProfileBoundaryNode}
                        </div>
                      </GlassCard>
                    </div>
                  )
                ) : null}

                {showGoals ? (
                  bentoAll ? (
                    <div className="xl:col-span-5">
                      <GlassCard className="xl:h-full p-4 sm:p-6">
                        <div className="flex h-full flex-col justify-between gap-5">
                          {streakOverviewNode}
                          <DailyStudyGoalSection />
                        </div>
                      </GlassCard>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
                      <GlassCard className="flex xl:h-full flex-col justify-between p-5 sm:p-6 xl:col-span-5">
                        {streakOverviewNode}
                      </GlassCard>
                      <GlassCard className="xl:h-full p-4 sm:p-6 xl:col-span-7">
                        <DailyStudyGoalSection />
                      </GlassCard>
                    </div>
                  )
                ) : null}
              </div>
            ) : null}

            {/* 3 & 6. APPEARANCE + SECURITY BENTO BAND (Paired cleanly on All Settings; Full split when focused) */}
            {bentoAll ? (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
                {showAppearance ? (
                  <GlassCard className="space-y-5 p-5 sm:p-6 xl:col-span-6">
                    <div>
                      {appearanceHeaderNode}
                      <AppearanceStudioCard value={themeMode} onChange={setTheme} />
                    </div>
                    {themeSurfaceSummaryNode}
                  </GlassCard>
                ) : null}

                {showSecurity ? (
                  <div className="flex flex-col gap-5 xl:col-span-6">
                    {securityCredentialsCardNode}
                    {securitySessionCardNode}
                    <FeatureErrorBoundary
                      title="Account deletion section unavailable"
                      description="Your profile and other account settings remain accessible."
                      resetLabel="Reload"
                    >
                      <DeleteAccountSection />
                    </FeatureErrorBoundary>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                {showAppearance ? (
                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
                    <GlassCard className="xl:h-full p-4 sm:p-6 xl:col-span-8">
                      {appearanceHeaderNode}
                      <AppearanceStudioCard value={themeMode} onChange={setTheme} />
                    </GlassCard>
                    <GlassCard className="flex xl:h-full flex-col justify-between gap-4 p-5 sm:p-6 xl:col-span-4">
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold text-foreground">
                          Surface &amp; Readability
                        </h3>
                        <p className="text-xs leading-relaxed text-muted">
                          Instant live synchronization across cards, study notes, AI chat, and flashcards.
                        </p>
                      </div>
                      {themeSurfaceSummaryNode}
                    </GlassCard>
                  </div>
                ) : null}

                {showSecurity ? (
                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
                    <div className="flex flex-col gap-5 xl:col-span-6">
                      {securityCredentialsCardNode}
                      {securitySessionCardNode}
                    </div>
                    <div className="xl:col-span-6">
                      <FeatureErrorBoundary
                        title="Account deletion section unavailable"
                        description="Your profile and other account settings remain accessible."
                        resetLabel="Reload"
                      >
                        <DeleteAccountSection />
                      </FeatureErrorBoundary>
                    </div>
                  </div>
                ) : null}
              </>
            )}

            {/* 5. NOTIFICATIONS STUDIO SECTION (Full 5/7 Split on Desktop) */}
            {showNotifications ? (
              <NotificationsStudio
                notifPrefs={notifPrefs}
                pushSupported={pushSupported}
                permissionStatus={permissionStatus}
                pushSubscribed={pushSubscribed}
                pushBusy={pushBusy}
                pushAction={pushAction}
                layout="split"
                onEnablePush={() => void handleEnablePush()}
                onDisablePush={() => void handleDisablePush()}
                onTestPush={() => void handleTestPush()}
                onToggleNotif={toggleNotif}
              />
            ) : null}

            {/* 4. MOBILE BOTTOM BAR STUDIO SECTION (Full 5/7 Split on Desktop) */}
            {showNavigation ? (
              <MobileNavStudio
                routes={mobileNavRoutes}
                previewTabs={previewTabs}
                selectedSlot={selectedSlot}
                savingNav={savingNav}
                isDirty={isNavDirty}
                mainNav={mainNav}
                navIconMap={NAV_ICON_MAP}
                onSelectSlot={setSelectedSlot}
                onReorderRoutes={handleReorderRoutes}
                onSlotChange={handleSlotChange}
                onMoveSlot={handleMoveSlot}
                onResetDefault={() => void handleResetMobileNav()}
                onSaveBottomNav={() => void saveMobileBottomNav()}
              />
            ) : null}

            {/* 7. PLAN & DAILY QUOTA USAGE SECTION */}
            {showPlan ? (
              <FeatureErrorBoundary
                title="Plan & Usage section unavailable"
                description="Your remaining settings remain accessible."
                resetLabel="Reload"
              >
                <PlanUsageSection />
              </FeatureErrorBoundary>
            ) : null}
          </div>
        </div>
      </div>

      {/* Cobot / Edits inspired Floating Unsaved Changes Action Pill */}
      <AnimatePresence>
        {(isAccountDirty || isNavDirty) && (
          <motion.div
            key="settings-floating-save-bar"
            data-testid="settings-floating-save"
            initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 18, scale: 0.96 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 380, damping: 28 }
            }
            className="fixed bottom-20 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[var(--section-border)] bg-[var(--surface-elevated)] px-4 py-2.5 shadow-xl backdrop-blur-xl lg:bottom-6"
          >
            <span className="truncate text-xs font-semibold text-foreground">
              {isAccountDirty && isNavDirty
                ? "Unsaved profile & dock changes"
                : isAccountDirty
                  ? "Unsaved profile changes"
                  : "Unsaved bottom bar layout"}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isAccountDirty) handleDiscardAccountDraft();
                  if (isNavDirty) setMobileNavRoutes([...savedMobileNavRoutes]);
                }}
                disabled={saving || savingNav}
                className="h-8 px-2.5 text-xs"
              >
                Discard
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saving || savingNav || (isAccountDirty && !name.trim())}
                onClick={() => {
                  if (isAccountDirty) void saveAccount();
                  if (isNavDirty) void saveMobileBottomNav();
                }}
                className="h-8 px-3 text-xs"
              >
                {saving || savingNav ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageShell>
  );
}
