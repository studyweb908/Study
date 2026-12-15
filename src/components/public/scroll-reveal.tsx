"use client";

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";

const PublicScrollContext = createContext<RefObject<HTMLDivElement | null> | null>(
  null
);

export function usePublicScrollContainer() {
  return useContext(PublicScrollContext);
}

/**
 * Native-scroll public page wrapper.
 * Avoids trapping mobile scroll inside a fixed h-dvh container so hardware
 * scrolling, address bar collapse, and first-paint performance remain fast.
 */
export function PublicScrollProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <PublicScrollContext.Provider value={scrollRef}>
      <div
        ref={scrollRef}
        data-public-scroll-root="true"
        className={cn(
          "relative flex min-h-dvh w-full flex-col overflow-x-clip bg-[var(--background)] text-foreground",
          className
        )}
      >
        {children}
      </div>
    </PublicScrollContext.Provider>
  );
}

/**
 * Lightweight hairline divider slot (kept exported for compatibility without
 * attaching continuous scroll-spring listeners on mobile).
 */
export function ScrollProgressRail({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("h-0 w-full", className)} />;
}

type ScrollRevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
};

/**
 * Zero-latency content wrapper: keeps all content immediately visible and
 * interactive on first paint without hiding sections behind IntersectionObservers.
 */
export function ScrollReveal({ children, className }: ScrollRevealProps) {
  return <div className={className}>{children}</div>;
}

type ScrollParallaxProps = {
  children: ReactNode;
  className?: string;
  offsetY?: number;
  scaleRange?: [number, number];
};

export function ScrollParallax({ children, className }: ScrollParallaxProps) {
  return <div className={cn("relative", className)}>{children}</div>;
}

export function ScrollTrackLine({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("relative", className)}>{children}</div>;
}
