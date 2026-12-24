"use client";

import { Reorder, motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  LayoutDashboard,
  RotateCcw,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { getSectionTheme } from "@/lib/section-themes";
import { MOBILE_PRIMARY_LABELS } from "@/lib/mobile-nav";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

type PreviewTab = {
  href: string;
  label: string;
};

type MobileNavStudioProps = {
  routes: string[];
  previewTabs: PreviewTab[];
  selectedSlot: number;
  savingNav: boolean;
  isDirty: boolean;
  mainNav: readonly NavItem[];
  navIconMap: Map<string, LucideIcon>;
  onSelectSlot: (idx: number) => void;
  onReorderRoutes: (nextRoutes: string[]) => void;
  onSlotChange: (slotIndex: number, nextHref: string) => void;
  onMoveSlot: (fromIndex: number, delta: -1 | 1) => void;
  onResetDefault: () => void;
  onSaveBottomNav: () => void;
};

/**
 * Google Chrome (Shots 1405450282) + Family Floating Navbar (Shots 1842126978) inspired
 * Mobile Bottom Bar Customizer: drag-to-reorder slot cards with lift physics, live
 * 5-tab interactive dock preview with shared pill highlight, and full keyboard/select parity.
 */
export function MobileNavStudio({
  routes,
  previewTabs,
  selectedSlot,
  savingNav,
  isDirty,
  mainNav,
  navIconMap,
  onSelectSlot,
  onReorderRoutes,
  onSlotChange,
  onMoveSlot,
  onResetDefault,
  onSaveBottomNav,
}: MobileNavStudioProps) {
  const prefersReduced = useReducedMotion();

  function handleReorder(nextRoutes: string[]) {
    const activeHref = routes[selectedSlot];
    onReorderRoutes(nextRoutes);
    if (activeHref) {
      const nextIdx = nextRoutes.indexOf(activeHref);
      if (nextIdx >= 0) onSelectSlot(nextIdx);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start">
      <GlassCard className="p-5 sm:p-6 xl:sticky xl:top-6 xl:col-span-5">
        <div className="flex flex-col gap-3 border-b border-[var(--panel-divider)] pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--section-border)] bg-[var(--section-tint)] text-[var(--primary)]">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                Mobile Bottom Navigation Bar
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Choose the 5 shortcuts pinned to your mobile bottom dock and drag rows below to arrange left-to-right order.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="reset-mobile-nav-button"
            onClick={onResetDefault}
            disabled={savingNav}
            className="h-10 w-full shrink-0 sm:h-8 sm:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset default
          </Button>
        </div>

        {/* Live Dock Preview */}
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted">Live dock preview</p>
            <span className="font-mono text-[11px] tabular-nums text-muted">
              Slot 0{selectedSlot + 1} active
            </span>
          </div>

          <div
            data-testid="bottom-nav-preview"
            className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--background)] pt-5 shadow-sm"
          >
            <div className="mx-4 mb-4 rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 px-3 py-2.5 text-center text-xs text-muted">
              Active tab:{" "}
              <span className="font-semibold text-foreground">
                {previewTabs[selectedSlot]?.label}
              </span>{" "}
              <span className="font-mono text-[11px] opacity-80">
                ({previewTabs[selectedSlot]?.href})
              </span>
            </div>

            <div className="glass-bottom-bar grid h-16 grid-cols-5 items-center gap-0.5 px-1 sm:px-1.5">
              {previewTabs.map((tab, idx) => {
                const Icon = navIconMap.get(tab.href) ?? LayoutDashboard;
                const active = selectedSlot === idx;
                return (
                  <button
                    key={`${tab.href}-${idx}`}
                    type="button"
                    onClick={() => onSelectSlot(idx)}
                    aria-pressed={active}
                    className={cn(
                      "relative flex min-h-[48px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 text-[9px] leading-none transition-colors min-[380px]:text-[10.5px] sm:text-[11px]",
                      active
                        ? "font-semibold text-[var(--primary)]"
                        : "font-medium text-muted hover:text-foreground"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="mobile-nav-preview-pill"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 450, damping: 32 }
                        }
                        className="absolute inset-0.5 rounded-xl bg-[var(--section-tint)]"
                      />
                    ) : null}
                    <Icon
                      className="relative z-10 h-[19px] w-[19px] shrink-0"
                      strokeWidth={active ? 2.2 : 1.85}
                    />
                    <span className="relative z-10 max-w-full truncate">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Drag-to-Reorder Slot List */}
      <GlassCard className="p-5 sm:p-6 xl:col-span-7">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Pinned Destinations (Drag or Pick)
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Selecting an assigned destination swaps slots automatically without duplicates.
              </p>
            </div>
            {isDirty ? (
              <span className="rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Unsaved layout
              </span>
            ) : null}
          </div>

          <Reorder.Group
            axis="y"
            values={routes}
            onReorder={handleReorder}
            className="space-y-2.5"
          >
            {previewTabs.map((tab, idx) => {
              const routeValue = routes[idx] || tab.href;
              const Icon = navIconMap.get(tab.href) ?? LayoutDashboard;
              const sectionTheme = getSectionTheme(tab.href);
              const isHighlighted = selectedSlot === idx;
              return (
                <Reorder.Item
                  key={routeValue}
                  value={routeValue}
                  whileDrag={
                    prefersReduced
                      ? undefined
                      : {
                          scale: 1.015,
                          boxShadow: "0 16px 32px -12px rgba(0, 0, 0, 0.22)",
                        }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 30 }
                  }
                  className={cn(
                    "flex flex-col gap-2.5 rounded-2xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    isHighlighted
                      ? "border-[var(--primary)]/55 bg-[var(--section-tint)]/65"
                      : "border-[var(--panel-border)] bg-[var(--background)]"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <span
                      title="Drag to reorder"
                      className="flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-lg text-muted hover:bg-[var(--panel-hover)] hover:text-foreground active:cursor-grabbing"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-muted">
                      0{idx + 1}
                    </span>
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]",
                        sectionTheme.iconClass
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {tab.label}
                      </p>
                      <p className="truncate text-xs text-muted">
                        Slot {idx + 1} · {tab.href}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                    <select
                      aria-label={`Bottom bar slot ${idx + 1}`}
                      data-testid={`mobile-nav-slot-${idx + 1}`}
                      value={routeValue}
                      onChange={(e) => onSlotChange(idx, e.target.value)}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-10 sm:w-44 sm:flex-none sm:text-sm"
                    >
                      {mainNav.map((navOption) => {
                        const shortLabel =
                          MOBILE_PRIMARY_LABELS[navOption.href] ?? navOption.label;
                        const optionText =
                          shortLabel === navOption.label
                            ? shortLabel
                            : `${shortLabel} (${navOption.label})`;
                        return (
                          <option key={navOption.href} value={navOption.href}>
                            {optionText}
                          </option>
                        );
                      })}
                    </select>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Move slot ${idx + 1} left`}
                        disabled={idx === 0}
                        onClick={() => onMoveSlot(idx, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40 sm:h-10 sm:w-9"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move slot ${idx + 1} right`}
                        disabled={idx === previewTabs.length - 1}
                        onClick={() => onMoveSlot(idx, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:opacity-40 sm:h-10 sm:w-9"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 border-t border-[var(--panel-divider)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            Changes apply immediately across your mobile dock once saved.
          </p>
          <Button
            type="button"
            data-testid="save-mobile-nav-button"
            className="w-full sm:w-auto"
            disabled={savingNav}
            onClick={onSaveBottomNav}
          >
            {savingNav ? "Saving…" : "Save bottom bar"}
          </Button>
        </div>
      </GlassCard>
    </div>
  );
}
