export type CardDragEvaluation = {
  offsetX: number;
  tiltDeg: number;
  progress: number;
  side: "left" | "right" | "neutral";
  leftOpacity: number;
  rightOpacity: number;
  nextCardScale: number;
  nextCardLiftY: number;
  nextCardOpacity: number;
};

export type SwipeDirection = "left" | "right";

export type SwipeCommitDecision = SwipeDirection | null;

export type FlameVitalityTier = "dormant" | "kindled" | "blazing" | "radiant";

export type FlameVitalityProfile = {
  tier: FlameVitalityTier;
  coreOpacity: number;
  haloOpacity: number;
  emberCount: number;
  pulseScale: number;
  durationSec: number;
};

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function evaluateCardDrag(
  offsetX: number,
  thresholdPx = 116,
  deadzonePx = 12
): CardDragEvaluation {
  const safeThreshold = Math.max(24, thresholdPx);
  const absX = Math.abs(offsetX);

  if (absX <= deadzonePx) {
    return {
      offsetX,
      tiltDeg: 0,
      progress: 0,
      side: "neutral",
      leftOpacity: 0,
      rightOpacity: 0,
      nextCardScale: 0.945,
      nextCardLiftY: 12,
      nextCardOpacity: 0.78,
    };
  }

  const effective = absX - deadzonePx;
  const span = Math.max(1, safeThreshold - deadzonePx);
  const progress = clamp(effective / span, 0, 1);
  const side: "left" | "right" = offsetX >= 0 ? "right" : "left";
  const tiltDeg = clamp((offsetX / safeThreshold) * 11, -13, 13);

  return {
    offsetX,
    tiltDeg,
    progress,
    side,
    leftOpacity: side === "left" ? progress : 0,
    rightOpacity: side === "right" ? progress : 0,
    nextCardScale: 0.945 + progress * 0.055,
    nextCardLiftY: 12 - progress * 12,
    nextCardOpacity: 0.78 + progress * 0.22,
  };
}

export function resolveSwipeCommit(
  offsetX: number,
  velocityX: number,
  thresholdPx = 116,
  flickVelocityPxPerSec = 520
): SwipeCommitDecision {
  if (offsetX >= thresholdPx || (offsetX > 36 && velocityX >= flickVelocityPxPerSec)) {
    return "right";
  }
  if (offsetX <= -thresholdPx || (offsetX < -36 && velocityX <= -flickVelocityPxPerSec)) {
    return "left";
  }
  return null;
}

export function computeCounterFlipDirection(previous: number, next: number): 1 | -1 {
  if (next < previous) return -1;
  return 1;
}

export function splitCounterDigits(value: number, minDigits = 1): string[] {
  const safe = Math.max(0, Math.round(value));
  const padded = String(safe).padStart(Math.max(1, minDigits), "0");
  return padded.split("");
}

export function computeHoldProgress(elapsedMs: number, durationMs = 560): number {
  if (durationMs <= 0) return elapsedMs > 0 ? 1 : 0;
  return clamp(elapsedMs / durationMs, 0, 1);
}

export function resolveHoldCommitStatus(
  current: "Pending" | "In Progress" | "Done"
): "Pending" | "Done" {
  return current === "Done" ? "Pending" : "Done";
}

export function computeFlameVitality(
  streakCount: number,
  activeToday: boolean
): FlameVitalityProfile {
  if (!activeToday || streakCount <= 0) {
    return {
      tier: "dormant",
      coreOpacity: 0.55,
      haloOpacity: 0.14,
      emberCount: 0,
      pulseScale: 1.02,
      durationSec: 4.2,
    };
  }
  if (streakCount >= 14) {
    return {
      tier: "radiant",
      coreOpacity: 1,
      haloOpacity: 0.55,
      emberCount: 4,
      pulseScale: 1.08,
      durationSec: 2.3,
    };
  }
  if (streakCount >= 4) {
    return {
      tier: "blazing",
      coreOpacity: 0.94,
      haloOpacity: 0.42,
      emberCount: 3,
      pulseScale: 1.06,
      durationSec: 2.6,
    };
  }
  return {
    tier: "kindled",
    coreOpacity: 0.88,
    haloOpacity: 0.3,
    emberCount: 2,
    pulseScale: 1.045,
    durationSec: 2.9,
  };
}

export type DiffRollToken = {
  char: string;
  isDigit: boolean;
  changed: boolean;
  slotKey: string;
  direction: 1 | -1;
};

/**
 * Splits two formatted strings or numbers (e.g. "$19" -> "$15", "₹299" -> "₹2,499")
 * aligning character places from right to left so ONLY digits that actually changed
 * trigger a roll transition while unchanged digits and currency markers hold steady.
 */
export function computeDiffRollTokens(
  previous: string | number,
  next: string | number
): DiffRollToken[] {
  const prevStr = String(previous);
  const nextStr = String(next);
  const prevNumeric = Number(prevStr.replace(/[^0-9.-]/g, ""));
  const nextNumeric = Number(nextStr.replace(/[^0-9.-]/g, ""));
  const direction: 1 | -1 =
    Number.isFinite(prevNumeric) && Number.isFinite(nextNumeric) && nextNumeric < prevNumeric
      ? -1
      : 1;

  const len = nextStr.length;
  return nextStr.split("").map((char, idx) => {
    const fromRight = len - 1 - idx;
    const prevIdx = prevStr.length - 1 - fromRight;
    const prevChar = prevIdx >= 0 ? prevStr[prevIdx] : undefined;
    const isDigit = char >= "0" && char <= "9";
    const changed = prevChar !== char;
    return {
      char,
      isDigit,
      changed: isDigit ? changed : false,
      slotKey: `pos-${fromRight}`,
      direction,
    };
  });
}

export type VelocityTiltSample = {
  rotateX: number;
  rotateY: number;
  followX: number;
  followY: number;
  glareX: number;
  glareY: number;
};

/**
 * Maps instantaneous pointer/finger velocity (px/sec) into 3D perspective tilt angles
 * (capped strictly at 12deg), subtle positional follow (<= 6px), and specular highlight
 * coordinates.
 */
export function clampVelocityTilt(
  vxPxPerSec: number,
  vyPxPerSec: number,
  maxDeg = 12
): VelocityTiltSample {
  const limit = Math.min(12, Math.max(2, maxDeg));
  const rotateY = clamp(vxPxPerSec / 110, -limit, limit) || 0;
  const rotateX = clamp(-vyPxPerSec / 110, -limit, limit) || 0;
  const followX = clamp(vxPxPerSec / 260, -6, 6) || 0;
  const followY = clamp(vyPxPerSec / 260, -6, 6) || 0;
  const glareX = clamp(50 + (rotateY / limit) * 28, 16, 84);
  const glareY = clamp(50 - (rotateX / limit) * 28, 16, 84);
  return { rotateX, rotateY, followX, followY, glareX, glareY };
}

export function findClosestDetentIndex(
  scrollLeft: number,
  clientWidth: number,
  itemCenters: number[]
): number {
  if (itemCenters.length === 0) return 0;
  const containerCenter = scrollLeft + clientWidth / 2;
  let bestIndex = 0;
  let minDistance = Infinity;
  for (let i = 0; i < itemCenters.length; i += 1) {
    const d = Math.abs(containerCenter - itemCenters[i]);
    if (d < minDistance) {
      minDistance = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

let sharedHapticAudioCtx: AudioContext | null = null;

/**
 * Fires a gentle mobile vibration pulse + subtle tactile tick (Web Audio) when
 * user interaction triggers a detent snap or haptic checkpoint.
 */
export function triggerLightHaptic(durationMs = 8): void {
  if (typeof window === "undefined") return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
  } catch {
    // ignore media query errors
  }

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore vibration permission blocks
  }

  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    if (!sharedHapticAudioCtx) {
      sharedHapticAudioCtx = new AudioCtor();
    }
    if (sharedHapticAudioCtx.state === "suspended") {
      void sharedHapticAudioCtx.resume().catch(() => {});
    }
    const now = sharedHapticAudioCtx.currentTime;
    const osc = sharedHapticAudioCtx.createOscillator();
    const gain = sharedHapticAudioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.018);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    osc.connect(gain);
    gain.connect(sharedHapticAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.024);
  } catch {
    // audio optional
  }
}

