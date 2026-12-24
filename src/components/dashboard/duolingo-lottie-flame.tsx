"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { AnimationItem } from "lottie-web";
import {
  DUO_LOTTIE_COIL_START_FRAME,
  DUO_LOTTIE_HIDE_OLD_NUMBER_FRAME,
  DUO_LOTTIE_SETTLED_FRAME,
  DUO_LOTTIE_SLAM_FRAME,
  buildDuolingoFlameLottieData,
} from "@/lib/duolingo-flame-lottie";

type DuolingoLottieFlameProps = {
  /** Incrementing key to cleanly replay the ignition sequence from frame 0. */
  sequenceKey: number;
  /** When true, plays dormant-only flame or settles at the glowing end pose. */
  dormantOnly?: boolean;
  onCoilStart?: () => void;
  onHideOldNumber?: () => void;
  onSlamImpact?: () => void;
  onSettled?: () => void;
  className?: string;
};

/**
 * Renders the 60-FPS Bezier-morphed Duolingo flame via `lottie-web` SVG renderer
 * and synchronizes UI milestones cleanly to exact rendered Lottie frames.
 */
export function DuolingoLottieFlame({
  sequenceKey,
  dormantOnly = false,
  onCoilStart,
  onHideOldNumber,
  onSlamImpact,
  onSettled,
  className,
}: DuolingoLottieFlameProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);

  const callbacksRef = useRef({
    onCoilStart,
    onHideOldNumber,
    onSlamImpact,
    onSettled,
  });

  useEffect(() => {
    callbacksRef.current = {
      onCoilStart,
      onHideOldNumber,
      onSlamImpact,
      onSettled,
    };
  }, [onCoilStart, onHideOldNumber, onSlamImpact, onSettled]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let anim: AnimationItem | null = null;

    const fired = {
      coil: false,
      hideOld: false,
      slam: false,
      settled: false,
    };

    async function mountAnimation() {
      const lottieModule = await import("lottie-web");
      const lottie = lottieModule.default || lottieModule;
      if (cancelled || !containerRef.current) return;

      containerRef.current.innerHTML = "";
      const animationData = buildDuolingoFlameLottieData({ dormantOnly });

      anim = lottie.loadAnimation({
        container: containerRef.current,
        renderer: "svg",
        loop: false,
        autoplay: false,
        animationData,
      });
      animRef.current = anim;

      if (dormantOnly) {
        anim.goToAndStop(0, true);
        callbacksRef.current.onCoilStart?.();
        callbacksRef.current.onHideOldNumber?.();
        callbacksRef.current.onSlamImpact?.();
        callbacksRef.current.onSettled?.();
        return;
      }

      if (prefersReduced) {
        anim.goToAndStop(DUO_LOTTIE_SETTLED_FRAME, true);
        callbacksRef.current.onCoilStart?.();
        callbacksRef.current.onHideOldNumber?.();
        callbacksRef.current.onSlamImpact?.();
        callbacksRef.current.onSettled?.();
        return;
      }

      const handleEnterFrame = (e: { currentTime?: number }) => {
        const frame = e.currentTime ?? 0;
        if (!fired.coil && frame >= DUO_LOTTIE_COIL_START_FRAME) {
          fired.coil = true;
          callbacksRef.current.onCoilStart?.();
        }
        if (!fired.hideOld && frame >= DUO_LOTTIE_HIDE_OLD_NUMBER_FRAME) {
          fired.hideOld = true;
          callbacksRef.current.onHideOldNumber?.();
        }
        if (!fired.slam && frame >= DUO_LOTTIE_SLAM_FRAME) {
          fired.slam = true;
          callbacksRef.current.onSlamImpact?.();
        }
        if (!fired.settled && frame >= DUO_LOTTIE_SETTLED_FRAME) {
          fired.settled = true;
          callbacksRef.current.onSettled?.();
        }
      };

      const handleComplete = () => {
        if (!fired.coil) {
          fired.coil = true;
          callbacksRef.current.onCoilStart?.();
        }
        if (!fired.hideOld) {
          fired.hideOld = true;
          callbacksRef.current.onHideOldNumber?.();
        }
        if (!fired.slam) {
          fired.slam = true;
          callbacksRef.current.onSlamImpact?.();
        }
        if (!fired.settled) {
          fired.settled = true;
          callbacksRef.current.onSettled?.();
        }
      };

      anim.addEventListener("enterFrame", handleEnterFrame);
      anim.addEventListener("complete", handleComplete);
      anim.goToAndPlay(0, true);
    }

    void mountAnimation();

    return () => {
      cancelled = true;
      if (anim) {
        anim.destroy();
      }
      animRef.current = null;
    };
  }, [sequenceKey, dormantOnly, prefersReduced]);

  return (
    <div
      ref={containerRef}
      data-testid="duolingo-lottie-flame"
      className={className}
      aria-hidden="true"
    />
  );
}
