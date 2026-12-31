"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import {
  DEFAULT_MOBILE_NAV_ROUTES,
  getMobileBarSlideDirection,
  MOBILE_NAV_STORAGE_KEY,
  MOBILE_NAV_UPDATED_EVENT,
  normalizeMobileNavRoutes,
  readStoredMobileNavRoutes,
} from "@/lib/mobile-nav";
import { mainNav } from "@/lib/navigation";
import { getRouteSlideDirection } from "@/lib/route-transition";

const ALLOWED_ROUTES = mainNav.map((item) => item.href);

export function AmbientGlassCanvas() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--background)]"
    >
      {/* Top atmospheric skylight wash + multi-corner ambient diffusion visible on all viewports */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(960px 420px at 50% -8%, var(--ambient-wash), transparent 72%), radial-gradient(640px 420px at 12% 14%, var(--orb-1), transparent 70%), radial-gradient(560px 380px at 88% 20%, var(--orb-2), transparent 68%), radial-gradient(620px 420px at 70% 88%, var(--orb-3), transparent 72%)",
        }}
      />
      {/* Desktop slow-drifting depth blooms */}
      <div
        className="ambient-orb-a hidden md:block absolute -left-24 top-12 h-[380px] w-[380px] rounded-full opacity-55 blur-3xl"
        style={{ background: "var(--orb-1)" }}
      />
      <div
        className="ambient-orb-b hidden md:block absolute -right-24 top-1/4 h-[340px] w-[340px] rounded-full opacity-45 blur-3xl"
        style={{ background: "var(--orb-2)" }}
      />
      <div
        className="ambient-orb-c hidden md:block absolute bottom-8 left-1/3 h-[320px] w-[320px] rounded-full opacity-40 blur-3xl"
        style={{ background: "var(--orb-3)" }}
      />
    </div>
  );
}

/**
 * Fast, non-blocking GPU-accelerated directional sliding route viewport.
 * Aligns slide direction with the 5-tab mobile bottom navigation bar order.
 */
export function RouteSlideViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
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
      if (stored) setCustomRoutes(stored);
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

  const lastPathRef = useRef<string>(pathname);
  const directionRef = useRef<1 | -1>(1);
  const hasNavigatedRef = useRef<boolean>(false);

  if (lastPathRef.current !== pathname) {
    hasNavigatedRef.current = true;
    const prev = lastPathRef.current;
    const barDirection = getMobileBarSlideDirection(
      prev,
      pathname,
      mainNav,
      customRoutes
    );
    directionRef.current =
      barDirection ?? getRouteSlideDirection(prev, pathname);
    lastPathRef.current = pathname;
  }

  const hasNavigated = hasNavigatedRef.current;
  const direction = directionRef.current;

  if (prefersReduced || !hasNavigated) {
    return (
      <div
        key={pathname}
        data-testid="route-slide-viewport"
        data-slide-style={prefersReduced ? "none" : "initial"}
        data-slide-direction={direction}
        className="h-full min-h-0 w-full min-w-0 overflow-hidden"
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      key={pathname}
      data-testid="route-slide-viewport"
      data-slide-style="slide"
      data-slide-direction={direction}
      initial={{ opacity: 0.9, x: direction * 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.11, ease: [0.22, 1, 0.36, 1] }}
      style={{ willChange: "transform, opacity" }}
      className="h-full min-h-0 w-full min-w-0 overflow-hidden"
    >
      {children}
    </motion.div>
  );
}
