"use client";

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

const PublicScrollContext = createContext<RefObject<HTMLDivElement | null> | null>(
  null
);

export function usePublicScrollContainer() {
  return useContext(PublicScrollContext);
}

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
          "scrollbar-thin relative flex h-dvh w-full flex-col overflow-x-hidden overflow-y-auto scroll-pt-24 scroll-smooth bg-[var(--background)] text-foreground",
          className
        )}
      >
        {children}
      </div>
    </PublicScrollContext.Provider>
  );
}

/**
 * GPU-composited reading progress rail attached to the sticky header.
 * Animates scaleX only — zero layout or paint thrashing.
 */
export function ScrollProgressRail({ className }: { className?: string }) {
  const containerRef = usePublicScrollContainer();
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll(
    containerRef ? { container: containerRef } : undefined
  );
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none relative h-[2px] w-full overflow-hidden bg-transparent",
        className
      )}
    >
      <motion.div
        style={{ scaleX }}
        className="h-full w-full origin-left bg-[var(--primary)] will-change-transform"
      />
    </div>
  );
}

type ScrollRevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
};

/**
 * Scroll-triggered entrance reveal using compositor-only transform + opacity.
 * Scopes IntersectionObserver root to the PublicShell scroll container when present.
 */
export function ScrollReveal({
  children,
  className,
  delay = 0,
  y = 22,
}: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = usePublicScrollContainer();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{
        root: containerRef ?? undefined,
        once: true,
        amount: 0.08,
      }}
      transition={{
        duration: 0.48,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn("will-change-transform", className)}
    >
      {children}
    </motion.div>
  );
}

type ScrollParallaxProps = {
  children: ReactNode;
  className?: string;
  offsetY?: number;
  scaleRange?: [number, number];
};

/**
 * Continuous scroll-linked motion graphic wrapper.
 * Smoothly shifts elements along Y (and optional subtle scale) on scroll
 * using transform-only GPU properties.
 */
export function ScrollParallax({
  children,
  className,
  offsetY = 26,
  scaleRange,
}: ScrollParallaxProps) {
  const targetRef = useRef<HTMLDivElement>(null);
  const containerRef = usePublicScrollContainer();
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: targetRef,
    container: containerRef ?? undefined,
    offset: ["start end", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.4,
  });

  const y = useTransform(smoothProgress, [0, 1], [offsetY, -offsetY]);
  const scale = useTransform(
    smoothProgress,
    [0, 0.5, 1],
    scaleRange ? [scaleRange[0], 1, scaleRange[1]] : [1, 1, 1]
  );

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={targetRef} className={cn("relative", className)}>
      <motion.div
        style={{ y, scale }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Scroll-linked vertical progress rail for multi-step timelines.
 */
export function ScrollTrackLine({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const containerRef = usePublicScrollContainer();
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: trackRef,
    container: containerRef ?? undefined,
    offset: ["start 75%", "end 55%"],
  });

  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 32,
  });

  return (
    <div ref={trackRef} className={cn("relative", className)}>
      {!prefersReduced ? (
        <div
          aria-hidden="true"
          className="mb-6 hidden h-[2px] w-full overflow-hidden rounded-full bg-[var(--panel-divider)] lg:block"
        >
          <motion.div
            style={{ scaleX }}
            className="h-full w-full origin-left bg-[var(--primary)] will-change-transform"
          />
        </div>
      ) : null}
      {children}
    </div>
  );
}
