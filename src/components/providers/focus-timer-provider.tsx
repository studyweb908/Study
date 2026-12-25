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
import { useNotifications } from "@/components/providers/notification-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import {
  createInitialFocusTimer,
  pauseFocusTimer,
  resetFocusTimer,
  setFocusDuration,
  startFocusTimer,
  switchFocusMode,
  tickFocusTimer,
  type FocusMode,
  type FocusTimerSnapshot,
  type QuickDockMode,
} from "@/lib/phase3-flow";
import { playDockMorphSound, playFocusCompleteSound } from "@/lib/phase3-sound";

const STORAGE_KEY = "studyweb_focus_timer_v1";

type FocusTimerContextValue = {
  timer: FocusTimerSnapshot;
  dockMode: QuickDockMode;
  setDockMode: (next: QuickDockMode, playSound?: boolean) => void;
  setDuration: (minutes: number) => void;
  start: () => void;
  pause: () => void;
  toggleRun: () => void;
  reset: () => void;
  switchMode: (mode: FocusMode) => void;
};

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function loadPersistedTimer(): FocusTimerSnapshot {
  if (typeof window === "undefined") return createInitialFocusTimer();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialFocusTimer();
    const parsed = JSON.parse(raw) as Partial<FocusTimerSnapshot>;
    const mode: FocusMode = parsed.mode === "break" ? "break" : "focus";
    const base = createInitialFocusTimer(
      mode,
      typeof parsed.durationMinutes === "number" ? parsed.durationMinutes : undefined,
      typeof parsed.completedSessions === "number" ? parsed.completedSessions : 0
    );
    if (parsed.status === "running" && typeof parsed.targetEndMs === "number") {
      const remaining = Math.max(0, Math.ceil((parsed.targetEndMs - Date.now()) / 1000));
      if (remaining > 0) {
        return {
          ...base,
          status: "running",
          remainingSeconds: remaining,
          targetEndMs: parsed.targetEndMs,
        };
      }
      return {
        ...base,
        status: "idle",
        remainingSeconds: base.durationMinutes * 60,
        targetEndMs: null,
      };
    }
    if (
      parsed.status === "paused" &&
      typeof parsed.remainingSeconds === "number" &&
      parsed.remainingSeconds > 0
    ) {
      return {
        ...base,
        status: "paused",
        remainingSeconds: Math.min(base.durationMinutes * 60, Math.round(parsed.remainingSeconds)),
        targetEndMs: null,
      };
    }
    return base;
  } catch {
    return createInitialFocusTimer();
  }
}

export function FocusTimerProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useNotifications();
  const { flushStudyTime } = useStudyTime();
  const [timer, setTimer] = useState<FocusTimerSnapshot>(() =>
    createInitialFocusTimer()
  );
  const [dockMode, setDockModeState] = useState<QuickDockMode>("collapsed");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setTimer(loadPersistedTimer());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage write errors
    }
  }, [timer, hydrated]);

  useEffect(() => {
    if (timer.status !== "running") return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        const { next } = tickFocusTimer(prev, Date.now());
        return next;
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  const prevStatusRef = useRef(timer.status);
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = timer.status;
    if (prevStatus === "running" && timer.status === "complete") {
      void playFocusCompleteSound();
      void flushStudyTime();
      notify({
        action:
          timer.mode === "focus"
            ? `${timer.durationMinutes}-minute focus session complete`
            : "Break complete — ready to focus",
        subject:
          timer.mode === "focus"
            ? "Great flow! Take a short breather or start another block."
            : "Jump back into your next study block whenever you are ready.",
        kind: "reminder",
        href: "/planner",
        ctaLabel: "Open planner",
      });
    }
  }, [timer.status, timer.mode, timer.durationMinutes, notify, flushStudyTime]);

  const setDockMode = useCallback((next: QuickDockMode, shouldPlaySound = true) => {
    setDockModeState((prev) => {
      if (prev === next) return prev;
      if (shouldPlaySound) {
        void playDockMorphSound(next !== "collapsed");
      }
      return next;
    });
  }, []);

  const setDuration = useCallback((minutes: number) => {
    setTimer((prev) => setFocusDuration(prev, minutes));
  }, []);

  const start = useCallback(() => {
    setTimer((prev) => startFocusTimer(prev, Date.now()));
  }, []);

  const pause = useCallback(() => {
    setTimer((prev) => pauseFocusTimer(prev, Date.now()));
  }, []);

  const toggleRun = useCallback(() => {
    setTimer((prev) =>
      prev.status === "running"
        ? pauseFocusTimer(prev, Date.now())
        : startFocusTimer(prev, Date.now())
    );
  }, []);

  const reset = useCallback(() => {
    setTimer((prev) => resetFocusTimer(prev));
  }, []);

  const switchMode = useCallback((mode: FocusMode) => {
    setTimer((prev) => switchFocusMode(prev, mode));
  }, []);

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      timer,
      dockMode,
      setDockMode,
      setDuration,
      start,
      pause,
      toggleRun,
      reset,
      switchMode,
    }),
    [timer, dockMode, setDockMode, setDuration, start, pause, toggleRun, reset, switchMode]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer(): FocusTimerContextValue {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    return {
      timer: createInitialFocusTimer(),
      dockMode: "collapsed",
      setDockMode: () => {},
      setDuration: () => {},
      start: () => {},
      pause: () => {},
      toggleRun: () => {},
      reset: () => {},
      switchMode: () => {},
    };
  }
  return ctx;
}
