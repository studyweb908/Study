"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type SkeletonHandoffProps = {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Exact-shape skeleton to content handoff:
 * Renders matching card silhouettes while loading, then crossfades cleanly in 200ms.
 */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  className,
}: SkeletonHandoffProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className={cn("relative", className)}>
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.div
            key="skeleton"
            initial={prefersReduced ? false : { opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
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
            transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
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
 * Matches the exact geometry of StudyWeb Workspace cards:
 * top emblem/pill + 2 title/summary lines + stats bar + action button row.
 */
export function WorkspaceCardSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-layer-2 flex flex-col justify-between rounded-2xl p-5 sm:p-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="skeleton-shimmer h-10 w-10 rounded-xl" />
              <div className="flex items-center gap-2">
                <div className="skeleton-shimmer h-6 w-16 rounded-full" />
                <div className="skeleton-shimmer h-8 w-8 rounded-xl" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="skeleton-shimmer h-5 w-3/4 rounded-lg" />
              <div className="skeleton-shimmer h-3.5 w-full rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-2/3 rounded-md" />
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[var(--panel-divider)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="skeleton-shimmer h-3.5 w-20 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-14 rounded-md" />
            </div>
            <div className="skeleton-shimmer h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Matches exact Quiz / Mind Map list card silhouettes.
 */
export function QuizRowSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-[var(--panel-divider)]">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="skeleton-shimmer h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="skeleton-shimmer h-4 w-3/5 rounded-md" />
              <div className="flex flex-wrap gap-2">
                <div className="skeleton-shimmer h-5 w-16 rounded-full" />
                <div className="skeleton-shimmer h-5 w-20 rounded-full" />
                <div className="skeleton-shimmer h-5 w-14 rounded-full" />
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="skeleton-shimmer h-9 w-24 rounded-xl" />
            <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
