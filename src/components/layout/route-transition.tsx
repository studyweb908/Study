"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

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
 * Fast, non-blocking GPU-accelerated sliding route entry.
 * Uses subtle horizontal slide with zero exit-wait delay so navigation stays instant.
 */
export function RouteSlideViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <div key={pathname} className="h-full min-h-0 w-full">
        {children}
      </div>
    );
  }

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0.72, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="h-full min-h-0 w-full"
    >
      {children}
    </motion.div>
  );
}
