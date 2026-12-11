"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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

const sheetTileTones = [
  "bg-[var(--pastel-rose)]/45",
  "bg-[var(--pastel-peach)]/50",
  "bg-[var(--pastel-lavender)]/45",
  "bg-[var(--pastel-mint)]/45",
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const moreOpen = openPathname === pathname;

  const moreActive = isMoreRouteActive(pathname, overflowItems);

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
      {moreOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]"
          onClick={() => setOpenPathname(null)}
          aria-hidden="true"
        />
      ) : null}

      {moreOpen ? (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="More study tools"
          className="glass-sheet fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 rounded-3xl p-4"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--rail-bg)] text-muted transition hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid max-h-[55dvh] grid-cols-3 gap-2 overflow-y-auto overscroll-contain">
            {overflowItems.map((item, idx) => {
              const active = isRouteActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setOpenPathname(null)}
                  className={cn(
                    "flex min-h-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition",
                    active
                      ? "border-transparent bg-[var(--primary)] text-[var(--primary-fg)] shadow-md"
                      : cn(
                          "border-[var(--panel-border)] text-foreground hover:opacity-90",
                          sheetTileTones[idx % sheetTileTones.length]
                        )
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
        </section>
      ) : null}

      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile bottom navigation"
        className="glass-bottom-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-[4.5rem] max-w-lg grid-cols-5 items-center gap-1 px-2">
          {primaryItems.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setOpenPathname(null)}
                className={cn(
                  "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-all",
                  active
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                    : "text-muted hover:text-foreground"
                )}
              >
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
            onClick={() => setOpenPathname((prev) => (prev === pathname ? null : pathname))}
            className={cn(
              "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-all",
              moreOpen || moreActive
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-muted hover:text-foreground"
            )}
          >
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
