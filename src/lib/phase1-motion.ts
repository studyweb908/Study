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
