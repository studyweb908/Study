import type { Transition } from "framer-motion";

/**
 * Single unified motion specification for the entire StudyWeb app:
 * - Fast, physical springs without bounce for anything fingers touch (~300ms small, ~500ms sheets)
 * - Immediate 0.97 press response on pointer down (not on release)
 * - GPU-only transforms and opacity
 */
export const MOTION_FEEL = {
  /** Small controls: tabs, hearts, chips, segmented pills (~300ms settle, minimal overshoot) */
  springSnappy: {
    type: "spring",
    visualDuration: 0.3,
    bounce: 0.06,
  } satisfies Transition,

  /** Large transitions: sheets, stack recede, shared photo morph (~500ms settle) */
  springSheet: {
    type: "spring",
    visualDuration: 0.48,
    bounce: 0.04,
  } satisfies Transition,

  /** Immediate button press shrink */
  pressScale: 0.97,

  /** Skeleton crossfade & anti-flash delay */
  skeletonDelayMs: 200,
  skeletonCrossfadeSec: 0.2,
  skeletonStaggerSec: 0.05,

  /** 3D photo velocity tilt cap (degrees) */
  maxTiltDeg: 12,

  /** Hold-to-confirm target duration (ms) */
  holdConfirmMs: 1000,
} as const;

/**
 * Returns a calm instant/short opacity fade transition when reduced motion is enabled.
 */
export function getFeelTransition(
  prefersReduced: boolean | null | undefined,
  variant: "snappy" | "sheet" | "fade" = "snappy"
): Transition {
  if (prefersReduced) {
    return { duration: 0.14, ease: "easeOut" };
  }
  if (variant === "sheet") return MOTION_FEEL.springSheet;
  if (variant === "fade") return { duration: MOTION_FEEL.skeletonCrossfadeSec, ease: [0.22, 1, 0.36, 1] };
  return MOTION_FEEL.springSnappy;
}
