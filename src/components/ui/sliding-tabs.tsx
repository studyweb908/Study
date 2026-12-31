"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SlidingTabItem<T extends string> = {
  value: T;
  label: string;
  count?: number;
  icon?: LucideIcon;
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
        "scrollbar-none inline-flex max-w-full min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 sm:gap-1",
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
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:gap-1.5",
              size === "sm"
                ? "min-h-10 px-2 py-1.5 text-[11px] min-[400px]:px-2.5 sm:min-h-9 sm:px-3 sm:text-xs"
                : "min-h-10 px-2.5 py-1.5 text-xs sm:min-h-10 sm:px-4 sm:text-sm",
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
                    : { type: "spring", stiffness: 480, damping: 36 }
                }
                className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-sm"
              />
            ) : null}
            {Icon ? <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" /> : null}
            <span className="relative z-10">{item.label}</span>
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "relative z-10 font-mono text-[11px] tabular-nums",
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
