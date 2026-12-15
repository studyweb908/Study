"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { User } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { mainNav } from "@/lib/navigation";
import {
  DEFAULT_MOBILE_NAV_ROUTES,
  getCustomizableMobileNavItems,
  isRouteActive,
  MOBILE_NAV_STORAGE_KEY,
  MOBILE_NAV_UPDATED_EVENT,
  normalizeMobileNavRoutes,
  readStoredMobileNavRoutes,
} from "@/lib/mobile-nav";
import { getSectionTheme } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

const ALLOWED_ROUTES = mainNav.map((item) => item.href);

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [routes, setRoutes] = useState<string[]>([...DEFAULT_MOBILE_NAV_ROUTES]);

  const userSavedRoutes = user?.preferences?.mobileNavRoutes;

  useEffect(() => {
    const stored = readStoredMobileNavRoutes(ALLOWED_ROUTES);
    if (stored) {
      setRoutes(stored);
    } else if (Array.isArray(userSavedRoutes) && userSavedRoutes.length > 0) {
      const normalized = normalizeMobileNavRoutes(userSavedRoutes, ALLOWED_ROUTES);
      setRoutes(normalized);
      try {
        localStorage.setItem(MOBILE_NAV_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore
      }
    }
  }, [userSavedRoutes]);

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const custom = event as CustomEvent<unknown>;
      const normalized = normalizeMobileNavRoutes(custom.detail, ALLOWED_ROUTES);
      setRoutes(normalized);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== MOBILE_NAV_STORAGE_KEY) return;
      const stored = readStoredMobileNavRoutes(ALLOWED_ROUTES);
      if (stored) setRoutes(stored);
    };

    window.addEventListener(MOBILE_NAV_UPDATED_EVENT, handleUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(MOBILE_NAV_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const items = useMemo(
    () => getCustomizableMobileNavItems(mainNav, routes),
    [routes]
  );

  return (
    <div className="md:hidden">
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile bottom navigation"
        className="glass-bottom-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-[4.5rem] max-w-lg grid-cols-5 items-center gap-0.5 px-1.5">
          {items.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const Icon = item.href === "/settings" ? User : item.icon;
            const sectionTheme = getSectionTheme(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={cn(
                  "flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-1 transition-colors duration-150",
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-11 items-center justify-center rounded-2xl transition-colors duration-150",
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                      : sectionTheme.iconClass
                  )}
                >
                  <Icon
                    className="h-[19px] w-[19px] shrink-0"
                    strokeWidth={active ? 2.25 : 1.85}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.22 : 0}
                  />
                </span>
                <span
                  className={cn(
                    "max-w-full truncate whitespace-nowrap text-[10.5px] leading-none tracking-[-0.01em]",
                    active ? "font-semibold text-foreground" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
