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
import { useAuth } from "@/components/providers/auth-provider";
import {
  plannerApi,
  progressApi,
  STUDYWEB_STREAK_EXTENDED_EVENT,
  type ApiUser,
} from "@/lib/api";
import {
  buildDayActivityMap,
  computeStreakSummary,
  normalizeDailyStudyGoalMinutes,
  toLocalDateKey,
  type WeekStreakDay,
} from "@/lib/dashboard-calendar";
import dynamic from "next/dynamic";
import { primeStreakAudio } from "@/lib/streak-sound";
import type { StreakCelebrationReason } from "@/components/dashboard/streak-celebration-modal";

const StreakCelebrationModal = dynamic(
  () =>
    import("@/components/dashboard/streak-celebration-modal").then(
      (m) => m.StreakCelebrationModal
    ),
  { ssr: false }
);

const IDLE_THRESHOLD_MS = 5 * 60_000;
const AUTO_FLUSH_SECONDS = 15;

function localSecondsStorageKey(userId: string, dateKey: string): string {
  return `studyweb_study_secs:${userId}:${dateKey}`;
}

function celebratedStorageKey(userId: string, dateKey: string): string {
  return `studyweb_streak_celebrated:${userId}:${dateKey}`;
}

type StreakPreviewOptions = {
  currentStreak?: number;
  activeToday?: boolean;
  weekDays?: WeekStreakDay[];
  reason?: StreakCelebrationReason;
};

type StudyTimeContextValue = {
  todayKey: string | null;
  todaySeconds: number;
  goalMinutes: number;
  goalSeconds: number;
  goalCompletedToday: boolean;
  remainingSeconds: number;
  percentComplete: number;
  flushStudyTime: () => Promise<void>;
  handleGoalUpdated: (nextUser: ApiUser, goalNewlyCompleted?: boolean) => Promise<void>;
  openStreakPreview: (options?: StreakPreviewOptions) => void;
};

const StudyTimeContext = createContext<StudyTimeContextValue | null>(null);

export function StudyTimeProvider({ children }: { children: React.ReactNode }) {
  const { user, setUser } = useAuth();
  const userId = user?.id ?? "";
  const goalMinutes = normalizeDailyStudyGoalMinutes(
    user?.preferences?.dailyStudyGoalMinutes
  );
  const goalSeconds = goalMinutes * 60;

  const [todayKey, setTodayKey] = useState<string | null>(null);
  const [todaySeconds, setTodaySeconds] = useState(0);

  const [celebrationState, setCelebrationState] = useState<{
    open: boolean;
    currentStreak: number;
    activeToday: boolean;
    weekDays: WeekStreakDay[];
    reason: StreakCelebrationReason;
  }>({
    open: false,
    currentStreak: 0,
    activeToday: false,
    weekDays: [],
    reason: "preview",
  });

  const lastInteractionAtRef = useRef<number>(0);
  const unflushedSecondsRef = useRef<number>(0);
  const flushingRef = useRef<boolean>(false);
  const todaySecondsRef = useRef<number>(0);
  const celebrationShownForDayRef = useRef<string | null>(null);
  const userRef = useRef<ApiUser | null>(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    todaySecondsRef.current = todaySeconds;
  }, [todaySeconds]);

  // Initialize local date key without eagerly downloading celebration frames on every route mount
  useEffect(() => {
    setTodayKey(toLocalDateKey(new Date()));
    lastInteractionAtRef.current = Date.now();
  }, []);

  // Reconcile server-persisted & local seconds for today cleanly
  useEffect(() => {
    if (!userId || !todayKey) {
      setTodaySeconds(0);
      unflushedSecondsRef.current = 0;
      return;
    }

    const serverSecs = Math.max(
      0,
      Math.round(user?.preferences?.studyTimeByDate?.[todayKey] ?? 0)
    );
    let localSecs = 0;
    try {
      const raw = window.localStorage.getItem(
        localSecondsStorageKey(userId, todayKey)
      );
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) localSecs = Math.round(parsed);
      }
    } catch {
      // Ignore storage read errors
    }

    const reconciled = Math.max(serverSecs, localSecs);
    todaySecondsRef.current = reconciled;
    setTodaySeconds(reconciled);

    if (localSecs > serverSecs && unflushedSecondsRef.current === 0) {
      unflushedSecondsRef.current = Math.min(300, localSecs - serverSecs);
    }

    try {
      if (
        window.localStorage.getItem(celebratedStorageKey(userId, todayKey)) === "1"
      ) {
        celebrationShownForDayRef.current = todayKey;
      }
    } catch {
      // Ignore storage errors
    }
  }, [userId, todayKey, user?.preferences?.studyTimeByDate]);

  const completedDates = user?.preferences?.streakCompletedDates ?? [];
  const goalCompletedToday = Boolean(
    todayKey &&
      (completedDates.includes(todayKey) || todaySeconds >= goalSeconds)
  );

  const launchGoalCompletedCelebration = useCallback(
    async (latestUser: ApiUser, activeDateKey: string) => {
      if (celebrationShownForDayRef.current === activeDateKey) return;
      try {
        if (
          window.localStorage.getItem(
            celebratedStorageKey(latestUser.id, activeDateKey)
          ) === "1"
        ) {
          celebrationShownForDayRef.current = activeDateKey;
          return;
        }
      } catch {
        // Ignore storage read errors
      }

      celebrationShownForDayRef.current = activeDateKey;
      try {
        window.localStorage.setItem(
          celebratedStorageKey(latestUser.id, activeDateKey),
          "1"
        );
      } catch {
        // Ignore storage write errors
      }

      const [progressRes, weekRes] = await Promise.allSettled([
        progressApi.get(),
        plannerApi.listWeek(),
      ]);

      const now = new Date();
      const map = buildDayActivityMap({
        activities:
          progressRes.status === "fulfilled"
            ? progressRes.value.recentActivity
            : undefined,
        activityDates:
          progressRes.status === "fulfilled"
            ? progressRes.value.activityDates
            : undefined,
        tasks: weekRes.status === "fulfilled" ? weekRes.value.tasks : undefined,
        studyTimeByDate: latestUser.preferences?.studyTimeByDate,
        streakCompletedDates: latestUser.preferences?.streakCompletedDates ?? [
          activeDateKey,
        ],
        dailyGoalMinutes: latestUser.preferences?.dailyStudyGoalMinutes,
        todayKey: activeDateKey,
        strictDailyGoalForToday: true,
      });

      const summary = computeStreakSummary(map, now);

      window.dispatchEvent(new CustomEvent(STUDYWEB_STREAK_EXTENDED_EVENT));
      setCelebrationState({
        open: true,
        currentStreak: Math.max(1, summary.currentStreak),
        activeToday: true,
        weekDays: summary.weekDays,
        reason: "goal_completed",
      });
    },
    []
  );

  const flushStudyTime = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || !todayKey || flushingRef.current) return;
    const delta = unflushedSecondsRef.current;
    if (delta <= 0) return;

    flushingRef.current = true;
    unflushedSecondsRef.current = 0;

    try {
      const res = await progressApi.recordStudyTime({
        dateKey: todayKey,
        deltaSeconds: delta,
      });
      setUser(res.user);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            localSecondsStorageKey(activeUser.id, todayKey),
            String(res.studiedSeconds)
          );
        } catch {
          // Ignore storage write errors
        }
      }
      if (res.newlyCompleted) {
        await launchGoalCompletedCelebration(res.user, todayKey);
      }
    } catch {
      unflushedSecondsRef.current += delta;
    } finally {
      flushingRef.current = false;
    }
  }, [todayKey, setUser, launchGoalCompletedCelebration]);

  // Unlock Web Audio and refresh active interaction timestamp on user activity
  useEffect(() => {
    if (!userId) return;
    const onGesture = () => {
      lastInteractionAtRef.current = Date.now();
      primeStreakAudio();
    };
    const onPassiveMove = () => {
      lastInteractionAtRef.current = Date.now();
    };

    window.addEventListener("pointerdown", onGesture, { passive: true });
    window.addEventListener("keydown", onGesture, { passive: true });
    window.addEventListener("touchstart", onGesture, { passive: true });
    window.addEventListener("mousemove", onPassiveMove, { passive: true });
    window.addEventListener("scroll", onPassiveMove, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
      window.removeEventListener("touchstart", onGesture);
      window.removeEventListener("mousemove", onPassiveMove);
      window.removeEventListener("scroll", onPassiveMove);
    };
  }, [userId]);

  // Flush accumulated time when page goes backgrounded or unloads
  useEffect(() => {
    if (!userId || !todayKey) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        lastInteractionAtRef.current = Date.now();
      } else {
        void flushStudyTime();
      }
    };
    const onPageHide = () => {
      void flushStudyTime();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [userId, todayKey, flushStudyTime]);

  // 1-second active study timer across StudyWeb
  useEffect(() => {
    if (!userId || !todayKey) return;

    const timer = window.setInterval(() => {
      const currentKey = toLocalDateKey(new Date());
      if (currentKey && currentKey !== todayKey) {
        void flushStudyTime();
        setTodayKey(currentKey);
        setTodaySeconds(0);
        todaySecondsRef.current = 0;
        unflushedSecondsRef.current = 0;
        return;
      }

      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      if (Date.now() - lastInteractionAtRef.current > IDLE_THRESHOLD_MS) {
        return;
      }

      const nextSeconds = todaySecondsRef.current + 1;
      todaySecondsRef.current = nextSeconds;
      unflushedSecondsRef.current += 1;

      const latestUser = userRef.current;
      const doneList = latestUser?.preferences?.streakCompletedDates ?? [];
      const alreadyDone = doneList.includes(todayKey);
      const justCrossedGoal = !alreadyDone && nextSeconds >= goalSeconds;

      // Sync React context and localStorage every 10s (or right on goal completion)
      // so Dashboard/calendar consumers do not re-render and recompute every second.
      if (justCrossedGoal || nextSeconds % 10 === 0) {
        setTodaySeconds(nextSeconds);
        try {
          window.localStorage.setItem(
            localSecondsStorageKey(userId, todayKey),
            String(nextSeconds)
          );
        } catch {
          // Ignore storage write errors
        }
      }

      if (justCrossedGoal || unflushedSecondsRef.current >= AUTO_FLUSH_SECONDS) {
        void flushStudyTime();
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [userId, todayKey, goalSeconds, flushStudyTime]);

  const handleGoalUpdated = useCallback(
    async (nextUser: ApiUser, goalNewlyCompleted?: boolean) => {
      setUser(nextUser);
      if (goalNewlyCompleted && todayKey) {
        await launchGoalCompletedCelebration(nextUser, todayKey);
      } else {
        window.dispatchEvent(new CustomEvent(STUDYWEB_STREAK_EXTENDED_EVENT));
      }
    },
    [setUser, todayKey, launchGoalCompletedCelebration]
  );

  const openStreakPreview = useCallback(
    (options?: StreakPreviewOptions) => {
      primeStreakAudio();
      if (options?.weekDays && typeof options.currentStreak === "number") {
        setCelebrationState({
          open: true,
          currentStreak: options.currentStreak,
          activeToday: Boolean(options.activeToday),
          weekDays: options.weekDays,
          reason: options.reason ?? "preview",
        });
        return;
      }

      const fallbackDateKey = todayKey || toLocalDateKey(new Date()) || "";
      const activeUser = userRef.current;
      const map = buildDayActivityMap({
        studyTimeByDate: activeUser?.preferences?.studyTimeByDate,
        streakCompletedDates: activeUser?.preferences?.streakCompletedDates,
        dailyGoalMinutes: activeUser?.preferences?.dailyStudyGoalMinutes,
        todayKey: fallbackDateKey,
        strictDailyGoalForToday: true,
      });
      const computed = computeStreakSummary(map, new Date());
      setCelebrationState({
        open: true,
        currentStreak: options?.currentStreak ?? computed.currentStreak,
        activeToday: options?.activeToday ?? computed.activeToday,
        weekDays: options?.weekDays ?? computed.weekDays,
        reason: options?.reason ?? "preview",
      });
    },
    [todayKey]
  );

  const remainingSeconds = Math.max(0, goalSeconds - todaySeconds);
  const percentComplete = goalCompletedToday
    ? 100
    : Math.min(100, Math.round((todaySeconds / Math.max(1, goalSeconds)) * 100));

  const value = useMemo<StudyTimeContextValue>(
    () => ({
      todayKey,
      todaySeconds,
      goalMinutes,
      goalSeconds,
      goalCompletedToday,
      remainingSeconds,
      percentComplete,
      flushStudyTime,
      handleGoalUpdated,
      openStreakPreview,
    }),
    [
      todayKey,
      todaySeconds,
      goalMinutes,
      goalSeconds,
      goalCompletedToday,
      remainingSeconds,
      percentComplete,
      flushStudyTime,
      handleGoalUpdated,
      openStreakPreview,
    ]
  );

  return (
    <StudyTimeContext.Provider value={value}>
      {children}
      {celebrationState.open ? (
        <StreakCelebrationModal
          open={celebrationState.open}
          onClose={() =>
            setCelebrationState((prev) => ({ ...prev, open: false }))
          }
          currentStreak={celebrationState.currentStreak}
          activeToday={celebrationState.activeToday}
          weekDays={celebrationState.weekDays}
          dailyGoalMinutes={goalMinutes}
          studiedSecondsToday={todaySeconds}
          reason={celebrationState.reason}
        />
      ) : null}
    </StudyTimeContext.Provider>
  );
}

export function useStudyTime(): StudyTimeContextValue {
  const ctx = useContext(StudyTimeContext);
  if (!ctx) {
    return {
      todayKey: null,
      todaySeconds: 0,
      goalMinutes: 15,
      goalSeconds: 900,
      goalCompletedToday: false,
      remainingSeconds: 900,
      percentComplete: 0,
      flushStudyTime: async () => {},
      handleGoalUpdated: async () => {},
      openStreakPreview: () => {},
    };
  }
  return ctx;
}
