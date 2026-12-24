"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export const DUO_FRAME_COUNT = 30;
export const DUO_FRAME_FPS = 24;
export const DUO_FRAME_COIL_INDEX = 2; // frame-03: swirl melt & audio onset (~83ms)
export const DUO_FRAME_HIDE_OLD_INDEX = 16; // frame-17: old numeral wipes out (~667ms)
export const DUO_FRAME_SLAM_INDEX = 17; // frame-18: slam impact & new numeral pop (~708ms)
export const DUO_FRAME_SETTLED_INDEX = 27; // frame-28: embers resolve (~1125ms)

const FRAME_WIDTH = 680;
const FRAME_HEIGHT = 536;
const FRAME_DURATION_MS = 1000 / DUO_FRAME_FPS;

export function getDuolingoFrameUrl(zeroBasedIndex: number): string {
  const clamped = Math.max(0, Math.min(DUO_FRAME_COUNT - 1, zeroBasedIndex));
  const padded = String(clamped + 1).padStart(2, "0");
  return `/assets/streak-frames/frame-${padded}.png`;
}

// Module-level decoded Image cache so all 30 frames render instantaneously with zero flicker
const framePromiseCache = new Map<number, Promise<HTMLImageElement | null>>();
const decodedFrameCache = new Map<number, HTMLImageElement>();

function loadDecodedFrame(index: number): Promise<HTMLImageElement | null> {
  const cached = decodedFrameCache.get(index);
  if (cached) return Promise.resolve(cached);

  const pending = framePromiseCache.get(index);
  if (pending) return pending;

  if (typeof window === "undefined") return Promise.resolve(null);

  const url = getDuolingoFrameUrl(index);
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Image is already loaded cleanly even if decode rejects
      }
      decodedFrameCache.set(index, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

  framePromiseCache.set(index, promise);
  return promise;
}

/**
 * Warms all 30 Duolingo PNG frames into decoded browser memory before opening the modal
 * so playback runs at full 24-fps smoothness on the very first trigger.
 */
export function preloadDuolingoStreakFrames(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return Promise.all(
    Array.from({ length: DUO_FRAME_COUNT }, (_, idx) => loadDecodedFrame(idx))
  ).then(() => undefined);
}

type DuolingoPngFlameProps = {
  /** Incremented each time the animation should replay from dormant -> settled. */
  sequenceKey: number;
  /** Freeze at dormant grey frame when streak is inactive without celebration. */
  dormantOnly?: boolean;
  onCoilStart?: () => void;
  onHideOldNumber?: () => void;
  onSlamImpact?: () => void;
  onSettled?: () => void;
  className?: string;
};

/**
 * Direct pixel-faithful 30-frame PNG sequence player extracted from Duolingo's streak ignition.
 * Blits pre-decoded RGBA PNG frames onto a high-DPI canvas synced with `requestAnimationFrame`
 * so the flame silhouette, sparks, and audio cues align frame-for-frame.
 */
export function DuolingoPngFlame({
  sequenceKey,
  dormantOnly = false,
  onCoilStart,
  onHideOldNumber,
  onSlamImpact,
  onSettled,
  className,
}: DuolingoPngFlameProps) {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const callbacksRef = useRef({
    onCoilStart,
    onHideOldNumber,
    onSlamImpact,
    onSettled,
  });
  callbacksRef.current = {
    onCoilStart,
    onHideOldNumber,
    onSlamImpact,
    onSettled,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;

    const drawFrame = (img: HTMLImageElement | null) => {
      if (!img) return;
      ctx.clearRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
      ctx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    };

    if (prefersReduced || dormantOnly) {
      const targetIdx = dormantOnly ? 0 : DUO_FRAME_COUNT - 1;
      void loadDecodedFrame(targetIdx).then((img) => {
        if (cancelled) return;
        drawFrame(img);
        callbacksRef.current.onHideOldNumber?.();
        callbacksRef.current.onSlamImpact?.();
        callbacksRef.current.onSettled?.();
      });
      return () => {
        cancelled = true;
      };
    }

    // Paint dormant frame 01 immediately while ensuring all 30 frames are decoded
    void loadDecodedFrame(0).then((firstImg) => {
      if (!cancelled) drawFrame(firstImg);
    });

    let firedCoil = false;
    let firedHideOld = false;
    let firedSlam = false;
    let firedSettled = false;

    void Promise.all(
      Array.from({ length: DUO_FRAME_COUNT }, (_, idx) => loadDecodedFrame(idx))
    ).then((images) => {
      if (cancelled) return;

      const startTime = performance.now();
      let lastDrawn = -1;

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = Math.max(0, now - startTime);
        const frameIdx = Math.min(
          DUO_FRAME_COUNT - 1,
          Math.floor(elapsed / FRAME_DURATION_MS)
        );

        if (frameIdx !== lastDrawn) {
          drawFrame(images[frameIdx] ?? images[DUO_FRAME_COUNT - 1] ?? null);
          lastDrawn = frameIdx;

          if (!firedCoil && frameIdx >= DUO_FRAME_COIL_INDEX) {
            firedCoil = true;
            callbacksRef.current.onCoilStart?.();
          }
          if (!firedHideOld && frameIdx >= DUO_FRAME_HIDE_OLD_INDEX) {
            firedHideOld = true;
            callbacksRef.current.onHideOldNumber?.();
          }
          if (!firedSlam && frameIdx >= DUO_FRAME_SLAM_INDEX) {
            firedSlam = true;
            callbacksRef.current.onSlamImpact?.();
          }
          if (!firedSettled && frameIdx >= DUO_FRAME_SETTLED_INDEX) {
            firedSettled = true;
            callbacksRef.current.onSettled?.();
          }
        }

        if (frameIdx < DUO_FRAME_COUNT - 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      rafId = window.requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [sequenceKey, prefersReduced, dormantOnly]);

  return (
    <div
      data-testid="duolingo-png-flame"
      className={cn("relative flex items-center justify-center", className)}
    >
      <canvas
        ref={canvasRef}
        width={FRAME_WIDTH}
        height={FRAME_HEIGHT}
        aria-hidden="true"
        className="h-full w-full object-contain select-none"
      />
    </div>
  );
}
