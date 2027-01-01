"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { MOTION_FEEL } from "@/lib/motion-feel";
import { clampVelocityTilt } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type VelocityTiltPhotoProps = {
  children: ReactNode;
  maxDeg?: number;
  className?: string;
  onClick?: () => void;
  role?: string;
  tabIndex?: number;
  "aria-label"?: string;
  "data-testid"?: string;
};

/**
 * Velocity-responsive 3D photo frame:
 * Tracks pointer/touch speed (dx/dt, dy/dt), subtly follows the finger (<= 6px),
 * tilts proportionally (at most 12deg) with a live specular sheen, and springs
 * smoothly back flat on rest/release while keeping vertical page touch-scroll smooth.
 */
export function VelocityTiltPhoto({
  children,
  maxDeg = MOTION_FEEL.maxTiltDeg,
  className,
  onClick,
  role,
  tabIndex,
  "aria-label": ariaLabel,
  "data-testid": testId,
}: VelocityTiltPhotoProps) {
  const prefersReduced = useReducedMotion();
  const cappedMaxDeg = Math.min(MOTION_FEEL.maxTiltDeg, Math.max(2, maxDeg));
  const lastSampleRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const targetRotateX = useMotionValue(0);
  const targetRotateY = useMotionValue(0);
  const targetOffsetX = useMotionValue(0);
  const targetOffsetY = useMotionValue(0);
  const targetGlareX = useMotionValue(50);
  const targetGlareY = useMotionValue(50);

  const rotateX = useSpring(targetRotateX, MOTION_FEEL.springSnappy);
  const rotateY = useSpring(targetRotateY, MOTION_FEEL.springSnappy);
  const x = useSpring(targetOffsetX, MOTION_FEEL.springSnappy);
  const y = useSpring(targetOffsetY, MOTION_FEEL.springSnappy);
  const glareX = useSpring(targetGlareX, { stiffness: 220, damping: 24 });
  const glareY = useSpring(targetGlareY, { stiffness: 220, damping: 24 });

  const glareBg = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.26) 0%, transparent 62%)`;

  const resetTilt = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    lastSampleRef.current = null;
    targetRotateX.set(0);
    targetRotateY.set(0);
    targetOffsetX.set(0);
    targetOffsetY.set(0);
    targetGlareX.set(50);
    targetGlareY.set(50);
  };

  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const now = performance.now();
    const prev = lastSampleRef.current;

    if (prev) {
      const dtSec = Math.max(0.008, (now - prev.t) / 1000);
      const vx = (e.clientX - prev.x) / dtSec;
      const vy = (e.clientY - prev.y) / dtSec;
      const isVerticalTouchScroll =
        e.pointerType === "touch" && Math.abs(vy) > Math.abs(vx) * 1.4;
      const sample = clampVelocityTilt(vx, vy, cappedMaxDeg);
      targetRotateX.set(isVerticalTouchScroll ? sample.rotateX * 0.25 : sample.rotateX);
      targetRotateY.set(sample.rotateY);
      targetOffsetX.set(sample.followX);
      targetOffsetY.set(isVerticalTouchScroll ? sample.followY * 0.25 : sample.followY);
      targetGlareX.set(sample.glareX);
      targetGlareY.set(sample.glareY);
    }

    lastSampleRef.current = { x: e.clientX, y: e.clientY, t: now };

    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      targetRotateX.set(0);
      targetRotateY.set(0);
      targetOffsetX.set(0);
      targetOffsetY.set(0);
      targetGlareX.set(50);
      targetGlareY.set(50);
    }, 95);
  };

  return (
    <div
      className={cn("touch-pan-y [perspective:960px]", className)}
      onPointerMove={handlePointerMove}
      onPointerUp={resetTilt}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
      onClick={onClick}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      data-testid={testId}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <motion.div
        style={
          prefersReduced
            ? undefined
            : {
                rotateX,
                rotateY,
                x,
                y,
                transformStyle: "preserve-3d",
              }
        }
        className="relative h-full w-full will-change-transform"
      >
        {children}
        {!prefersReduced ? (
          <motion.div
            aria-hidden="true"
            style={{ backgroundImage: glareBg }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-80 mix-blend-screen"
          />
        ) : null}
      </motion.div>
    </div>
  );
}
