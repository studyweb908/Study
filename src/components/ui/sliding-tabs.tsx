"use client";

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
  ariaLabel = "Tabs",
  className,
  size = "md",
}: SlidingTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "scrollbar-none inline-flex max-w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1",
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
              "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
              size === "sm"
                ? "min-h-9 px-3 py-1.5 text-xs"
                : "min-h-10 px-4 py-2 text-sm",
              active
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-muted hover:text-foreground"
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
            <span>{item.label}</span>
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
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
