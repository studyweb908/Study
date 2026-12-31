"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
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

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "glass-layer-1 scrollbar-none inline-flex max-w-full min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl p-1 sm:gap-1",
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={item.testId}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:gap-1.5",
              size === "sm"
                ? "min-h-10 px-2.5 py-1.5 text-xs sm:min-h-9 sm:px-3"
                : "min-h-10 px-3 py-1.5 text-xs sm:min-h-10 sm:px-4 sm:text-sm",
              active
                ? "text-[var(--primary-fg)]"
                : "text-muted hover:text-foreground"
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", visualDuration: 0.3, bounce: 0.18 }
                }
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
  );
}
