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
  reconcilePersistedFocusTimer,
  resetFocusTimer,
  setFocusDuration,
  startFocusTimer,
  switchFocusMode,
  tickFocusTimer,
  type FocusMode,
  type FocusTimerSnapshot,
} from "@/lib/phase3-flow";
import { playFocusCompleteSound } from "@/lib/phase3-sound";

const STORAGE_KEY = "studyweb_focus_timer_v1";

type FocusTimerContextValue = {
  timer: FocusTimerSnapshot;
  setDuration: (minutes: number) => void;
  start: () => void;
  pause: () => void;
  toggleRun: () => void;
  reset: () => void;
  switchMode: (mode: FocusMode) => void;
};

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function loadPersistedTimer(): {
  snapshot: FocusTimerSnapshot;
  completedFocusWhileAway: boolean;
} {
  if (typeof window === "undefined") {
    return { snapshot: createInitialFocusTimer(), completedFocusWhileAway: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { snapshot: createInitialFocusTimer(), completedFocusWhileAway: false };
    }
    return reconcilePersistedFocusTimer(JSON.parse(raw), Date.now());
  } catch {
    return { snapshot: createInitialFocusTimer(), completedFocusWhileAway: false };
  }
}

export function FocusTimerProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useNotifications();
  const { flushStudyTime } = useStudyTime();
  const [timer, setTimer] = useState<FocusTimerSnapshot>(() =>
    createInitialFocusTimer()
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const restored = loadPersistedTimer();
    setTimer(restored.snapshot);
    setHydrated(true);
    if (restored.completedFocusWhileAway) {
      void flushStudyTime();
    }
  }, [flushStudyTime]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage write errors
    }
  }, [timer, hydrated]);

  // Catch up elapsed time accurately when returning from other browser tabs or apps,
  // and sync state across multiple open tabs via storage events.
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;

    const catchUpVisible = () => {
      if (document.visibilityState === "visible") {
        setTimer((prev) => tickFocusTimer(prev, Date.now()).next);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        const restored = loadPersistedTimer();
        setTimer(restored.snapshot);
      }
    };

    document.addEventListener("visibilitychange", catchUpVisible);
    window.addEventListener("focus", catchUpVisible);
    window.addEventListener("storage", handleStorage);
    return () => {
      document.removeEventListener("visibilitychange", catchUpVisible);
      window.removeEventListener("focus", catchUpVisible);
      window.removeEventListener("storage", handleStorage);
    };
  }, [hydrated]);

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
    setTimer((prev) => switchFocusMode(prev, mode, Date.now()));
  }, []);

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      timer,
      setDuration,
      start,
      pause,
      toggleRun,
      reset,
      switchMode,
    }),
    [timer, setDuration, start, pause, toggleRun, reset, switchMode]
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
