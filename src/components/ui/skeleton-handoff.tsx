"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getFeelTransition, MOTION_FEEL } from "@/lib/motion-feel";
import { cn } from "@/lib/utils";

type SkeletonHandoffProps = {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  minHeightClass?: string;
  className?: string;
};

/**
 * Exact-shape skeleton to content handoff:
 * - Waits 200ms before showing skeletons so fast cached loads (<200ms) never flash.
 * - Renders matching card silhouettes while loading, then crossfades strictly by opacity
 *   over 200ms so nothing on the page shifts position when content arrives.
 */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  minHeightClass = "min-h-[180px]",
  className,
}: SkeletonHandoffProps) {
  const prefersReduced = useReducedMotion();
  const [delayElapsed, setDelayElapsed] = useState(false);

  useEffect(() => {
    if (!loading) {
      setDelayElapsed(false);
      return;
    }
    const timer = window.setTimeout(
      () => setDelayElapsed(true),
      MOTION_FEEL.skeletonDelayMs
    );
    return () => window.clearTimeout(timer);
  }, [loading]);

  const showSkeleton = loading && delayElapsed;
  const phaseKey = loading ? (showSkeleton ? "skeleton" : "pending") : "content";

  return (
    <div className={cn("relative", loading && minHeightClass, className)}>
      <AnimatePresence mode="wait" initial={false}>
        {phaseKey === "pending" ? (
          <div
            key="pending"
            aria-busy="true"
            className={minHeightClass}
          />
        ) : phaseKey === "skeleton" ? (
          <motion.div
            key="skeleton"
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={getFeelTransition(prefersReduced, "fade")}
            aria-busy="true"
            aria-live="polite"
            data-testid="skeleton-handoff-loading"
          >
            {skeleton}
          </motion.div>
        ) : (
          <motion.div
            key="content"
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={getFeelTransition(prefersReduced, "fade")}
            data-testid="skeleton-handoff-ready"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Pure opacity stagger (50ms per card, no position translation) so cards materialize
 * smoothly without shifting surrounding layout.
 */
export function StaggeredCardReveal({
  index,
  children,
  className,
}: {
  index: number;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={
        prefersReduced
          ? { duration: 0.14 }
          : {
              duration: MOTION_FEEL.skeletonCrossfadeSec,
              delay: Math.min(index, 8) * MOTION_FEEL.skeletonStaggerSec,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Matches the exact geometry of StudyWeb Workspace cards:
 * top emblem/pill + 2 title/summary lines + stats bar + action button row.
 */
export function WorkspaceCardSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-layer-2 flex flex-col justify-between rounded-2xl p-4 sm:p-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="skeleton-shimmer h-12 w-12 rounded-2xl" />
              <div className="flex items-center gap-2">
                <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
                <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="skeleton-shimmer h-6 w-3/4 rounded-lg" />
              <div className="skeleton-shimmer h-4 w-full rounded-md" />
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-4">
              <div className="skeleton-shimmer h-4 w-8 rounded-md" />
              <div className="skeleton-shimmer h-4 w-8 rounded-md" />
              <div className="skeleton-shimmer h-4 w-8 rounded-md" />
            </div>
            <div className="flex items-center justify-between border-t border-[var(--panel-divider)] pt-4">
              <div className="skeleton-shimmer h-4 w-20 rounded-md" />
              <div className="skeleton-shimmer h-4 w-12 rounded-md" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Matches exact Quiz / Activity list row silhouettes.
 */
export function QuizRowSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-[var(--panel-divider)]">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="skeleton-shimmer h-4 w-3/5 rounded-md" />
            <div className="flex flex-wrap gap-2">
              <div className="skeleton-shimmer h-3.5 w-14 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-20 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-16 rounded-md" />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="skeleton-shimmer h-10 w-24 rounded-xl" />
            <div className="skeleton-shimmer h-10 w-10 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Matches Workspace detail / Quiz player card geometry to eliminate initial load jump.
 */
export function DetailPanelSkeleton() {
  return (
    <div className="space-y-6">
      <div className="glass-layer-3 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="skeleton-shimmer h-12 w-12 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton-shimmer h-6 w-1/3 rounded-lg" />
            <div className="skeleton-shimmer h-4 w-2/3 rounded-md" />
          </div>
        </div>
      </div>
      <div className="skeleton-shimmer h-12 w-full max-w-md rounded-2xl" />
      <div className="glass-layer-2 space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="skeleton-shimmer h-5 w-1/2 rounded-lg" />
        <div className="skeleton-shimmer h-14 w-full rounded-xl" />
        <div className="skeleton-shimmer h-14 w-full rounded-xl" />
        <div className="skeleton-shimmer h-14 w-5/6 rounded-xl" />
      </div>
    </div>
  );
}
