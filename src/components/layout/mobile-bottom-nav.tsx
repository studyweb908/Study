"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { User } from "lucide-react";
import { mainNav } from "@/lib/navigation";
import {
  getMobilePrimaryItems,
  isRouteActive,
} from "@/lib/mobile-nav";
import { getSectionTheme, SECTION_THEMES } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

const primaryItems = getMobilePrimaryItems(mainNav);

export function MobileBottomNav() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const indicatorTransition = prefersReduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 480, damping: 36, mass: 0.8 };

  const settingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/");

  return (
    <div className="md:hidden">
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile bottom navigation"
        className="glass-bottom-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-[4.5rem] max-w-lg grid-cols-5 items-center gap-1 px-2">
          {primaryItems.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const Icon = item.icon;
            const sectionTheme = getSectionTheme(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 transition-colors",
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "relative z-10 flex h-8 w-11 items-center justify-center rounded-2xl transition-colors",
                    active ? "text-[var(--primary-fg)]" : sectionTheme.iconClass
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="mobile-bottom-active-indicator"
                      transition={indicatorTransition}
                      className="absolute inset-0 -z-10 rounded-2xl bg-[var(--primary)] shadow-sm"
                    />
                  ) : null}
                  <Icon
                    className="h-[19px] w-[19px] shrink-0"
                    strokeWidth={active ? 2.25 : 1.85}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.22 : 0}
                  />
                </span>
                <span
                  className={cn(
                    "max-w-full truncate whitespace-nowrap text-[11px] leading-none",
                    active ? "font-semibold text-foreground" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}

          <Link
            href="/settings"
            prefetch={false}
            aria-current={settingsActive ? "page" : undefined}
            aria-label="Profile"
            className={cn(
              "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 transition-colors",
              settingsActive
                ? "text-foreground"
                : "text-muted hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "relative z-10 flex h-8 w-11 items-center justify-center rounded-2xl transition-colors",
                settingsActive
                  ? "text-[var(--primary-fg)]"
                  : SECTION_THEMES.settings.iconClass
              )}
            >
              {settingsActive ? (
                <motion.span
                  layoutId="mobile-bottom-active-indicator"
                  transition={indicatorTransition}
                  className="absolute inset-0 -z-10 rounded-2xl bg-[var(--primary)] shadow-sm"
                />
              ) : null}
              <User
                className="h-[19px] w-[19px] shrink-0"
                strokeWidth={settingsActive ? 2.25 : 1.85}
                fill={settingsActive ? "currentColor" : "none"}
                fillOpacity={settingsActive ? 0.22 : 0}
              />
            </span>
            <span
              className={cn(
                "max-w-full truncate whitespace-nowrap text-[11px] leading-none",
                settingsActive ? "font-semibold text-foreground" : "font-medium"
              )}
            >
              Profile
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
