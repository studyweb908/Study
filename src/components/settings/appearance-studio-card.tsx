"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

type AppearanceStudioCardProps = {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
};

const THEME_CHOICES: {
  mode: ThemeMode;
  title: string;
  subtitle: string;
  previewBg: string;
  previewSidebar: string;
  previewCard: string;
  previewLineStrong: string;
  previewLineMuted: string;
  previewAccent: string;
  icon: typeof Sun;
}[] = [
  {
    mode: "light",
    title: "Daylight Paper",
    subtitle: "Crisp slate inks over warm alabaster surfaces",
    previewBg: "bg-[#F4F6FA]",
    previewSidebar: "bg-white/95 border-[#E2E8F0]",
    previewCard: "bg-white border-[#E2E8F0]",
    previewLineStrong: "bg-[#1E293B]",
    previewLineMuted: "bg-[#CBD5E1]",
    previewAccent: "bg-[#334155]",
    icon: Sun,
  },
  {
    mode: "dark",
    title: "Midnight Studio",
    subtitle: "Low-glare obsidian surfaces for focused study",
    previewBg: "bg-[#0C111D]",
    previewSidebar: "bg-[#131A2B] border-[#263046]",
    previewCard: "bg-[#161F33] border-[#28334D]",
    previewLineStrong: "bg-[#E2E8F0]",
    previewLineMuted: "bg-[#334155]",
    previewAccent: "bg-[#94A3B8]",
    icon: Moon,
  },
];

/**
 * Cosmos (Shots 1463945321) + Nothing X (Shots 1785809512) + One Year (Shots 1124047234)
 * inspired Appearance Studio: side-by-side miniature workspace previews with a
 * spring-animated selection ring and clear active contrast state.
 */
export function AppearanceStudioCard({
  value,
  onChange,
}: AppearanceStudioCardProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      data-testid="appearance-studio"
      className="grid gap-3.5 sm:grid-cols-2"
    >
      {THEME_CHOICES.map((choice) => {
        const selected = value === choice.mode;
        const Icon = choice.icon;
        return (
          <motion.button
            key={choice.mode}
            type="button"
            data-testid={`theme-option-${choice.mode}`}
            aria-pressed={selected}
            whileHover={prefersReduced ? undefined : { y: -2 }}
            whileTap={prefersReduced ? undefined : { scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onChange(choice.mode)}
            className={cn(
              "group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
              selected
                ? "border-transparent bg-[var(--section-tint)]/75 shadow-sm"
                : "border-[var(--panel-border)] bg-[var(--surface-solid)] hover:border-[var(--section-border)]"
            )}
          >
            {selected ? (
              <motion.span
                layoutId="appearance-active-ring"
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 32 }
                }
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-[var(--primary)]"
              />
            ) : null}

            {/* Live miniature UI preview window */}
            <div
              className={cn(
                "relative z-10 flex h-24 w-full overflow-hidden rounded-xl border border-[var(--panel-border)] p-2",
                choice.previewBg
              )}
              aria-hidden="true"
            >
              {/* Mini Sidebar */}
              <div
                className={cn(
                  "flex w-8 shrink-0 flex-col gap-1.5 rounded-lg border p-1.5",
                  choice.previewSidebar
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", choice.previewAccent)} />
                <span className={cn("h-1.5 w-full rounded-full", choice.previewLineMuted)} />
                <span className={cn("h-1.5 w-3/4 rounded-full", choice.previewLineMuted)} />
                <span className={cn("mt-auto h-1.5 w-2 rounded-full", choice.previewLineMuted)} />
              </div>

              {/* Mini Canvas Cards */}
              <div className="ml-2 flex min-w-0 flex-1 flex-col gap-1.5">
                <div
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-2 py-1.5",
                    choice.previewCard
                  )}
                >
                  <span className={cn("h-1.5 w-12 rounded-full", choice.previewLineStrong)} />
                  <span className="h-2 w-4 rounded-full bg-amber-500/80" />
                </div>
                <div className="grid flex-1 grid-cols-2 gap-1.5">
                  <div className={cn("rounded-lg border p-1.5", choice.previewCard)}>
                    <span className={cn("block h-1.5 w-8 rounded-full", choice.previewLineMuted)} />
                    <span className={cn("mt-1.5 block h-2.5 w-6 rounded", choice.previewLineStrong)} />
                  </div>
                  <div className={cn("rounded-lg border p-1.5", choice.previewCard)}>
                    <span className={cn("block h-1.5 w-10 rounded-full", choice.previewLineMuted)} />
                    <span className={cn("mt-1.5 block h-2.5 w-9 rounded", choice.previewAccent)} />
                  </div>
                </div>
              </div>
            </div>

            {/* Label & Selected State Pill */}
            <div className="relative z-10 mt-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      selected ? "text-[var(--primary)]" : "text-muted"
                    )}
                  />
                  <span className="text-sm font-semibold text-foreground">
                    {choice.title}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-muted">
                  {choice.subtitle}
                </p>
              </div>

              <span
                className={cn(
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all",
                  selected
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] scale-100"
                    : "border-[var(--panel-border)] bg-transparent text-transparent scale-90"
                )}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
              </span>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
