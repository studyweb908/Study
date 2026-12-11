"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LayoutGrid, X } from "lucide-react";
import { mainNav } from "@/lib/navigation";
import {
  getMobileOverflowItems,
  getMobilePrimaryItems,
  isMoreRouteActive,
  isRouteActive,
} from "@/lib/mobile-nav";
import { cn } from "@/lib/utils";

const primaryItems = getMobilePrimaryItems(mainNav);
const overflowItems = getMobileOverflowItems(mainNav);

export function MobileBottomNav() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const moreOpen = openPathname === pathname;

  const moreActive = isMoreRouteActive(pathname, overflowItems);
  const indicatorTransition = prefersReduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 480, damping: 36, mass: 0.8 };

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPathname(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  return (
    <div className="md:hidden">
      <AnimatePresence>
        {moreOpen ? (
          <motion.div
            key="mobile-more-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.18 }}
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[3px]"
            onClick={() => setOpenPathname(null)}
            aria-hidden="true"
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {moreOpen ? (
          <motion.section
            key="mobile-more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="More study tools"
            initial={
              prefersReduced ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 34, mass: 0.85 }
            }
            className="glass-sheet fixed inset-x-3 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-50 rounded-3xl p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[var(--panel-divider)] pb-2.5">
              <div>
                <p className="text-sm font-semibold text-foreground">All Study Tools</p>
                <p className="text-[11px] text-muted">Jump anywhere in StudyWeb</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenPathname(null)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid max-h-[55dvh] grid-cols-3 gap-2 overflow-y-auto overscroll-contain">
              {overflowItems.map((item) => {
                const active = isRouteActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setOpenPathname(null)}
                    className={cn(
                      "flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition",
                      active
                        ? "border-transparent bg-[var(--primary)] text-[var(--primary-fg)] shadow-md"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5 shrink-0",
                        active ? "text-[var(--primary-fg)]" : "text-foreground"
                      )}
                    />
                    <span className="line-clamp-2 text-[11px] font-medium leading-tight">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile bottom navigation"
        className="glass-bottom-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-[4.5rem] max-w-lg grid-cols-5 items-center gap-1 px-2">
          {primaryItems.map((item) => {
            const active = !moreOpen && isRouteActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setOpenPathname(null)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-colors",
                  active ? "text-[var(--primary-fg)]" : "text-muted hover:text-foreground"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="mobile-bottom-active-indicator"
                    transition={indicatorTransition}
                    className="absolute inset-0 -z-10 rounded-2xl bg-[var(--primary)] shadow-sm"
                  />
                ) : null}
                <Icon className="h-5 w-5 shrink-0" />
                <span
                  className={cn(
                    "max-w-full truncate whitespace-nowrap text-[11px] leading-none",
                    active ? "font-semibold" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            aria-label="More tools"
            aria-expanded={moreOpen}
            onClick={() =>
              setOpenPathname((prev) => (prev === pathname ? null : pathname))
            }
            className={cn(
              "relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-colors",
              moreOpen || moreActive
                ? "text-[var(--primary-fg)]"
                : "text-muted hover:text-foreground"
            )}
          >
            {moreOpen || moreActive ? (
              <motion.span
                layoutId="mobile-bottom-active-indicator"
                transition={indicatorTransition}
                className="absolute inset-0 -z-10 rounded-2xl bg-[var(--primary)] shadow-sm"
              />
            ) : null}
            <LayoutGrid className="h-5 w-5 shrink-0" />
            <span
              className={cn(
                "max-w-full truncate whitespace-nowrap text-[11px] leading-none",
                moreOpen || moreActive ? "font-semibold" : "font-medium"
              )}
            >
              More
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
