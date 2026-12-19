"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bot,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Eye,
  EyeOff,
  FilePlus2,
  Flame,
  FolderKanban,
  GitBranch,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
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
  ALL_FLOATING_CREATE_ACTIONS,
  DEFAULT_MOBILE_CUSTOMIZATION,
  getTabAnimationDuration,
  MOBILE_CUSTOMIZATION_STORAGE_KEY,
  MOBILE_PRIMARY_LABELS,
  moveMobileNavSlot,
  normalizeMobileCustomization,
  readStoredMobileCustomization,
  resolveMobileCreateActions,
  resolveMobileDockTabBlueTones,
  resolveMobileDockTabs,
  saveStoredMobileCustomization,
  saveStoredMobileNavRoutes,
  swapOrSetMobileNavSlot,
  type FloatingCreateActionId,
  type MobileDockSurfaceStyle,
  type MobileNavCustomization,
  type MobileTabAnimationSpeed,
  type MobileTabAnimationStyle,
} from "@/lib/mobile-nav";
import { getSectionTheme } from "@/lib/section-themes";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme, type ThemeMode } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

type SettingsTab = "account" | "customization" | "notifications";

const ALLOWED_NAV_ROUTES = mainNav.map((item) => item.href);

const DOCK_ICON_MAP = new Map<string, LucideIcon>(
  mainNav.map((item) => [item.href, item.icon])
);

const CREATE_ACTION_ICONS: Record<FloatingCreateActionId, LucideIcon> = {
  notes: FilePlus2,
  quiz: ClipboardList,
  flashcards: Layers,
  "ai-tutor": Bot,
  workspace: FolderKanban,
  planner: CalendarDays,
  "mind-maps": GitBranch,
};

function CustomizationToggleRow({
  title,
  description,
  checked,
  onToggle,
  testId,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  testId: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        data-testid={testId}
        aria-checked={checked}
        aria-label={`${title}: ${checked ? "On" : "Off"}`}
        onClick={onToggle}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
          checked
            ? "border-[var(--primary)] bg-[var(--primary)]"
            : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150",
            checked
              ? "translate-x-5 bg-[var(--primary-fg)]"
              : "translate-x-0 bg-foreground/45"
          )}
        />
      </button>
    </div>
  );
}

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
          className="pr-10"
          autoComplete="new-password"
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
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

  const [mobilePrefs, setMobilePrefs] = useState<MobileNavCustomization>(
    DEFAULT_MOBILE_CUSTOMIZATION
  );
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [previewDirection, setPreviewDirection] = useState<1 | -1>(1);
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState({
    studyReminders: true,
    quizResults: true,
    groupMessages: true,
    weeklyReport: true,
  });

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

  const userMobileCustomization = user?.preferences?.mobileCustomization;
  const userLegacyMobileNavRoutes = user?.preferences?.mobileNavRoutes;

  useEffect(() => {
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_CUSTOMIZATION_STORAGE_KEY)
    );
    if (hasLocal) {
      setMobilePrefs(readStoredMobileCustomization(ALLOWED_NAV_ROUTES));
      return;
    }
    if (userMobileCustomization) {
      setMobilePrefs(
        normalizeMobileCustomization(
          userMobileCustomization,
          ALLOWED_NAV_ROUTES
        )
      );
      return;
    }
    if (userLegacyMobileNavRoutes?.length) {
      setMobilePrefs(
        normalizeMobileCustomization(
          { dockRoutes: userLegacyMobileNavRoutes.slice(0, 4) },
          ALLOWED_NAV_ROUTES
        )
      );
      return;
    }
    setMobilePrefs(readStoredMobileCustomization(ALLOWED_NAV_ROUTES));
  }, [userMobileCustomization, userLegacyMobileNavRoutes]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("studymind_notification_prefs");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof notifPrefs>;
        setNotifPrefs((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const previewTabs = useMemo(
    () => resolveMobileDockTabs(mainNav, mobilePrefs.dockRoutes),
    [mobilePrefs.dockRoutes]
  );

  const previewTabBlueTones = useMemo(
    () => resolveMobileDockTabBlueTones(previewTabs),
    [previewTabs]
  );

  const previewCreateActions = useMemo(
    () => resolveMobileCreateActions(mobilePrefs.createActionIds),
    [mobilePrefs.createActionIds]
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

  async function saveMobileCustomization(
    nextPrefs: MobileNavCustomization = mobilePrefs
  ) {
    setError("");
    setMessage("");
    setSavingNav(true);
    const normalized = normalizeMobileCustomization(
      nextPrefs,
      ALLOWED_NAV_ROUTES
    );
    setMobilePrefs(normalized);
    saveStoredMobileCustomization(normalized);
    saveStoredMobileNavRoutes(normalized.dockRoutes);

    try {
      const { user: updated } = await authApi.updateProfile({
        preferences: {
          mobileCustomization: normalized,
          mobileNavRoutes: normalized.dockRoutes,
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
      setMessage("Mobile navigation and animations saved.");
    } catch {
      // Local storage is already saved and live-applied even if network sync is offline
      setMessage("Mobile navigation and animations saved on this device.");
    } finally {
      setSavingNav(false);
    }
  }

  function updateMobilePref<K extends keyof MobileNavCustomization>(
    key: K,
    value: MobileNavCustomization[K]
  ) {
    setMobilePrefs((prev) => ({ ...prev, [key]: value }));
    setMessage("");
  }

  function handleSlotChange(slotIndex: number, nextHref: string) {
    setMobilePrefs((prev) => ({
      ...prev,
      dockRoutes: swapOrSetMobileNavSlot(prev.dockRoutes, slotIndex, nextHref),
    }));
    setSelectedSlot(slotIndex);
    setMessage("");
  }

  function handleMoveSlot(fromIndex: number, delta: -1 | 1) {
    const toIndex = fromIndex + delta;
    if (toIndex < 0 || toIndex >= mobilePrefs.dockRoutes.length) return;
    setMobilePrefs((prev) => ({
      ...prev,
      dockRoutes: moveMobileNavSlot(prev.dockRoutes, fromIndex, toIndex),
    }));
    setPreviewDirection(delta > 0 ? 1 : -1);
    setSelectedSlot(toIndex);
    setMessage("");
  }

  function handleToggleCreateAction(actionId: FloatingCreateActionId) {
    setMobilePrefs((prev) => {
      const exists = prev.createActionIds.includes(actionId);
      if (exists && prev.createActionIds.length <= 1) {
        return prev;
      }
      const nextIds = exists
        ? prev.createActionIds.filter((id) => id !== actionId)
        : [...prev.createActionIds, actionId];
      return {
        ...prev,
        createActionIds: nextIds,
      };
    });
    setMessage("");
  }

  function handleMoveCreateAction(
    actionId: FloatingCreateActionId,
    delta: -1 | 1
  ) {
    setMobilePrefs((prev) => {
      const idx = prev.createActionIds.indexOf(actionId);
      const nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= prev.createActionIds.length) {
        return prev;
      }
      const next = [...prev.createActionIds];
      const [moved] = next.splice(idx, 1);
      next.splice(nextIdx, 0, moved);
      return { ...prev, createActionIds: next };
    });
    setMessage("");
  }

  function handleSelectPreviewTab(idx: number) {
    if (idx !== selectedSlot) {
      setPreviewDirection(idx > selectedSlot ? 1 : -1);
      setSelectedSlot(idx);
    }
    setPreviewMenuOpen(false);
  }

  async function handleResetMobileNav() {
    const defaults: MobileNavCustomization = {
      ...DEFAULT_MOBILE_CUSTOMIZATION,
      dockRoutes: [...DEFAULT_MOBILE_CUSTOMIZATION.dockRoutes],
      createActionIds: [...DEFAULT_MOBILE_CUSTOMIZATION.createActionIds],
    };
    setMobilePrefs(defaults);
    setSelectedSlot(0);
    setPreviewMenuOpen(false);
    await saveMobileCustomization(defaults);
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

  function toggleNotif(key: keyof typeof notifPrefs) {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("studymind_notification_prefs", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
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
            className="border-red-500/30 text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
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
                        className="absolute -bottom-1 -right-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-sm transition hover:bg-[var(--panel-hover)] disabled:opacity-60"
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
                        className="mt-2.5"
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
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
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

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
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

                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <CalendarDays className="h-3.5 w-3.5 text-emerald-500" />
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

                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                        <Flame className="h-3.5 w-3.5 text-orange-500" />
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

                  {/* Compact Mon-Sun weekly activity strip */}
                  <div className="mt-3.5 grid grid-cols-7 gap-1.5">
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
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">
                        Email
                      </label>
                      <Input value={user?.email || ""} disabled />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-muted">Bio</label>
                      <Input
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="A short note about your study goals"
                      />
                    </div>
                  </div>
                </section>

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
            {/* 1. Interactive Live Mobile Dock & Slide Animation Preview */}
            <GlassCard className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      Mobile Dock &amp; Tab Transitions
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Customize your floating mobile navigation bar, tab sliding
                      animations, labels, and Quick Create (+) shortcuts.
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
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset default
                </Button>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted">
                    Interactive preview (tap tabs to test{" "}
                    {mobilePrefs.tabAnimationStyle} animation)
                  </p>
                  <span className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted">
                    {mobilePrefs.tabAnimationStyle} · {mobilePrefs.tabAnimationSpeed}
                  </span>
                </div>

                <div
                  data-testid="bottom-nav-preview"
                  className="relative mx-auto max-w-sm overflow-hidden rounded-[28px] border border-[var(--panel-border)] bg-gradient-to-b from-[var(--panel-subtle)] to-[var(--background)] p-4 pb-3 shadow-sm"
                >
                  {/* Simulated Mobile Page Viewport showing Tab Slide Animation */}
                  <div className="mb-4 min-h-[112px] overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 shadow-xs">
                    <AnimatePresence mode="wait" initial={false}>
                      {(() => {
                        const activePreview =
                          previewTabs[selectedSlot] ?? previewTabs[0];
                        const PreviewIcon =
                          DOCK_ICON_MAP.get(activePreview?.href || "") ??
                          LayoutDashboard;
                        const previewTone =
                          previewTabBlueTones[selectedSlot] ??
                          previewTabBlueTones[0];
                        const duration = getTabAnimationDuration(
                          mobilePrefs.tabAnimationSpeed
                        );
                        const animInitial =
                          mobilePrefs.tabAnimationStyle === "none"
                            ? false
                            : mobilePrefs.tabAnimationStyle === "fade"
                              ? { opacity: 0 }
                              : { opacity: 0.25, x: previewDirection * 40 };
                        const animExit =
                          mobilePrefs.tabAnimationStyle === "none"
                            ? undefined
                            : mobilePrefs.tabAnimationStyle === "fade"
                              ? { opacity: 0 }
                              : { opacity: 0.25, x: previewDirection * -36 };

                        return (
                          <motion.div
                            key={`${activePreview?.href}-${selectedSlot}-${mobilePrefs.tabAnimationStyle}`}
                            initial={animInitial}
                            animate={{ opacity: 1, x: 0 }}
                            exit={animExit}
                            transition={{
                              duration:
                                mobilePrefs.tabAnimationStyle === "none"
                                  ? 0
                                  : duration,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                                Tab {selectedSlot + 1} of {previewTabs.length}
                              </p>
                              <p className="mt-1 truncate text-base font-bold text-foreground">
                                {activePreview?.label}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-muted">
                                Route: {activePreview?.href}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                                previewTone?.pillClass ?? "bg-blue-600/12",
                                previewTone?.activeIconClass ?? "text-blue-600"
                              )}
                            >
                              <PreviewIcon className="h-5 w-5" />
                            </span>
                          </motion.div>
                        );
                      })()}
                    </AnimatePresence>

                    {previewMenuOpen && mobilePrefs.showCreateButton ? (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--panel-divider)] pt-2.5">
                        {previewCreateActions.map((act) => (
                          <span
                            key={act.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600/12 px-2 py-1 text-[10px] font-semibold text-blue-700 dark:bg-blue-400/16 dark:text-blue-300"
                          >
                            {act.label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {/* Live Floating Dock Mockup */}
                  <LayoutGroup id="settings-preview-dock">
                    <div
                      className={cn(
                        "mx-auto grid w-full items-center rounded-full px-1.5",
                        mobilePrefs.dockShowLabels ? "h-[60px]" : "h-[54px]",
                        mobilePrefs.showCreateButton
                          ? "grid-cols-5"
                          : "grid-cols-4",
                        mobilePrefs.dockSurfaceStyle === "solid"
                          ? "border border-blue-500/25 bg-blue-50/95 shadow-md dark:border-blue-400/25 dark:bg-[#0f1d38]"
                          : "glass-floating-dock"
                      )}
                    >
                      {(mobilePrefs.showCreateButton
                        ? previewTabs.slice(0, 2)
                        : previewTabs
                      ).map((tab, idx) => {
                        const Icon =
                          DOCK_ICON_MAP.get(tab.href) ?? LayoutDashboard;
                        const active = selectedSlot === idx;
                        const tone = previewTabBlueTones[idx];
                        return (
                          <button
                            key={`${tab.href}-${idx}`}
                            type="button"
                            onClick={() => handleSelectPreviewTab(idx)}
                            aria-pressed={active}
                            className={cn(
                              "relative mx-auto flex min-w-0 items-center justify-center rounded-full",
                              mobilePrefs.dockShowLabels
                                ? "h-[46px] w-full max-w-[64px] flex-col gap-0.5 px-1"
                                : "h-10 w-10"
                            )}
                          >
                            {active ? (
                              mobilePrefs.dockSlidingIndicator &&
                              mobilePrefs.tabAnimationStyle !== "none" ? (
                                <motion.span
                                  layoutId="settings-preview-dock-indicator"
                                  transition={{
                                    type: "spring",
                                    stiffness:
                                      mobilePrefs.tabAnimationSpeed === "fast"
                                        ? 600
                                        : mobilePrefs.tabAnimationSpeed ===
                                            "smooth"
                                          ? 340
                                          : 460,
                                    damping: 36,
                                  }}
                                  className={cn(
                                    "absolute inset-1 rounded-full",
                                    tone.pillClass
                                  )}
                                />
                              ) : (
                                <span
                                  className={cn(
                                    "absolute inset-1 rounded-full",
                                    tone.pillClass
                                  )}
                                />
                              )
                            ) : (
                              <span
                                className={cn(
                                  "absolute inset-1 rounded-full",
                                  tone.restPillClass
                                )}
                              />
                            )}
                            <Icon
                              className={cn(
                                "relative z-10 shrink-0",
                                mobilePrefs.dockShowLabels
                                  ? "h-[17px] w-[17px]"
                                  : "h-[19px] w-[19px]",
                                active
                                  ? tone.activeIconClass
                                  : tone.inactiveIconClass
                              )}
                            />
                            {mobilePrefs.dockShowLabels ? (
                              <span
                                className={cn(
                                  "relative z-10 max-w-full truncate text-[9px] font-semibold leading-none",
                                  active
                                    ? tone.labelActiveClass
                                    : tone.labelInactiveClass
                                )}
                              >
                                {tab.label}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}

                      {mobilePrefs.showCreateButton ? (
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setPreviewMenuOpen((o) => !o)}
                            aria-label="Preview quick create menu"
                            className="flex h-[38px] w-[38px] -translate-y-1 items-center justify-center rounded-full bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow-md shadow-blue-600/35"
                          >
                            <Plus
                              className={cn(
                                "h-4 w-4 transition-transform duration-150",
                                previewMenuOpen && "rotate-45"
                              )}
                            />
                          </button>
                        </div>
                      ) : null}

                      {(mobilePrefs.showCreateButton
                        ? previewTabs.slice(2, 4)
                        : []
                      ).map((tab, offsetIdx) => {
                        const idx = offsetIdx + 2;
                        const Icon =
                          DOCK_ICON_MAP.get(tab.href) ?? LayoutDashboard;
                        const active = selectedSlot === idx;
                        const tone = previewTabBlueTones[idx];
                        return (
                          <button
                            key={`${tab.href}-${idx}`}
                            type="button"
                            onClick={() => handleSelectPreviewTab(idx)}
                            aria-pressed={active}
                            className={cn(
                              "relative mx-auto flex min-w-0 items-center justify-center rounded-full",
                              mobilePrefs.dockShowLabels
                                ? "h-[46px] w-full max-w-[64px] flex-col gap-0.5 px-1"
                                : "h-10 w-10"
                            )}
                          >
                            {active ? (
                              mobilePrefs.dockSlidingIndicator &&
                              mobilePrefs.tabAnimationStyle !== "none" ? (
                                <motion.span
                                  layoutId="settings-preview-dock-indicator"
                                  transition={{
                                    type: "spring",
                                    stiffness:
                                      mobilePrefs.tabAnimationSpeed === "fast"
                                        ? 600
                                        : mobilePrefs.tabAnimationSpeed ===
                                            "smooth"
                                          ? 340
                                          : 460,
                                    damping: 36,
                                  }}
                                  className={cn(
                                    "absolute inset-1 rounded-full",
                                    tone.pillClass
                                  )}
                                />
                              ) : (
                                <span
                                  className={cn(
                                    "absolute inset-1 rounded-full",
                                    tone.pillClass
                                  )}
                                />
                              )
                            ) : (
                              <span
                                className={cn(
                                  "absolute inset-1 rounded-full",
                                  tone.restPillClass
                                )}
                              />
                            )}
                            <Icon
                              className={cn(
                                "relative z-10 shrink-0",
                                mobilePrefs.dockShowLabels
                                  ? "h-[17px] w-[17px]"
                                  : "h-[19px] w-[19px]",
                                active
                                  ? tone.activeIconClass
                                  : tone.inactiveIconClass
                              )}
                            />
                            {mobilePrefs.dockShowLabels ? (
                              <span
                                className={cn(
                                  "relative z-10 max-w-full truncate text-[9px] font-semibold leading-none",
                                  active
                                    ? tone.labelActiveClass
                                    : tone.labelInactiveClass
                                )}
                              >
                                {tab.label}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>
              </div>
            </GlassCard>

            {/* 2. Animation & Visual Style Controls */}
            <GlassCard className="p-5 sm:p-6">
              <div className="space-y-5">
                <div className="flex items-center gap-2 border-b border-[var(--panel-divider)] pb-3.5">
                  <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Tab Animation &amp; Dock Appearance
                    </h3>
                    <p className="text-xs text-muted">
                      Control how pages slide between mobile tabs and how the
                      dock looks.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted">
                      Tab transition effect
                    </p>
                    <SlidingTabs<MobileTabAnimationStyle>
                      layoutId="custom-anim-style"
                      size="sm"
                      ariaLabel="Tab transition effect"
                      value={mobilePrefs.tabAnimationStyle}
                      onChange={(v) => updateMobilePref("tabAnimationStyle", v)}
                      items={[
                        { value: "slide", label: "Slide" },
                        { value: "fade", label: "Fade" },
                        { value: "none", label: "Instant" },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted">
                      Animation speed
                    </p>
                    <SlidingTabs<MobileTabAnimationSpeed>
                      layoutId="custom-anim-speed"
                      size="sm"
                      ariaLabel="Animation speed"
                      value={mobilePrefs.tabAnimationSpeed}
                      onChange={(v) => updateMobilePref("tabAnimationSpeed", v)}
                      items={[
                        { value: "fast", label: "Fast" },
                        { value: "balanced", label: "Balanced" },
                        { value: "smooth", label: "Smooth" },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <p className="text-xs font-medium text-muted">
                      Dock bar surface
                    </p>
                    <SlidingTabs<MobileDockSurfaceStyle>
                      layoutId="custom-dock-surface"
                      size="sm"
                      ariaLabel="Dock bar surface"
                      value={mobilePrefs.dockSurfaceStyle}
                      onChange={(v) => updateMobilePref("dockSurfaceStyle", v)}
                      items={[
                        { value: "frosted", label: "Frosted Glass" },
                        { value: "solid", label: "Solid (Fastest)" },
                      ]}
                    />
                  </div>
                </div>

                <div className="divide-y divide-[var(--panel-divider)] border-t border-[var(--panel-divider)] pt-4">
                  <CustomizationToggleRow
                    testId="toggle-dock-sliding-indicator"
                    title="Sliding active highlight pill"
                    description="Glide the highlight pill smoothly from the previous tab to the next tab."
                    checked={mobilePrefs.dockSlidingIndicator}
                    onToggle={() =>
                      updateMobilePref(
                        "dockSlidingIndicator",
                        !mobilePrefs.dockSlidingIndicator
                      )
                    }
                  />
                  <CustomizationToggleRow
                    testId="toggle-dock-show-labels"
                    title="Show tab labels under icons"
                    description="Display concise text names beneath each icon in the floating dock."
                    checked={mobilePrefs.dockShowLabels}
                    onToggle={() =>
                      updateMobilePref(
                        "dockShowLabels",
                        !mobilePrefs.dockShowLabels
                      )
                    }
                  />
                  <CustomizationToggleRow
                    testId="toggle-dock-show-create"
                    title="Center Quick Create (+) button"
                    description="Keep the elevated blue + shortcut button in the middle of the dock."
                    checked={mobilePrefs.showCreateButton}
                    onToggle={() =>
                      updateMobilePref(
                        "showCreateButton",
                        !mobilePrefs.showCreateButton
                      )
                    }
                  />
                </div>
              </div>
            </GlassCard>

            {/* 3. Mobile Dock Tabs (Slots 1-4) */}
            <GlassCard className="p-5 sm:p-6">
              <div className="space-y-4">
                <div className="border-b border-[var(--panel-divider)] pb-3.5">
                  <h3 className="text-sm font-semibold text-foreground">
                    Dock Tabs (4 Slots)
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Choose which 4 destinations sit in your mobile dock.
                    Selecting an already-assigned route swaps positions cleanly.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {previewTabs.map((tab, idx) => {
                    const Icon = DOCK_ICON_MAP.get(tab.href) ?? LayoutDashboard;
                    const sectionTheme = getSectionTheme(tab.href);
                    const isHighlighted = selectedSlot === idx;
                    const slotPositionLabel = mobilePrefs.showCreateButton
                      ? idx < 2
                        ? `Left ${idx + 1}`
                        : `Right ${idx - 1}`
                      : `Tab ${idx + 1}`;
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
                              {slotPositionLabel} · {tab.href}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Bottom bar slot ${idx + 1}`}
                            data-testid={`mobile-nav-slot-${idx + 1}`}
                            value={mobilePrefs.dockRoutes[idx] || tab.href}
                            onChange={(e) =>
                              handleSlotChange(idx, e.target.value)
                            }
                            className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-52 sm:flex-none"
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

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Move slot ${idx + 1} left`}
                              disabled={idx === 0}
                              onClick={() => handleMoveSlot(idx, -1)}
                              className="flex h-10 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move slot ${idx + 1} right`}
                              disabled={idx === previewTabs.length - 1}
                              onClick={() => handleMoveSlot(idx, 1)}
                              className="flex h-10 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40"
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

            {/* 4. Quick Create (+) Menu Actions */}
            {mobilePrefs.showCreateButton ? (
              <GlassCard className="p-5 sm:p-6">
                <div className="space-y-4">
                  <div className="border-b border-[var(--panel-divider)] pb-3.5">
                    <h3 className="text-sm font-semibold text-foreground">
                      Quick Create (+) Shortcuts
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      Toggle and reorder the shortcuts that open when you tap
                      the center + button (at least 1 must stay enabled).
                    </p>
                  </div>

                  <div className="space-y-2">
                    {[
                      ...mobilePrefs.createActionIds,
                      ...ALL_FLOATING_CREATE_ACTIONS.map((a) => a.id).filter(
                        (id) => !mobilePrefs.createActionIds.includes(id)
                      ),
                    ].map((actionId) => {
                      const action = ALL_FLOATING_CREATE_ACTIONS.find(
                        (a) => a.id === actionId
                      );
                      if (!action) return null;
                      const ActionIcon =
                        CREATE_ACTION_ICONS[action.id] ?? FilePlus2;
                      const enabledIndex =
                        mobilePrefs.createActionIds.indexOf(action.id);
                      const isEnabled = enabledIndex !== -1;
                      const isOnlyEnabled =
                        isEnabled && mobilePrefs.createActionIds.length === 1;

                      return (
                        <div
                          key={action.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors",
                            isEnabled
                              ? "border-[var(--panel-border)] bg-[var(--background)]"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 opacity-70"
                          )}
                        >
                          <button
                            type="button"
                            data-testid={`create-action-toggle-${action.id}`}
                            disabled={isOnlyEnabled}
                            onClick={() => handleToggleCreateAction(action.id)}
                            aria-pressed={isEnabled}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed"
                          >
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                isEnabled
                                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                                  : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-transparent"
                              )}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600/12 text-blue-700 dark:bg-blue-400/16 dark:text-blue-300">
                              <ActionIcon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-foreground">
                                {action.label}
                              </span>
                              <span className="block truncate text-xs text-muted">
                                {action.description}
                              </span>
                            </span>
                          </button>

                          {isEnabled ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Move ${action.label} up`}
                                disabled={enabledIndex === 0}
                                onClick={() =>
                                  handleMoveCreateAction(action.id, -1)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40"
                              >
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${action.label} down`}
                                disabled={
                                  enabledIndex ===
                                  mobilePrefs.createActionIds.length - 1
                                }
                                onClick={() =>
                                  handleMoveCreateAction(action.id, 1)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40"
                              >
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </GlassCard>
            ) : null}

            {/* Save Customization Footer */}
            <GlassCard className="p-4 sm:p-5">
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted">
                  Changes apply immediately across your mobile dock and page
                  transitions once saved.
                </p>
                <Button
                  type="button"
                  data-testid="save-mobile-nav-button"
                  className="w-full sm:w-auto"
                  disabled={savingNav}
                  onClick={() => void saveMobileCustomization()}
                >
                  {savingNav ? "Saving…" : "Save customization"}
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
          >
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
                      "Get notified when a scheduled planner task is approaching.",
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
                        "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors",
                        on
                          ? "border-[var(--primary)] bg-[var(--primary)]"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150",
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
