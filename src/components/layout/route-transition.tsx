"use client";

import { usePathname } from "next/navigation";

export function AmbientGlassCanvas() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 bg-[var(--background)]"
    />
  );
}

/**
 * Instant, non-blocking route viewport.
 * Eliminates the 220ms exit-wait delay from AnimatePresence mode="wait"
 * so navigating across StudyWeb modules on mobile and desktop feels immediate.
 */
export function RouteSlideViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="h-full min-h-0 w-full">
      {children}
    </div>
  );
}
