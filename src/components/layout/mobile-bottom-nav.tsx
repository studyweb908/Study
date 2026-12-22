"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  DEFAULT_MOBILE_NAV_ROUTES,
  getCustomizableMobileNavItems,
  isRouteActive,
  MOBILE_NAV_STORAGE_KEY,
  MOBILE_NAV_UPDATED_EVENT,
  normalizeMobileNavRoutes,
  readStoredMobileNavRoutes,
} from "@/lib/mobile-nav";
import { mainNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ALLOWED_ROUTES = mainNav.map((item) => item.href);

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [customRoutes, setCustomRoutes] = useState<string[]>([
    ...DEFAULT_MOBILE_NAV_ROUTES,
  ]);

  const userMobileNavRoutes = user?.preferences?.mobileNavRoutes;

  useEffect(() => {
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_NAV_STORAGE_KEY)
    );
    if (!hasLocal && userMobileNavRoutes?.length) {
      setCustomRoutes(
        normalizeMobileNavRoutes(userMobileNavRoutes, ALLOWED_ROUTES)
      );
    } else {
      const stored = readStoredMobileNavRoutes(ALLOWED_ROUTES);
      if (stored) {
        setCustomRoutes(stored);
      }
    }

    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<string[]>).detail;
      if (Array.isArray(detail) && detail.length > 0) {
        setCustomRoutes(normalizeMobileNavRoutes(detail, ALLOWED_ROUTES));
      } else {
        const stored = readStoredMobileNavRoutes(ALLOWED_ROUTES);
        if (stored) setCustomRoutes(stored);
      }
    };

    window.addEventListener(MOBILE_NAV_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(MOBILE_NAV_UPDATED_EVENT, handleUpdate);
    };
  }, [userMobileNavRoutes]);

  const items = useMemo(
    () => getCustomizableMobileNavItems(mainNav, customRoutes),
    [customRoutes]
  );

  const warmRoute = useCallback(
    (href: string) => {
      try {
        router.prefetch(href);
      } catch {
        // Ignore prefetch errors
      }
    },
    [router]
  );

  return (
    <nav
      data-testid="mobile-bottom-nav"
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--bottom-bar-border)] glass-bottom-bar pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center gap-0.5 px-1">
        {items.map((item, idx) => {
          const active = isRouteActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              data-testid={`mobile-bottom-tab-${idx}`}
              onPointerDown={() => warmRoute(item.href)}
              onMouseEnter={() => warmRoute(item.href)}
              className={cn(
                "relative flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 text-[10px] leading-none tracking-tight transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:text-[11px]",
                active
                  ? "bg-[var(--section-tint)] font-semibold text-[var(--primary)]"
                  : "font-medium text-muted hover:text-foreground"
              )}
            >
              <Icon
                aria-hidden="true"
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={active ? 2.2 : 1.85}
              />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
