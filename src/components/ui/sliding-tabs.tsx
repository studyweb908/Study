"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { getFeelTransition, MOTION_FEEL } from "@/lib/motion-feel";
import { cn } from "@/lib/utils";

export type SlidingTabItem<T extends string> = {
  value: T;
  label: string;
  count?: number;
  badge?: string;
  icon?: LucideIcon;
  testId?: string;
};

type SlidingTabsProps<T extends string> = {
  items: SlidingTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel?: string;
  className?: string;
  size?: "sm" | "md";
};

export function useSlidingTabState<T extends string>(
  initial: T,
  orderedValues: readonly T[]
) {
  const [state, setState] = useState<{ value: T; direction: 1 | -1 }>({
    value: initial,
    direction: 1,
  });

  const setTab = useCallback(
    (next: T) => {
      setState((prev) => {
        if (prev.value === next) return prev;
        const prevIdx = orderedValues.indexOf(prev.value);
        const nextIdx = orderedValues.indexOf(next);
        return {
          value: next,
          direction: nextIdx >= prevIdx ? 1 : -1,
        };
      });
    },
    [orderedValues]
  );

  return [state.value, state.direction, setTab] as const;
}

export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  ariaLabel = "Tabs",
  className,
  size = "md",
}: SlidingTabsProps<T>) {
  const prefersReduced = useReducedMotion();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <LayoutGroup id={`group-${layoutId}`}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          "glass-layer-1 scrollbar-none inline-flex max-w-full min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl p-1 sm:gap-1",
          className
        )}
      >
        {items.map((item, idx) => {
          const active = item.value === value;
          const Icon = item.icon;
          return (
            <button
              key={item.value}
              ref={(node) => {
                tabRefs.current[idx] = node;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-testid={item.testId}
              onClick={() => onChange(item.value)}
              onKeyDown={(e) => {
                if (items.length === 0) return;
                let targetIdx: number | null = null;
                if (e.key === "ArrowRight") targetIdx = (idx + 1) % items.length;
                else if (e.key === "ArrowLeft")
                  targetIdx = (idx - 1 + items.length) % items.length;
                else if (e.key === "Home") targetIdx = 0;
                else if (e.key === "End") targetIdx = items.length - 1;
                if (targetIdx !== null && items[targetIdx]) {
                  e.preventDefault();
                  onChange(items[targetIdx].value);
                  tabRefs.current[targetIdx]?.focus();
                }
              }}
              className={cn(
                "relative inline-flex min-h-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl font-medium transition-colors duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:gap-1.5",
                size === "sm"
                  ? "px-3 py-1.5 text-xs"
                  : "px-3.5 py-1.5 text-xs sm:px-4 sm:text-sm",
                active
                  ? "text-[var(--primary-fg)]"
                  : "text-muted hover:text-foreground"
              )}
            >
              {active ? (
                <motion.span
                  layoutId={layoutId}
                  transition={getFeelTransition(prefersReduced, "snappy")}
                  className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-[0_4px_14px_-4px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.28)]"
                />
              ) : null}
              {Icon ? <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" /> : null}
              <span className="relative z-10">{item.label}</span>
              {item.badge ? (
                <span
                  className={cn(
                    "relative z-10 text-xs font-bold",
                    active ? "opacity-90" : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
              {typeof item.count === "number" ? (
                <span
                  className={cn(
                    "relative z-10 font-mono text-xs tabular-nums",
                    active ? "opacity-85" : "opacity-65"
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

const SLIDE_VARIANTS = {
  enter: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced ? { opacity: 0, x: 0 } : { opacity: 0, x: dir * 24 },
  center: { opacity: 1, x: 0 },
  exit: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced ? { opacity: 0, x: 0 } : { opacity: 0, x: dir * -24 },
};

/**
 * Simultaneous directional tab content switch:
 * New content enters from the chosen tab direction while old content exits concurrently
 * so the viewport is never blank, and rapid 3-tab taps interrupt smoothly in place.
 */
export function SlidingTabContent({
  activeKey,
  direction = 1,
  children,
  className,
}: {
  activeKey: string;
  direction?: 1 | -1;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  const custom = { dir: direction, reduced: prefersReduced };

  return (
    <div className={cn("relative w-full min-w-0 overflow-x-clip", className)}>
      <AnimatePresence mode="popLayout" initial={false} custom={custom}>
        <motion.div
          key={activeKey}
          custom={custom}
          variants={SLIDE_VARIANTS}
          initial="enter"
          animate="center"
          exit="exit"
          transition={
            prefersReduced
              ? { duration: 0.14, ease: "easeOut" }
              : MOTION_FEEL.springSnappy
          }
          className="w-full min-w-0"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
