"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getRouteSlideDirection } from "@/lib/route-transition";

export function AmbientGlassCanvas() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="ambient-orb-a absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full blur-[96px]"
        style={{ background: "var(--orb-1)" }}
      />
      <div
        className="ambient-orb-b absolute -right-28 top-1/4 h-[520px] w-[520px] rounded-full blur-[110px]"
        style={{ background: "var(--orb-2)" }}
      />
      <div
        className="ambient-orb-c absolute -bottom-32 left-1/3 h-[480px] w-[480px] rounded-full blur-[104px]"
        style={{ background: "var(--orb-3)" }}
      />
    </div>
  );
}

export function RouteSlideViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const prevPathRef = useRef(pathname);
  const directionRef = useRef<1 | -1>(1);

  if (prevPathRef.current !== pathname) {
    directionRef.current = getRouteSlideDirection(prevPathRef.current, pathname);
  }

  useEffect(() => {
    prevPathRef.current = pathname;
  }, [pathname]);

  const direction = directionRef.current;

  return (
    <AnimatePresence mode="wait" initial={false} custom={direction}>
      <motion.div
        key={pathname}
        custom={direction}
        initial={
          prefersReduced
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: direction * 26 }
        }
        animate={{ opacity: 1, x: 0 }}
        exit={
          prefersReduced
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: direction * -18 }
        }
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
        }
        className="h-full min-h-0 w-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
