"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { computeFlameVitality } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

type LivingFlameEmblemProps = {
  streakCount: number;
  active: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const FLAME_SIZE_MAP: Record<NonNullable<LivingFlameEmblemProps["size"]>, string> = {
  sm: "h-7 w-7",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

const EMBER_SEEDS = [
  { xOffset: -7, peakY: -19, delay: 0, size: 3 },
  { xOffset: 6, peakY: -22, delay: 0.75, size: 2.5 },
  { xOffset: -2, peakY: -24, delay: 1.45, size: 2 },
  { xOffset: 8, peakY: -17, delay: 2.1, size: 2 },
];

/**
 * Opal-inspired Living Flame Emblem (open-ui ref 1858483399):
 * - Layered volumetric flame core + outer gradient + ambient breathing glow
 * - Smooth organic flicker & floating micro-embers proportional to streak vitality
 * - Compact dormant mode preserves crisp icon legibility when today's goal is pending
 */
export function LivingFlameEmblem({
  streakCount,
  active,
  size = "lg",
  className,
}: LivingFlameEmblemProps) {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const vitality = computeFlameVitality(streakCount, active);
  const embers =
    active && !prefersReduced
      ? EMBER_SEEDS.slice(0, vitality.emberCount)
      : [];

  const outerGradId = `living-flame-outer-${uid}`;
  const midGradId = `living-flame-mid-${uid}`;
  const coreGradId = `living-flame-core-${uid}`;

  return (
    <div
      data-flame-tier={vitality.tier}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center select-none",
        FLAME_SIZE_MAP[size],
        className
      )}
    >
      {/* Ambient Opal radial heat bloom */}
      <motion.span
        aria-hidden="true"
        animate={
          prefersReduced
            ? { opacity: vitality.haloOpacity }
            : active
              ? {
                  scale: [0.92, vitality.pulseScale + 0.08, 0.94],
                  opacity: [
                    vitality.haloOpacity * 0.7,
                    vitality.haloOpacity,
                    vitality.haloOpacity * 0.75,
                  ],
                }
              : { scale: 1, opacity: vitality.haloOpacity }
        }
        transition={{
          duration: vitality.durationSec,
          repeat: active && !prefersReduced ? Infinity : 0,
          ease: "easeInOut",
        }}
        className={cn(
          "pointer-events-none absolute -inset-1.5 rounded-full blur-md",
          active
            ? "bg-[radial-gradient(circle,rgba(255,152,0,0.65)_0%,rgba(249,115,22,0.22)_55%,transparent_75%)]"
            : "bg-[radial-gradient(circle,rgba(148,163,184,0.25)_0%,transparent_70%)]"
        )}
      />

      {/* Floating micro-embers */}
      {embers.map((ember, idx) => (
        <motion.span
          key={`ember-${idx}`}
          aria-hidden="true"
          initial={{ opacity: 0, x: ember.xOffset * 0.3, y: 2, scale: 0.5 }}
          animate={{
            opacity: [0, 0.95, 0],
            x: [ember.xOffset * 0.3, ember.xOffset, ember.xOffset * 1.15],
            y: [0, ember.peakY],
            scale: [0.5, 1, 0.2],
          }}
          transition={{
            duration: 2.4 + idx * 0.25,
            delay: ember.delay,
            repeat: Infinity,
            ease: "easeOut",
          }}
          style={{ width: ember.size, height: ember.size }}
          className="pointer-events-none absolute top-1 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
        />
      ))}

      {/* Volumetric organic flame */}
      <motion.svg
        viewBox="0 0 64 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        animate={
          prefersReduced
            ? { scale: 1 }
            : active
              ? {
                  scaleY: [1, vitality.pulseScale, 0.985, 1],
                  scaleX: [1, 0.975, 1.015, 1],
                  rotate: [-1.2, 1.4, -0.6, -1.2],
                }
              : { scaleY: [1, 1.018, 1] }
        }
        transition={{
          duration: vitality.durationSec,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ transformOrigin: "50% 88%" }}
        className="relative z-10 h-full w-full overflow-visible drop-shadow-[0_4px_10px_rgba(245,158,11,0.35)]"
      >
        <defs>
          <linearGradient id={outerGradId} x1="32" y1="4" x2="32" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? "#FDE047" : "#94A3B8"} />
            <stop offset="48%" stopColor={active ? "#F97316" : "#64748B"} />
            <stop offset="100%" stopColor={active ? "#EA580C" : "#475569"} />
          </linearGradient>
          <linearGradient id={midGradId} x1="32" y1="20" x2="32" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? "#FEF08A" : "#CBD5E1"} />
            <stop offset="65%" stopColor={active ? "#FB923C" : "#94A3B8"} />
            <stop offset="100%" stopColor={active ? "#F59E0B" : "#64748B"} />
          </linearGradient>
          <linearGradient id={coreGradId} x1="32" y1="34" x2="32" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={active ? "0.95" : "0.45"} />
            <stop offset="100%" stopColor={active ? "#FDE047" : "#CBD5E1"} stopOpacity={vitality.coreOpacity} />
          </linearGradient>
        </defs>

        {/* Outer sculpted flame */}
        <path
          d="M35.5 4.5C43.5 14 53 26.5 54.5 39.5C56 53 45.8 65 32 65C18.2 65 9.5 53.5 11.2 39.5C12.5 28.5 15.8 20.5 20.5 16.5C23.8 20.5 25.8 24.5 27.2 26C29.4 18.8 31.8 11.2 35.5 4.5Z"
          fill={`url(#${outerGradId})`}
        />
        {/* Inner luminous body */}
        <path
          d="M33.2 22.5C38.8 28.8 45.4 36.2 45.4 45.8C45.4 55 39.6 61.8 32 61.8C24.4 61.8 18.6 55 18.6 45.8C18.6 37.6 24.8 30 33.2 22.5Z"
          fill={`url(#${midGradId})`}
        />
        {/* Incandescent teardrop core */}
        <path
          d="M32 37.5C35.2 41.2 38.2 45.4 38.2 50.2C38.2 55 35.4 58.6 32 58.6C28.6 58.6 25.8 55 25.8 50.2C25.8 45.6 28.8 41.4 32 37.5Z"
          fill={`url(#${coreGradId})`}
        />
      </motion.svg>
    </div>
  );
}

type FocusHourglassEmblemProps = {
  active?: boolean;
  completed?: boolean;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Opal-inspired 3D Rotating Glass Hourglass (open-ui ref 1858483399)
 * Smooth Y-axis rotation when focus time is active or complete.
 */
export function FocusHourglassEmblem({
  active = true,
  completed = false,
  size = "sm",
  className,
}: FocusHourglassEmblemProps) {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const gradId = `hourglass-glass-${uid}`;
  const sandGradId = `hourglass-sand-${uid}`;
  const dims = size === "md" ? "h-6 w-6" : "h-4 w-4";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center [perspective:260px]",
        dims,
        className
      )}
    >
      <motion.svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        animate={
          prefersReduced || !active
            ? { rotateY: 0 }
            : { rotateY: [0, 180, 360] }
        }
        transition={
          prefersReduced || !active
            ? { duration: 0 }
            : {
                duration: 6.4,
                repeat: Infinity,
                repeatDelay: 2.2,
                ease: [0.45, 0.05, 0.55, 0.95],
              }
        }
        style={{ transformStyle: "preserve-3d" }}
        className="h-full w-full will-change-transform"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="3" x2="18" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={completed ? "#34D399" : "#FBBF24"} />
            <stop offset="100%" stopColor={completed ? "#059669" : "#F97316"} />
          </linearGradient>
          <linearGradient id={sandGradId} x1="12" y1="12" x2="12" y2="19" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={completed ? "#6EE7B7" : "#FDE047"} />
            <stop offset="100%" stopColor={completed ? "#10B981" : "#FB923C"} />
          </linearGradient>
        </defs>
        <path
          d="M6.5 3.5H17.5M6.5 20.5H17.5"
          stroke={`url(#${gradId})`}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M8 3.5V6.6C8 8.7 9.5 10.6 11.4 11.6L12 12L12.6 11.6C14.5 10.6 16 8.7 16 6.6V3.5H8ZM8 20.5V17.4C8 15.3 9.5 13.4 11.4 12.4L12 12L12.6 12.4C14.5 13.4 16 15.3 16 17.4V20.5H8Z"
          stroke={`url(#${gradId})`}
          strokeWidth="1.65"
          strokeLinejoin="round"
          fill={completed ? "rgba(16,185,129,0.12)" : "rgba(245,158,11,0.12)"}
        />
        <path
          d="M9.6 19.2C10.1 17.6 11.1 16.5 12 16.5C12.9 16.5 13.9 17.6 14.4 19.2H9.6Z"
          fill={`url(#${sandGradId})`}
        />
      </motion.svg>
    </span>
  );
}
