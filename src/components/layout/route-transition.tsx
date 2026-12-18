"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import {
  DEFAULT_MOBILE_CUSTOMIZATION,
  getMobileTabSlideDirection,
  getTabAnimationDuration,
  MOBILE_CUSTOMIZATION_STORAGE_KEY,
  MOBILE_CUSTOMIZATION_UPDATED_EVENT,
  normalizeMobileCustomization,
  readStoredMobileCustomization,
  resolveMobileDockTabs,
  type MobileNavCustomization,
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
      <div
        className="absolute inset-0 opacity-90"
        style={{
          background:
            "radial-gradient(620px 380px at 14% 10%, var(--orb-1), transparent 70%), radial-gradient(520px 340px at 88% 18%, var(--orb-2), transparent 68%), radial-gradient(560px 360px at 72% 86%, var(--orb-3), transparent 72%)",
        }}
      />
    </div>
  );
}

/**
 * Fast, non-blocking GPU-accelerated directional sliding route viewport.
 * Respects mobile dock tab order so moving between tabs in mobile mode slides
 * cleanly left/right according to user customization settings.
 */
export function RouteSlideViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const [customization, setCustomization] = useState<MobileNavCustomization>(
    DEFAULT_MOBILE_CUSTOMIZATION
  );

  const userMobileCustomization = user?.preferences?.mobileCustomization;

  useEffect(() => {
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_CUSTOMIZATION_STORAGE_KEY)
    );
    if (!hasLocal && userMobileCustomization) {
      setCustomization(
        normalizeMobileCustomization(userMobileCustomization, ALLOWED_ROUTES)
      );
    } else {
      setCustomization(readStoredMobileCustomization(ALLOWED_ROUTES));
    }

    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<MobileNavCustomization>).detail;
      if (detail) {
        setCustomization(normalizeMobileCustomization(detail, ALLOWED_ROUTES));
      } else {
        setCustomization(readStoredMobileCustomization(ALLOWED_ROUTES));
      }
    };

    window.addEventListener(MOBILE_CUSTOMIZATION_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(
        MOBILE_CUSTOMIZATION_UPDATED_EVENT,
        handleUpdate
      );
    };
  }, [userMobileCustomization]);

  const dockTabs = useMemo(
    () => resolveMobileDockTabs(mainNav, customization.dockRoutes),
    [customization.dockRoutes]
  );

  const lastPathRef = useRef<string>(pathname);
  const directionRef = useRef<1 | -1>(1);
  const hasNavigatedRef = useRef<boolean>(false);

  if (lastPathRef.current !== pathname) {
    hasNavigatedRef.current = true;
    const prev = lastPathRef.current;
    const dockDirection = getMobileTabSlideDirection(prev, pathname, dockTabs);
    directionRef.current =
      dockDirection ?? getRouteSlideDirection(prev, pathname);
    lastPathRef.current = pathname;
  }

  const hasNavigated = hasNavigatedRef.current;
  const direction = directionRef.current;
  const style = prefersReduced ? "none" : customization.tabAnimationStyle;
  const duration = getTabAnimationDuration(customization.tabAnimationSpeed);

  if (style === "none" || !hasNavigated) {
    return (
      <div
        key={pathname}
        data-testid="route-slide-viewport"
        data-slide-style={style}
        data-slide-direction={direction}
        className="h-full min-h-0 w-full"
      >
        {children}
      </div>
    );
  }

  if (style === "fade") {
    return (
      <motion.div
        key={pathname}
        data-testid="route-slide-viewport"
        data-slide-style="fade"
        data-slide-direction={direction}
        initial={{ opacity: 0.35 }}
        animate={{ opacity: 1 }}
        transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
        className="h-full min-h-0 w-full"
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      key={pathname}
      data-testid="route-slide-viewport"
      data-slide-style="slide"
      data-slide-direction={direction}
      initial={{ opacity: 0.3, x: direction * 44 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
      style={{ willChange: "transform, opacity" }}
      className="h-full min-h-0 w-full"
    >
      {children}
    </motion.div>
  );
}
