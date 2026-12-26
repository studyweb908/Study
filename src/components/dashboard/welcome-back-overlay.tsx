"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Quote,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import {
  plannerApi,
  progressApi,
  type PlannerTaskRecord,
  type ProgressPayload,
} from "@/lib/api";
import {
  buildDayActivityMap,
  computeStreakSummary,
  toLocalDateKey,
  type WeekStreakDay,
} from "@/lib/dashboard-calendar";
import {
  getWelcomeBackStorageKey,
  shouldShowOnboarding,
  shouldShowWelcomeBack,
} from "@/lib/onboarding-profile";
import {
  getDailyCelebrationCopy,
  getDailyWelcomeQuote,
  STUDY_WELCOME_QUOTES,
} from "@/lib/welcome-quotes";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Button } from "@/components/ui/button";
import { StreakFlameCounter } from "@/components/dashboard/streak-flame-counter";
import { cn } from "@/lib/utils";

type CelebrationParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
  spin: number;
  shape: "circle" | "diamond" | "spark";
};

const LIGHT_PARTICLE_COLORS = [
  "#1e40af",
  "#2563eb",
  "#d97706",
  "#059669",
  "#0e7490",
  "#6d28d9",
];

const DARK_PARTICLE_COLORS = [
  "#60a5fa",
  "#93c5fd",
  "#fbbf24",
  "#34d399",
  "#22d3ee",
  "#c084fc",
];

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
  const { enablePushOnGestureIfDefault } = useNotifications();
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

  const [quoteOffset, setQuoteOffset] = useState(0);
  const [checkedIn, setCheckedIn] = useState(false);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const [spotlight, setSpotlight] = useState<{ x: number; y: number }>({
    x: 50,
    y: 35,
  });
  const [cardTilt, setCardTilt] = useState<{
    rx: number;
    ry: number;
    glareX: number;
    glareY: number;
    hovering: boolean;
  }>({
    rx: 0,
    ry: 0,
    glareX: 50,
    glareY: 50,
    hovering: false,
  });
  const [ctaOffset, setCtaOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<CelebrationParticle[]>([]);
  const lastTrailAtRef = useRef(0);
  const initialBurstFiredRef = useRef(false);
  const wakeParticleLoopRef = useRef<(() => void) | null>(null);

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
    if (!visible) {
      initialBurstFiredRef.current = false;
      return;
    }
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

  const spawnBurst = useCallback(
    (originX: number, originY: number, count = 26, spread = 6.2) => {
      if (prefersReduced || typeof window === "undefined") return;
      const isDark =
        document.documentElement.getAttribute("data-theme") === "dark";
      const palette = isDark ? DARK_PARTICLE_COLORS : LIGHT_PARTICLE_COLORS;
      const shapes: CelebrationParticle["shape"][] = [
        "circle",
        "diamond",
        "spark",
      ];

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 1.6 + Math.random() * spread;
        particlesRef.current.push({
          x: originX + (Math.random() - 0.5) * 14,
          y: originY + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.7,
          size: 2.8 + Math.random() * 4.4,
          alpha: 0.92,
          decay: 0.011 + Math.random() * 0.01,
          color: palette[i % palette.length],
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.16,
          shape: shapes[i % shapes.length],
        });
      }

      if (particlesRef.current.length > 220) {
        particlesRef.current = particlesRef.current.slice(-220);
      }
      wakeParticleLoopRef.current?.();
    },
    [prefersReduced]
  );

  // Celebratory arrival particle canvas loop (only schedules frames while particles remain)
  useEffect(() => {
    if (!visible || prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let running = false;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.055;
        p.vx *= 0.985;
        p.rotation += p.spin;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          list.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "diamond") {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.72, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          const s = p.size * 1.15;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if (particlesRef.current.length > 0) {
        animId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const ensureRunning = () => {
      if (running || particlesRef.current.length === 0) return;
      running = true;
      animId = window.requestAnimationFrame(tick);
    };
    wakeParticleLoopRef.current = ensureRunning;

    let burstTimer = 0;
    if (!initialBurstFiredRef.current) {
      initialBurstFiredRef.current = true;
      const w = window.innerWidth;
      const h = window.innerHeight;
      spawnBurst(w * 0.34, h * 0.36, 28, 6.8);
      burstTimer = window.setTimeout(() => {
        spawnBurst(w * 0.68, h * 0.42, 22, 5.8);
      }, 180);
    } else {
      ensureRunning();
    }

    return () => {
      running = false;
      wakeParticleLoopRef.current = null;
      if (burstTimer) window.clearTimeout(burstTimer);
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [visible, prefersReduced, spawnBurst]);

  function handleDismiss(requestPushPrompt = false) {
    if (exiting || !userId) return;
    if (requestPushPrompt) {
      void enablePushOnGestureIfDefault();
    }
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
        weekDays: [] as WeekStreakDay[],
      };
    }
    const dayMap = buildDayActivityMap({
      activityDates: progress?.activityDates,
      tasks: todayTasks,
      studyTimeByDate: user?.preferences?.studyTimeByDate,
      streakCompletedDates: user?.preferences?.streakCompletedDates,
      dailyGoalMinutes: user?.preferences?.dailyStudyGoalMinutes,
      todayKey: toLocalDateKey(now),
      strictDailyGoalForToday: true,
    });
    return computeStreakSummary(dayMap, now);
  }, [
    now,
    progress?.activityDates,
    todayTasks,
    user?.preferences?.studyTimeByDate,
    user?.preferences?.streakCompletedDates,
    user?.preferences?.dailyStudyGoalMinutes,
  ]);

  const activeDayDetail = useMemo(() => {
    const days = streakSummary.weekDays;
    if (days.length === 0) return null;
    if (selectedDayKey) {
      const found = days.find((d) => d.dateKey === selectedDayKey);
      if (found) return found;
    }
    return days.find((d) => d.isToday) || days[days.length - 1];
  }, [streakSummary.weekDays, selectedDayKey]);

  const activeQuote = useMemo(
    () => getDailyWelcomeQuote(now ?? new Date(), quoteOffset),
    [now, quoteOffset]
  );

  const isMobileViewport =
    typeof window !== "undefined" && window.innerWidth < 768;

  if (!visible || !user || isMobileViewport) return null;

  const firstName = (user.name || "Scholar").trim().split(" ")[0];
  const studyProfile = user.preferences?.studyProfile;
  const pendingCount = todayTasks.filter((t) => t.status !== "Done").length;
  const doneCount = todayTasks.filter((t) => t.status === "Done").length;
  const overallProgress = progress?.stats?.overallProgress ?? 0;
  const quizzesDone = progress?.stats?.quizzesCompleted ?? 0;

  const celebration = getDailyCelebrationCopy({
    firstName,
    currentStreak: streakSummary.currentStreak,
    activeToday: streakSummary.activeToday,
    pendingCount,
    date: now ?? new Date(),
  });

  const isArrivalMarked = checkedIn || streakSummary.activeToday;
  const displayedStreak =
    checkedIn && !streakSummary.activeToday
      ? streakSummary.currentStreak + 1
      : streakSummary.currentStreak;
  const ringRatio = isArrivalMarked
    ? 1
    : Math.min(0.84, 0.32 + streakSummary.currentStreak * 0.12);
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ringRatio);

  function handleStagePointerMove(e: ReactMouseEvent<HTMLDivElement>) {
    if (prefersReduced) return;
    const xPct = (e.clientX / Math.max(1, window.innerWidth)) * 100;
    const yPct = (e.clientY / Math.max(1, window.innerHeight)) * 100;
    setSpotlight({ x: xPct, y: yPct });

    const ts = performance.now();
    if (ts - lastTrailAtRef.current > 110) {
      lastTrailAtRef.current = ts;
      spawnBurst(e.clientX, e.clientY, 2, 1.5);
    }
  }

  function handleCardPointerMove(e: ReactMouseEvent<HTMLDivElement>) {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const ry = (px - 0.5) * 10;
    const rx = (0.5 - py) * 10;
    setCardTilt({
      rx,
      ry,
      glareX: px * 100,
      glareY: py * 100,
      hovering: true,
    });
  }

  function handleCardPointerLeave() {
    setCardTilt((prev) => ({
      ...prev,
      rx: 0,
      ry: 0,
      hovering: false,
    }));
  }

  function handleFreshQuote(e: ReactMouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 16, 4.5);
    setQuoteOffset((prev) => (prev + 1) % STUDY_WELCOME_QUOTES.length);
  }

  function handleCheckInClick(e: ReactMouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34, 7.2);
    setCheckedIn(true);
  }

  function handleCtaMouseMove(e: ReactMouseEvent<HTMLDivElement>) {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 12;
    const dy = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 8;
    setCtaOffset({ x: dx, y: dy });
  }

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-back-heading"
        data-testid="welcome-back-fullscreen"
        onMouseMove={handleStagePointerMove}
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        animate={
          exiting
            ? prefersReduced
              ? { opacity: 0 }
              : { y: "-100%", opacity: 0 }
            : { y: 0, opacity: 1 }
        }
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-0 z-[110] flex h-dvh w-full flex-col overflow-x-hidden overflow-y-auto bg-[var(--background)] text-foreground"
      >
        {/* Ambient architectural backdrop + interactive cursor spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="editorial-grid-bg absolute inset-0 opacity-75" />
          <div
            className="ambient-orb-a absolute -left-28 -top-28 hidden h-[460px] w-[460px] rounded-full blur-3xl sm:block"
            style={{ background: "var(--orb-1)" }}
          />
          <div
            className="ambient-orb-b absolute right-[-10%] top-[12%] hidden h-[420px] w-[420px] rounded-full blur-3xl sm:block"
            style={{ background: "var(--orb-2)" }}
          />
          <div
            className="ambient-orb-c absolute bottom-[-14%] left-[22%] hidden h-[400px] w-[400px] rounded-full blur-3xl sm:block"
            style={{ background: "var(--orb-3)" }}
          />
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              background: `radial-gradient(520px circle at ${spotlight.x}% ${spotlight.y}%, var(--primary-glow), transparent 68%)`,
              opacity: 0.6,
            }}
          />
        </div>

        {/* Celebratory arrival & interaction particles */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1]"
        />

        {/* Minimal Header: brand emblem + icon-only dismiss */}
        <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
          <div className="flex items-center gap-2.5">
            <BrandEmblem className="h-9 w-9" />
            <span className="text-base font-bold tracking-tight text-foreground">
              StudyWeb
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleDismiss(false)}
            data-testid="welcome-back-close-button"
            aria-label="Close welcome screen"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted transition hover:border-[var(--section-border)] hover:text-foreground sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Asymmetric Two-Column Editorial Stage */}
        <main className="relative z-10 mx-auto my-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-8 pt-2 sm:px-8 sm:pb-12 sm:pt-4">
          <div className="grid w-full grid-cols-1 items-center gap-7 sm:gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left Stage: Celebration Headline + Daily Quote + Single Primary CTA */}
            <div className="min-w-0 lg:col-span-7">
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)] sm:tracking-[0.16em]"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{celebration.eyebrow}</span>
                <span className="hidden text-muted sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-foreground">{celebration.streakBanner}</span>
              </motion.div>

              <motion.h1
                id="welcome-back-heading"
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.42,
                  delay: prefersReduced ? 0 : 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="font-display mt-3.5 text-balance break-words text-3xl font-semibold leading-[1.08] tracking-[-0.025em] text-foreground min-[375px]:text-4xl sm:text-5xl lg:text-[3.5rem]"
              >
                {celebration.headlinePrefix}{" "}
                <span className="relative inline-block">
                  <em className="italic text-[var(--primary)]">
                    {celebration.headlineHighlight}
                  </em>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-0 right-0 h-[3px] rounded-full opacity-55"
                    style={{
                      background:
                        "linear-gradient(90deg, var(--primary) 0%, transparent 100%)",
                    }}
                  />
                </span>
              </motion.h1>

              <motion.p
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.38,
                  delay: prefersReduced ? 0 : 0.1,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base"
              >
                {celebration.celebrationNote}{" "}
                {studyProfile?.studying ? (
                  <span className="text-foreground">
                    Your{" "}
                    <strong className="font-semibold">
                      {studyProfile.studying}
                    </strong>{" "}
                    hub is primed
                    {studyProfile.studyWebHelp
                      ? ` to help you ${formatHelpSummary(
                          studyProfile.studyWebHelp
                        )}.`
                      : "."}
                  </span>
                ) : null}
              </motion.p>

              {/* Editorial Quote Sanctuary (borderless top hairline, zero border-l-4) */}
              <motion.section
                aria-label="Daily study inspiration quote"
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.42,
                  delay: prefersReduced ? 0 : 0.15,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  spawnBurst(e.clientX, e.clientY, 12, 3.6);
                }}
                className="mt-6 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)]/85 p-4 shadow-[var(--glass-shadow)] backdrop-blur-md sm:mt-7 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                    <Quote
                      className="h-4 w-4 text-[var(--primary)]"
                      aria-hidden="true"
                    />
                    <span>Daily Study Spark</span>
                  </div>

                  <button
                    type="button"
                    data-testid="welcome-fresh-quote-button"
                    onClick={handleFreshQuote}
                    className="group inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
                    <span>Fresh quote</span>
                  </button>
                </div>

                <div className="mt-3 min-h-[5.25rem]">
                  <AnimatePresence mode="wait">
                    <motion.blockquote
                      key={activeQuote.id}
                      data-testid="welcome-quote-block"
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <p className="font-display text-lg leading-snug text-foreground sm:text-xl">
                        &ldquo;{activeQuote.text}&rdquo;
                      </p>
                      <footer className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                        <span className="font-semibold text-foreground">
                          — {activeQuote.author}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeQuote.role}</span>
                      </footer>
                    </motion.blockquote>
                  </AnimatePresence>
                </div>
              </motion.section>

              {/* SINGLE Mandatory Primary CTA */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.4,
                  delay: prefersReduced ? 0 : 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-5"
              >
                <div
                  onMouseMove={handleCtaMouseMove}
                  onMouseLeave={() => setCtaOffset({ x: 0, y: 0 })}
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    spawnBurst(
                      rect.left + rect.width / 2,
                      rect.top + rect.height / 2,
                      10,
                      3.2
                    );
                  }}
                  style={{
                    transform: prefersReduced
                      ? undefined
                      : `translate3d(${ctaOffset.x}px, ${ctaOffset.y}px, 0)`,
                    transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  <Button
                    type="button"
                    size="lg"
                    data-testid="welcome-back-enter-button"
                    onClick={() => handleDismiss(true)}
                    className={cn(
                      "group min-h-12 w-full px-8 text-base font-bold shadow-[0_16px_38px_-12px_var(--primary-glow)] transition-all hover:scale-[1.015] sm:w-auto"
                    )}
                  >
                    <Sparkles className="h-4 w-4" />
                    Start Studying Now
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Button>
                </div>

                <p className="text-center text-xs text-muted sm:text-left">
                  {pendingCount > 0
                    ? `${pendingCount} planned study block${
                        pendingCount === 1 ? "" : "s"
                      } queued for today`
                    : "Your study hub is ready — step in and begin"}
                </p>
              </motion.div>
            </div>

            {/* Right Stage: Pointer-Reactive 3D-Tilt Daily Check-In Observatory */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.45,
                delay: prefersReduced ? 0 : 0.14,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="lg:col-span-5"
              style={{ perspective: "1100px" }}
            >
              <div
                onMouseMove={handleCardPointerMove}
                onMouseLeave={handleCardPointerLeave}
                style={{
                  transform: prefersReduced
                    ? undefined
                    : `rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg)`,
                  transition: cardTilt.hovering
                    ? "transform 0.08s ease-out"
                    : "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                  transformStyle: "preserve-3d",
                }}
                className="glass-stage relative overflow-hidden rounded-3xl p-4 sm:p-7"
              >
                {/* Cursor-reactive specular highlight */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: cardTilt.hovering ? 0.9 : 0.25,
                    background: `radial-gradient(300px circle at ${cardTilt.glareX}% ${cardTilt.glareY}%, var(--primary-glow), transparent 70%)`,
                  }}
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
                      Arrival Observatory
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
                      {isArrivalMarked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Checked in today</span>
                        </>
                      ) : (
                        <span>Tap ring to spark</span>
                      )}
                    </span>
                  </div>

                  {/* Interactive Orbital Check-In Ring */}
                  <div className="mt-5 flex flex-col items-center">
                    <button
                      type="button"
                      data-testid="welcome-checkin-ring"
                      onClick={handleCheckInClick}
                      aria-label={
                        isArrivalMarked
                          ? "Today's study arrival stamped"
                          : "Tap to celebrate today's arrival and spark your streak"
                      }
                      className="group relative flex h-40 w-40 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-44 sm:w-44"
                    >
                      <svg
                        viewBox="0 0 160 160"
                        className="h-full w-full -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="80"
                          cy="80"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--panel-divider)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="80"
                          cy="80"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--primary)"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          style={{
                            transition:
                              "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
                          }}
                        />
                      </svg>

                      <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)]/90 shadow-inner transition-transform duration-200 group-hover:scale-[1.03] group-active:scale-95">
                        <StreakFlameCounter
                          count={displayedStreak}
                          active={isArrivalMarked}
                          size="md"
                          layout="stacked"
                        />
                      </div>
                    </button>

                    <p className="mt-3 text-center text-xs font-medium text-muted">
                      {checkedIn
                        ? "Arrival stamped — let's carry this spark inside!"
                        : streakSummary.activeToday
                          ? "Streak protected for today — keep climbing."
                          : "Tap the ring or hit Start Studying Now to spark today."}
                    </p>
                  </div>

                  {/* Interactive 7-Day Week Constellation */}
                  <div className="mt-6 border-t border-[var(--panel-divider)] pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        This Week&apos;s Rhythm
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        {streakSummary.longestStreak > 0
                          ? `Best ${streakSummary.longestStreak}d`
                          : "New chapter"}
                      </span>
                    </div>

                    <div
                      className="mt-3 grid grid-cols-7 gap-1 sm:gap-1.5"
                      role="group"
                      aria-label="Weekly study activity constellation"
                    >
                      {streakSummary.weekDays.map((day) => {
                        const isLit =
                          day.active || (day.isToday && isArrivalMarked);
                        const isSelected =
                          activeDayDetail?.dateKey === day.dateKey;
                        return (
                          <button
                            key={day.dateKey}
                            type="button"
                            onMouseEnter={() => setSelectedDayKey(day.dateKey)}
                            onClick={() => setSelectedDayKey(day.dateKey)}
                            aria-label={`${day.shortLabel} ${day.dayNumber}: ${
                              isLit
                                ? `${Math.max(1, day.count)} study actions`
                                : day.isFuture
                                  ? "upcoming"
                                  : "no study logged"
                            }`}
                            className={cn(
                              "flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-xl py-2 text-center transition",
                              isSelected
                                ? "bg-[var(--panel-hover)] ring-1 ring-[var(--section-border)]"
                                : "hover:bg-[var(--panel-subtle)]"
                            )}
                          >
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                              {day.dayLetter}
                            </span>
                            <span
                              className={cn(
                                "flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums transition",
                                isLit
                                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                  : day.isToday
                                    ? "border-2 border-[var(--primary)] text-foreground"
                                    : day.isFuture
                                      ? "border border-dashed border-[var(--panel-border)] text-muted/60"
                                      : "bg-[var(--panel-subtle)] text-muted"
                              )}
                            >
                              {day.dayNumber}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activeDayDetail ? (
                      <p className="mt-2.5 text-center font-mono text-[11px] text-muted">
                        {activeDayDetail.shortLabel} {activeDayDetail.dayNumber}
                        {" · "}
                        {activeDayDetail.active ||
                        (activeDayDetail.isToday && isArrivalMarked)
                          ? activeDayDetail.count > 0
                            ? `${activeDayDetail.count} study session${
                                activeDayDetail.count === 1 ? "" : "s"
                              } logged`
                            : "Today's check-in sparked"
                          : activeDayDetail.isFuture
                            ? "Upcoming study day"
                            : activeDayDetail.isToday
                              ? "Ready to light up today"
                              : "Quiet day"}
                      </p>
                    ) : null}
                  </div>

                  {/* Clean Hairline Two-Metric Footer */}
                  <div className="mt-4 grid grid-cols-2 divide-x divide-[var(--panel-divider)] border-t border-[var(--panel-divider)] pt-4">
                    <div className="pr-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Mastery
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                        {overallProgress}%
                      </p>
                      <p className="text-[11px] text-muted">
                        {quizzesDone > 0
                          ? `${quizzesDone} quiz${
                              quizzesDone === 1 ? "" : "zes"
                            } completed`
                          : "Ready for a quiz"}
                      </p>
                    </div>
                    <div className="pl-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Today&apos;s Focus
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                        {pendingCount > 0 ? pendingCount : doneCount}
                        <span className="ml-1 text-xs font-medium text-muted">
                          {pendingCount > 0 ? "queued" : "done"}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted">
                        {pendingCount > 0
                          ? "Scheduled blocks today"
                          : "Clear slate to explore"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </main>
      </motion.div>
    </AnimatePresence>
  );
}
