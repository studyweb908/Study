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
 * Tracks pointer/touch speed (dx/dt, dy/dt), tilts the photo dynamically proportional
 * to finger speed with a live specular sheen, and springs smoothly back flat on rest/release.
 */
export function VelocityTiltPhoto({
  children,
  maxDeg = 13,
  className,
  onClick,
  role,
  tabIndex,
  "aria-label": ariaLabel,
  "data-testid": testId,
}: VelocityTiltPhotoProps) {
  const prefersReduced = useReducedMotion();
  const lastSampleRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const targetRotateX = useMotionValue(0);
  const targetRotateY = useMotionValue(0);
  const targetGlareX = useMotionValue(50);
  const targetGlareY = useMotionValue(50);

  const rotateX = useSpring(targetRotateX, { stiffness: 260, damping: 18, mass: 0.75 });
  const rotateY = useSpring(targetRotateY, { stiffness: 260, damping: 18, mass: 0.75 });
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
      const sample = clampVelocityTilt(vx, vy, maxDeg);
      targetRotateX.set(sample.rotateX);
      targetRotateY.set(sample.rotateY);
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
      targetGlareX.set(50);
      targetGlareY.set(50);
    }, 95);
  };

  return (
    <div
      className={cn("[perspective:960px]", className)}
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
