export type FocusMode = "focus" | "break";

export type FocusTimerStatus = "idle" | "running" | "paused" | "complete";

export type FocusPreset = {
  id: string;
  label: string;
  minutes: number;
  mode: FocusMode;
};

export const FOCUS_TIMER_MIN_MINUTES = 5;
export const FOCUS_TIMER_MAX_MINUTES = 90;
export const FOCUS_TIMER_STEP_MINUTES = 5;
export const FOCUS_TIMER_DEFAULT_MINUTES = 25;
export const BREAK_TIMER_DEFAULT_MINUTES = 5;
export const BREAK_TIMER_MAX_MINUTES = 30;

export const FOCUS_PRESETS: readonly FocusPreset[] = [
  { id: "sprint", label: "15m", minutes: 15, mode: "focus" },
  { id: "pomodoro", label: "25m", minutes: 25, mode: "focus" },
  { id: "deep", label: "45m", minutes: 45, mode: "focus" },
  { id: "flow", label: "60m", minutes: 60, mode: "focus" },
];

export const BREAK_PRESETS: readonly FocusPreset[] = [
  { id: "micro", label: "5m", minutes: 5, mode: "break" },
  { id: "short", label: "10m", minutes: 10, mode: "break" },
  { id: "reset", label: "15m", minutes: 15, mode: "break" },
  { id: "long", label: "20m", minutes: 20, mode: "break" },
];

export type FocusModeSlot = {
  durationMinutes: number;
  remainingSeconds: number;
  status: FocusTimerStatus;
  targetEndMs: number | null;
};

export type FocusTimerSnapshot = {
  mode: FocusMode;
  status: FocusTimerStatus;
  durationMinutes: number;
  remainingSeconds: number;
  targetEndMs: number | null;
  completedSessions: number;
  slots?: Record<FocusMode, FocusModeSlot>;
};

function createSlot(mode: FocusMode, durationMinutes?: number): FocusModeSlot {
  const defaultMins = mode === "break" ? BREAK_TIMER_DEFAULT_MINUTES : FOCUS_TIMER_DEFAULT_MINUTES;
  const max = getMaxMinutesForMode(mode);
  const mins = clampMinutes(durationMinutes ?? defaultMins, FOCUS_TIMER_MIN_MINUTES, max);
  return {
    durationMinutes: mins,
    remainingSeconds: mins * 60,
    status: "idle",
    targetEndMs: null,
  };
}

function buildSlots(snapshot: FocusTimerSnapshot): Record<FocusMode, FocusModeSlot> {
  const focusSlot = snapshot.slots?.focus ?? createSlot("focus");
  const breakSlot = snapshot.slots?.break ?? createSlot("break");
  const activeSlot: FocusModeSlot = {
    durationMinutes: snapshot.durationMinutes,
    remainingSeconds: snapshot.remainingSeconds,
    status: snapshot.status,
    targetEndMs: snapshot.targetEndMs,
  };
  return {
    focus: snapshot.mode === "focus" ? activeSlot : { ...focusSlot },
    break: snapshot.mode === "break" ? activeSlot : { ...breakSlot },
  };
}

export function clampMinutes(
  minutes: number,
  min = FOCUS_TIMER_MIN_MINUTES,
  max = FOCUS_TIMER_MAX_MINUTES
): number {
  if (!Number.isFinite(minutes)) return min;
  return Math.min(max, Math.max(min, Math.round(minutes)));
}

export function getMaxMinutesForMode(mode: FocusMode): number {
  return mode === "break" ? BREAK_TIMER_MAX_MINUTES : FOCUS_TIMER_MAX_MINUTES;
}

/**
 * Converts pointer coordinates (px, py) around center (cx, cy)
 * into clockwise degrees [0, 360) where 0 deg is 12 o'clock.
 */
export function angleFromPointer(
  cx: number,
  cy: number,
  px: number,
  py: number
): number {
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return 0;
  // atan2 gives radians CCW from +x axis; shift so -y (12 o'clock) is 0 deg clockwise.
  const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return ((rawDeg % 360) + 360) % 360;
}

/**
 * Maps a clockwise angle [0, 360) linearly onto [min, max] snapped to `step`.
 * Optional `previousMinutes` prevents accidental wrap-around jumps across 12 o'clock.
 */
export function minutesFromAngle(
  angleDeg: number,
  options?: {
    min?: number;
    max?: number;
    step?: number;
    previousMinutes?: number;
  }
): number {
  const min = options?.min ?? FOCUS_TIMER_MIN_MINUTES;
  const max = options?.max ?? FOCUS_TIMER_MAX_MINUTES;
  const step = Math.max(1, options?.step ?? FOCUS_TIMER_STEP_MINUTES);
  const normalized = ((angleDeg % 360) + 360) % 360;
  const ratio = normalized / 360;
  const rawValue = min + ratio * (max - min);
  let snapped = Math.round(rawValue / step) * step;

  // Treat values very close to 360 deg as max rather than wrapping to min
  if (normalized >= 352) {
    snapped = max;
  } else if (normalized <= 6 && (options?.previousMinutes ?? min) <= min + step * 2) {
    snapped = min;
  }

  let next = clampMinutes(snapped, min, max);

  // Prevent sudden teleport between max and min while scrubbing past 12 o'clock
  if (typeof options?.previousMinutes === "number") {
    const prev = options.previousMinutes;
    const span = max - min;
    if (span > 0) {
      if (prev >= max - step * 2 && next <= min + step * 2) {
        next = max;
      } else if (prev <= min + step * 2 && next >= max - step * 2) {
        next = min;
      }
    }
  }

  return next;
}

/**
 * Maps a duration in minutes onto clockwise angle [0, 360] for SVG arc rendering.
 * Minimum duration shows a visible starting arc (at least 18 deg) so the knob feels grounded.
 */
export function angleFromMinutes(
  minutes: number,
  min = FOCUS_TIMER_MIN_MINUTES,
  max = FOCUS_TIMER_MAX_MINUTES
): number {
  const safe = clampMinutes(minutes, min, max);
  const span = Math.max(1, max - min);
  const ratio = (safe - min) / span;
  return Number((ratio * 360).toFixed(2));
}

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Number((cx + radius * Math.cos(rad)).toFixed(3)),
    y: Number((cy + radius * Math.sin(rad)).toFixed(3)),
  };
}

export function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const clampedSweep = Math.min(359.9, Math.max(0, endAngleDeg - startAngleDeg));
  if (clampedSweep <= 0.1) return "";
  const start = polarToCartesian(cx, cy, radius, startAngleDeg);
  const end = polarToCartesian(cx, cy, radius, startAngleDeg + clampedSweep);
  const largeArcFlag = clampedSweep > 180 ? "1" : "0";
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

export function computeRingProgress(
  remainingSeconds: number,
  totalSeconds: number
): number {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 0;
  if (!Number.isFinite(remainingSeconds)) return 0;
  return Math.min(1, Math.max(0, remainingSeconds / totalSeconds));
}

export function formatFocusClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeEndTimeLabel(remainingSeconds: number, nowMs = Date.now()): string {
  const safeSecs = Math.max(0, Math.floor(remainingSeconds));
  const target = new Date(nowMs + safeSecs * 1000);
  const hours = target.getHours();
  const minutes = target.getMinutes();
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function createInitialFocusTimer(
  mode: FocusMode = "focus",
  durationMinutes?: number,
  completedSessions = 0
): FocusTimerSnapshot {
  const focusSlot = createSlot("focus", mode === "focus" ? durationMinutes : undefined);
  const breakSlot = createSlot("break", mode === "break" ? durationMinutes : undefined);
  const active = mode === "break" ? breakSlot : focusSlot;
  return {
    mode,
    status: active.status,
    durationMinutes: active.durationMinutes,
    remainingSeconds: active.remainingSeconds,
    targetEndMs: null,
    completedSessions: Math.max(0, Math.floor(completedSessions)),
    slots: {
      focus: focusSlot,
      break: breakSlot,
    },
  };
}

export function setFocusDuration(
  snapshot: FocusTimerSnapshot,
  nextMinutes: number
): FocusTimerSnapshot {
  if (snapshot.status === "running") return snapshot;
  const max = getMaxMinutesForMode(snapshot.mode);
  const clamped = clampMinutes(nextMinutes, FOCUS_TIMER_MIN_MINUTES, max);
  const slots = buildSlots(snapshot);
  slots[snapshot.mode] = {
    durationMinutes: clamped,
    remainingSeconds: clamped * 60,
    status: "idle",
    targetEndMs: null,
  };
  return {
    ...snapshot,
    status: "idle",
    durationMinutes: clamped,
    remainingSeconds: clamped * 60,
    targetEndMs: null,
    slots,
  };
}

export function startFocusTimer(
  snapshot: FocusTimerSnapshot,
  nowMs = Date.now()
): FocusTimerSnapshot {
  const secs =
    snapshot.status === "paused" && snapshot.remainingSeconds > 0
      ? snapshot.remainingSeconds
      : snapshot.durationMinutes * 60;
  const targetEndMs = nowMs + secs * 1000;
  const slots = buildSlots(snapshot);
  slots[snapshot.mode] = {
    durationMinutes: snapshot.durationMinutes,
    remainingSeconds: secs,
    status: "running",
    targetEndMs,
  };
  return {
    ...snapshot,
    status: "running",
    remainingSeconds: secs,
    targetEndMs,
    slots,
  };
}

export function pauseFocusTimer(
  snapshot: FocusTimerSnapshot,
  nowMs = Date.now()
): FocusTimerSnapshot {
  if (snapshot.status !== "running") return snapshot;
  const remaining =
    snapshot.targetEndMs !== null
      ? Math.max(0, Math.ceil((snapshot.targetEndMs - nowMs) / 1000))
      : snapshot.remainingSeconds;
  const nextStatus: FocusTimerStatus = remaining <= 0 ? "complete" : "paused";
  const nextCompleted =
    nextStatus === "complete" && snapshot.mode === "focus"
      ? snapshot.completedSessions + 1
      : snapshot.completedSessions;
  const slots = buildSlots(snapshot);
  slots[snapshot.mode] = {
    durationMinutes: snapshot.durationMinutes,
    remainingSeconds: remaining,
    status: nextStatus,
    targetEndMs: null,
  };
  return {
    ...snapshot,
    status: nextStatus,
    remainingSeconds: remaining,
    targetEndMs: null,
    completedSessions: nextCompleted,
    slots,
  };
}

export function tickFocusTimer(
  snapshot: FocusTimerSnapshot,
  nowMs = Date.now()
): { next: FocusTimerSnapshot; justCompleted: boolean } {
  if (snapshot.status !== "running" || snapshot.targetEndMs === null) {
    return { next: snapshot, justCompleted: false };
  }
  const remaining = Math.max(0, Math.ceil((snapshot.targetEndMs - nowMs) / 1000));
  const slots = buildSlots(snapshot);
  if (remaining <= 0) {
    slots[snapshot.mode] = {
      durationMinutes: snapshot.durationMinutes,
      remainingSeconds: 0,
      status: "complete",
      targetEndMs: null,
    };
    return {
      next: {
        ...snapshot,
        status: "complete",
        remainingSeconds: 0,
        targetEndMs: null,
        completedSessions:
          snapshot.mode === "focus"
            ? snapshot.completedSessions + 1
            : snapshot.completedSessions,
        slots,
      },
      justCompleted: true,
    };
  }
  slots[snapshot.mode] = {
    durationMinutes: snapshot.durationMinutes,
    remainingSeconds: remaining,
    status: "running",
    targetEndMs: snapshot.targetEndMs,
  };
  return {
    next: {
      ...snapshot,
      remainingSeconds: remaining,
      slots,
    },
    justCompleted: false,
  };
}

export function resetFocusTimer(snapshot: FocusTimerSnapshot): FocusTimerSnapshot {
  const slots = buildSlots(snapshot);
  slots[snapshot.mode] = {
    durationMinutes: snapshot.durationMinutes,
    remainingSeconds: snapshot.durationMinutes * 60,
    status: "idle",
    targetEndMs: null,
  };
  return {
    ...snapshot,
    status: "idle",
    remainingSeconds: snapshot.durationMinutes * 60,
    targetEndMs: null,
    slots,
  };
}

/**
 * Switches between Focus and Break tabs while keeping each tab's saved duration,
 * status, and remaining seconds intact. If the active timer is running when switching
 * tabs, it auto-pauses cleanly at its exact remaining second so nothing is lost.
 */
export function switchFocusMode(
  snapshot: FocusTimerSnapshot,
  nextMode: FocusMode,
  nowMs = Date.now()
): FocusTimerSnapshot {
  if (snapshot.mode === nextMode) return snapshot;

  const settledCurrent =
    snapshot.status === "running" ? pauseFocusTimer(snapshot, nowMs) : snapshot;
  const slots = buildSlots(settledCurrent);
  const destination = slots[nextMode];

  return {
    mode: nextMode,
    status: destination.status,
    durationMinutes: destination.durationMinutes,
    remainingSeconds: destination.remainingSeconds,
    targetEndMs: destination.targetEndMs,
    completedSessions: settledCurrent.completedSessions,
    slots,
  };
}

function sanitizeSlot(mode: FocusMode, raw: unknown, nowMs: number): {
  slot: FocusModeSlot;
  completedWhileAway: boolean;
} {
  const fallback = createSlot(mode);
  if (!raw || typeof raw !== "object") {
    return { slot: fallback, completedWhileAway: false };
  }
  const obj = raw as Partial<FocusModeSlot>;
  const max = getMaxMinutesForMode(mode);
  const durationMinutes =
    typeof obj.durationMinutes === "number"
      ? clampMinutes(obj.durationMinutes, FOCUS_TIMER_MIN_MINUTES, max)
      : fallback.durationMinutes;
  const totalSeconds = durationMinutes * 60;

  if (obj.status === "running" && typeof obj.targetEndMs === "number") {
    const remaining = Math.max(0, Math.ceil((obj.targetEndMs - nowMs) / 1000));
    if (remaining > 0) {
      return {
        slot: {
          durationMinutes,
          remainingSeconds: remaining,
          status: "running",
          targetEndMs: obj.targetEndMs,
        },
        completedWhileAway: false,
      };
    }
    return {
      slot: {
        durationMinutes,
        remainingSeconds: 0,
        status: "complete",
        targetEndMs: null,
      },
      completedWhileAway: true,
    };
  }

  if (
    obj.status === "paused" &&
    typeof obj.remainingSeconds === "number" &&
    obj.remainingSeconds > 0
  ) {
    return {
      slot: {
        durationMinutes,
        remainingSeconds: Math.min(totalSeconds, Math.round(obj.remainingSeconds)),
        status: "paused",
        targetEndMs: null,
      },
      completedWhileAway: false,
    };
  }

  if (obj.status === "complete") {
    return {
      slot: {
        durationMinutes,
        remainingSeconds: 0,
        status: "complete",
        targetEndMs: null,
      },
      completedWhileAway: false,
    };
  }

  return {
    slot: {
      durationMinutes,
      remainingSeconds: totalSeconds,
      status: "idle",
      targetEndMs: null,
    },
    completedWhileAway: false,
  };
}

/**
 * Restores persisted focus & break state from localStorage safely, catching up elapsed time
 * if a countdown finished while away.
 */
export function reconcilePersistedFocusTimer(
  raw: unknown,
  nowMs = Date.now()
): { snapshot: FocusTimerSnapshot; completedFocusWhileAway: boolean } {
  if (!raw || typeof raw !== "object") {
    return { snapshot: createInitialFocusTimer(), completedFocusWhileAway: false };
  }

  const parsed = raw as Partial<FocusTimerSnapshot>;
  const mode: FocusMode = parsed.mode === "break" ? "break" : "focus";
  const baseCompleted =
    typeof parsed.completedSessions === "number" && Number.isFinite(parsed.completedSessions)
      ? Math.max(0, Math.floor(parsed.completedSessions))
      : 0;

  const rawSlots = parsed.slots && typeof parsed.slots === "object" ? parsed.slots : undefined;
  const focusSource =
    mode === "focus"
      ? {
          durationMinutes: parsed.durationMinutes ?? rawSlots?.focus?.durationMinutes,
          remainingSeconds: parsed.remainingSeconds ?? rawSlots?.focus?.remainingSeconds,
          status: parsed.status ?? rawSlots?.focus?.status,
          targetEndMs: parsed.targetEndMs ?? rawSlots?.focus?.targetEndMs,
        }
      : rawSlots?.focus;
  const breakSource =
    mode === "break"
      ? {
          durationMinutes: parsed.durationMinutes ?? rawSlots?.break?.durationMinutes,
          remainingSeconds: parsed.remainingSeconds ?? rawSlots?.break?.remainingSeconds,
          status: parsed.status ?? rawSlots?.break?.status,
          targetEndMs: parsed.targetEndMs ?? rawSlots?.break?.targetEndMs,
        }
      : rawSlots?.break;

  const focusRes = sanitizeSlot("focus", focusSource, nowMs);
  const breakRes = sanitizeSlot("break", breakSource, nowMs);

  const completedFocusWhileAway = focusRes.completedWhileAway;
  const completedSessions = completedFocusWhileAway ? baseCompleted + 1 : baseCompleted;
  const active = mode === "break" ? breakRes.slot : focusRes.slot;

  return {
    snapshot: {
      mode,
      status: active.status,
      durationMinutes: active.durationMinutes,
      remainingSeconds: active.remainingSeconds,
      targetEndMs: active.targetEndMs,
      completedSessions,
      slots: {
        focus: focusRes.slot,
        break: breakRes.slot,
      },
    },
    completedFocusWhileAway,
  };
}
