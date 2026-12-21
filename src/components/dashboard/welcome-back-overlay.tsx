"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  plannerApi,
  progressApi,
  type PlannerTaskRecord,
  type ProgressPayload,
} from "@/lib/api";
import {
  buildDayActivityMap,
  computeStreakSummary,
  getTimeGreeting,
} from "@/lib/dashboard-calendar";
import {
  getWelcomeBackStorageKey,
  shouldShowOnboarding,
  shouldShowWelcomeBack,
} from "@/lib/onboarding-profile";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function formatHelpSummary(text: string): string {
  return text
    .split(",")
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return "";
      if (/^(AI|PDF|STEM)\b/.test(trimmed)) return trimmed;
      return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
    })
    .filter(Boolean)
    .join(", ");
}

export function WelcomeBackOverlay() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();

  const autostart = searchParams.get("autostart") === "1";
  const onboardingVisible = shouldShowOnboarding(user, { autostart });

  const [mounted, setMounted] = useState(false);
  const [alreadySeenInSession, setAlreadySeenInSession] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [todayTasks, setTodayTasks] = useState<PlannerTaskRecord[]>([]);
  const [now, setNow] = useState<Date | null>(null);

  const userId = user?.id ?? "";

  useEffect(() => {
    setMounted(true);
    setNow(new Date());
  }, []);

  useEffect(() => {
    if (!mounted || !userId || onboardingVisible) {
      setAlreadySeenInSession(true);
      return;
    }
    try {
      const seen =
        sessionStorage.getItem(getWelcomeBackStorageKey(userId)) === "1";
      setAlreadySeenInSession(seen);
      setExiting(false);
    } catch {
      setAlreadySeenInSession(false);
    }
  }, [mounted, userId, onboardingVisible]);

  const visible =
    mounted &&
    shouldShowWelcomeBack(user, {
      autostart,
      onboardingVisible,
      alreadySeenInSession,
    });

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    async function loadMomentum() {
      const [progressRes, todayRes] = await Promise.allSettled([
        progressApi.get(),
        plannerApi.listToday(),
      ]);
      if (cancelled) return;
      if (progressRes.status === "fulfilled") {
        setProgress(progressRes.value);
      }
      if (todayRes.status === "fulfilled") {
        setTodayTasks(todayRes.value.tasks);
      }
    }
    void loadMomentum();
    return () => {
      cancelled = true;
    };
  }, [visible, userId]);

  function handleDismiss(navigateHref?: string) {
    if (exiting || !userId) return;
    setExiting(true);
    try {
      sessionStorage.setItem(getWelcomeBackStorageKey(userId), "1");
    } catch {
      // Ignore storage error
    }
    window.setTimeout(
      () => {
        setAlreadySeenInSession(true);
        setExiting(false);
        if (navigateHref) {
          router.push(navigateHref);
        }
      },
      prefersReduced ? 40 : 380
    );
  }

  useEffect(() => {
    if (!visible) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !exiting && userId) {
        setExiting(true);
        try {
          sessionStorage.setItem(getWelcomeBackStorageKey(userId), "1");
        } catch {
          // Ignore storage error
        }
        window.setTimeout(
          () => {
            setAlreadySeenInSession(true);
            setExiting(false);
          },
          prefersReduced ? 40 : 380
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, exiting, userId, prefersReduced]);

  const streakSummary = useMemo(() => {
    if (!now) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        activeDaysThisMonth: 0,
        totalActiveDays: 0,
        activeToday: false,
        weekDays: [],
      };
    }
    const dayMap = buildDayActivityMap({
      activityDates: progress?.activityDates,
      tasks: todayTasks,
    });
    return computeStreakSummary(dayMap, now);
  }, [now, progress?.activityDates, todayTasks]);

  if (!visible || !user) return null;

  const firstName = (user.name || "Scholar").trim().split(" ")[0];
  const greeting = now ? getTimeGreeting(now) : "Welcome";
  const studyProfile = user.preferences?.studyProfile;
  const pendingCount = todayTasks.filter((t) => t.status !== "Done").length;
  const doneCount = todayTasks.filter((t) => t.status === "Done").length;
  const overallProgress = progress?.stats?.overallProgress ?? 0;
  const quizzesDone = progress?.stats?.quizzesCompleted ?? 0;

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-back-heading"
        data-testid="welcome-back-fullscreen"
        initial={prefersReduced ? false : { opacity: 0, y: 18 }}
        animate={
          exiting
            ? prefersReduced
              ? { opacity: 0 }
              : { y: "-100%", opacity: 0 }
            : { y: 0, opacity: 1 }
        }
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-y-auto bg-[var(--background)] text-foreground"
      >
        {/* High-energy ambient gradient field */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="editorial-grid-bg absolute inset-0 opacity-70" />
          <div
            className="ambient-orb-a absolute -left-32 -top-24 h-[480px] w-[480px] rounded-full blur-3xl"
            style={{ background: "var(--orb-1)" }}
          />
          <div
            className="ambient-orb-b absolute right-[-12%] top-[18%] h-[440px] w-[440px] rounded-full blur-3xl"
            style={{ background: "var(--orb-2)" }}
          />
          <div
            className="ambient-orb-c absolute bottom-[-16%] left-[25%] h-[420px] w-[420px] rounded-full blur-3xl"
            style={{ background: "var(--orb-3)" }}
          />
        </div>

        {/* Minimal top bar */}
        <header className="relative z-10 flex items-center justify-between px-5 py-4 sm:px-10 sm:py-6">
          <div className="flex items-center gap-2.5">
            <BrandEmblem className="h-9 w-9" />
            <span className="text-base font-bold tracking-tight text-foreground">
              StudyWeb
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleDismiss()}
            data-testid="welcome-back-close-button"
            aria-label="Enter dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-[var(--section-border)] hover:text-foreground"
          >
            <span>Continue to dashboard</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </header>

        {/* Center dopamine hero stage */}
        <div className="relative z-10 flex flex-1 flex-col px-4 pb-8 pt-2 sm:px-10 sm:pb-12 sm:pt-4">
          <div className="mx-auto my-auto w-full max-w-4xl text-center">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto mb-4 inline-flex items-center gap-2.5 rounded-2xl border border-[var(--section-border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 shadow-lg sm:mb-6 sm:px-4 sm:py-2"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                {streakSummary.currentStreak > 0 ? (
                  <Flame className="h-4 w-4" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
              </span>
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-foreground">
                {greeting} ·{" "}
                {streakSummary.currentStreak > 0
                  ? `${streakSummary.currentStreak}-Day Momentum Alive`
                  : "Fresh Session Ready"}
              </span>
            </motion.div>

            <motion.h1
              id="welcome-back-heading"
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: prefersReduced ? 0 : 0.06,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="font-display text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-6xl lg:text-7xl"
            >
              Welcome back,{" "}
              <em className="italic text-[var(--primary)]">{firstName}.</em>
            </motion.h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.38,
                delay: prefersReduced ? 0 : 0.12,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-muted sm:mt-5 sm:text-lg"
            >
              {studyProfile?.studying ? (
                <>
                  Your{" "}
                  <span className="font-semibold text-foreground">
                    {studyProfile.studying}
                  </span>{" "}
                  hub is tuned and waiting
                  {studyProfile.studyWebHelp
                    ? ` to help you ${formatHelpSummary(studyProfile.studyWebHelp)}.`
                    : "."}
                </>
              ) : pendingCount > 0 ? (
                `You have ${pendingCount} planned study ${
                  pendingCount === 1 ? "session" : "sessions"
                } ready to conquer today. Let's lock in.`
              ) : (
                "Sharp mind, zero clutter. Step into your StudyWeb workspace and make today count."
              )}
            </motion.p>

            {/* Kinetic 3-column momentum cards */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: prefersReduced ? 0 : 0.18,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-2.5 sm:mt-9 sm:grid-cols-3 sm:gap-5"
            >
              <div className="glass-stage rounded-2xl p-4 text-left sm:p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Study Streak</span>
                  <Flame className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                  {streakSummary.currentStreak}
                  <span className="ml-1.5 text-sm font-medium text-muted">
                    {streakSummary.currentStreak === 1 ? "day" : "days"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  {streakSummary.activeToday
                    ? "Active today — streak locked"
                    : "One study block keeps it burning"}
                </p>
              </div>

              <div className="glass-stage rounded-2xl p-4 text-left sm:p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Mastery Score</span>
                  <Trophy className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                  {overallProgress}%
                </p>
                <p className="mt-1 text-xs text-muted">
                  {quizzesDone > 0
                    ? `${quizzesDone} quiz${quizzesDone === 1 ? "" : "zes"} completed`
                    : "Ready for your next quiz"}
                </p>
              </div>

              <div className="glass-stage rounded-2xl p-4 text-left sm:p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Today&apos;s Focus</span>
                  <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                  {pendingCount > 0 ? pendingCount : doneCount}
                  <span className="ml-1.5 text-sm font-medium text-muted">
                    {pendingCount > 0 ? "left" : "done"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  {pendingCount > 0
                    ? "Scheduled study blocks today"
                    : "All clear to explore or upload notes"}
                </p>
              </div>
            </motion.div>

            {/* Primary High-Impact CTAs */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: prefersReduced ? 0 : 0.24,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-6 flex flex-col items-center justify-center gap-3 sm:mt-9 sm:flex-row"
            >
              <Button
                type="button"
                size="lg"
                data-testid="welcome-back-enter-button"
                onClick={() => handleDismiss()}
                className={cn(
                  "min-h-12 w-full px-8 text-base font-bold shadow-[0_14px_34px_-12px_var(--primary-glow)] sm:w-auto"
                )}
              >
                <Sparkles className="h-4 w-4" />
                Start Studying Now
                <ArrowRight className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => handleDismiss("/workspace")}
                data-testid="welcome-back-workspace-button"
                className="min-h-12 w-full border-[var(--panel-border)] bg-[var(--surface-solid)] px-6 text-sm font-semibold sm:w-auto"
              >
                <BookOpen className="h-4 w-4 text-[var(--primary)]" />
                Open Study Workspace
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
