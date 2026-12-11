"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Eye, EyeOff, Lock, Moon, Palette, Sun, UserRound } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { authApi } from "@/lib/api";
import { isDemoEmail } from "@/lib/demo-seed";
import { getIndexedDirection } from "@/lib/route-transition";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme, type ThemeMode } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

type SettingsTab = "account" | "notifications";
const TAB_ORDER: SettingsTab[] = ["account", "notifications"];

const tabPanelVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -24 : 24,
    opacity: 0,
  }),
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
  const { user, setUser, refreshUser } = useAuth();
  const { theme: themeMode, setTheme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>("account");
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [authProvider, setAuthProvider] = useState<"google" | "local">("local");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notifPrefs, setNotifPrefs] = useState({
    studyReminders: true,
    quizResults: true,
    groupMessages: true,
    weeklyReport: true,
  });

  const isGoogle = authProvider === "google";
  const isDemoUser = isDemoEmail(user?.email);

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

  useEffect(() => {
    authApi
      .me()
      .then(({ user: profile }) => {
        setName(profile.name);
        setBio(profile.bio || "");
        setAvatarUrl(profile.avatar || "");
        setAuthProvider(profile.authProvider || "local");
        setUser({
          id: profile.id,
          name: profile.name,
          email: profile.email,
          avatar: profile.avatar,
          bio: profile.bio,
          authProvider: profile.authProvider,
          preferences: profile.preferences,
        });
      })
      .catch(() => {});
  }, [setUser]);

  function handleTabChange(nextTab: SettingsTab) {
    if (nextTab === activeTab) return;
    setTabDirection(
      getIndexedDirection(TAB_ORDER.indexOf(activeTab), TAB_ORDER.indexOf(nextTab))
    );
    setActiveTab(nextTab);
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
          subtitle="Manage your profile, appearance, and study notifications"
        />
      }
    >
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-3 sm:pb-2">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}
        {message ? (
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            {message}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SlidingTabs<SettingsTab>
            layoutId="settings-tab-indicator"
            value={activeTab}
            onChange={handleTabChange}
            ariaLabel="Settings sections"
            options={[
              { value: "account", label: "Account" },
              { value: "notifications", label: "Notifications" },
            ]}
          />
        </div>

        <div className="overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
            {activeTab === "account" ? (
              <motion.div
                key="account"
                custom={tabDirection}
                variants={tabPanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
                        <h2 className="truncate text-base font-semibold text-foreground">
                          {name || user?.name || "Your profile"}
                        </h2>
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
                          <span className="mt-2 inline-flex items-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-muted">
                            Google account
                          </span>
                        )}
                      </div>
                    </div>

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
                            Switch between daylight frosted glass and dark obsidian glass.
                          </p>
                        </div>
                      </div>
                      <SlidingTabs<ThemeMode>
                        layoutId="settings-theme-indicator"
                        value={themeMode}
                        onChange={(mode) => setTheme(mode)}
                        size="sm"
                        ariaLabel="Workspace theme"
                        options={[
                          { value: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
                          { value: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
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
                          and notification preferences can be edited freely.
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
              </motion.div>
            ) : (
              <motion.div
                key="notifications"
                custom={tabDirection}
                variants={tabPanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
                            <motion.span
                              layout
                              transition={{ type: "spring", stiffness: 500, damping: 32 }}
                              className={cn(
                                "inline-block h-4 w-4 rounded-full shadow-sm",
                                on
                                  ? "ml-auto bg-[var(--primary-fg)]"
                                  : "mr-auto bg-foreground/45"
                              )}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </PageShell>
  );
}
