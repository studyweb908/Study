"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type StackRecedeContextValue = {
  receded: boolean;
  setLayerOpen: (id: string, open: boolean) => void;
};

const StackRecedeContext = createContext<StackRecedeContextValue>({
  receded: false,
  setLayerOpen: () => {},
});

export function StackRecedeProvider({ children }: { children: ReactNode }) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const setLayerOpen = useCallback((id: string, open: boolean) => {
    setOpenIds((prev) => {
      const current = Boolean(prev[id]);
      if (current === open) return prev;
      const next = { ...prev };
      if (open) next[id] = true;
      else delete next[id];
      return next;
    });
  }, []);

  const receded = Object.keys(openIds).length > 0;

  return (
    <StackRecedeContext.Provider value={{ receded, setLayerOpen }}>
      {children}
    </StackRecedeContext.Provider>
  );
}

export function useRegisterStackSheet(open: boolean) {
  const { setLayerOpen } = useContext(StackRecedeContext);
  const id = useId();

  useEffect(() => {
    setLayerOpen(id, open);
    return () => setLayerOpen(id, false);
  }, [id, open, setLayerOpen]);
}

/**
 * Wraps the active screen root so any opened modal bag/sheet scales the underlying screen
 * cleanly to 0.92 with rounded depth corners and a dimmed finish.
 */
export function StackRecedeSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { receded } = useContext(StackRecedeContext);
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      data-testid="stack-recede-surface"
      data-receded={receded ? "true" : "false"}
      animate={
        receded
          ? prefersReduced
            ? { opacity: 0.72 }
            : {
                scale: 0.92,
                borderRadius: "24px",
                filter: "brightness(0.72)",
              }
          : prefersReduced
            ? { opacity: 1 }
            : {
                scale: 1,
                borderRadius: "0px",
                filter: "brightness(1)",
              }
      }
      transition={
        prefersReduced
          ? { duration: 0.15 }
          : { type: "spring", stiffness: 360, damping: 32, mass: 0.85 }
      }
      style={{ transformOrigin: "50% 18%" }}
      className={cn(
        "min-h-0 flex-1 overflow-x-clip will-change-transform",
        receded && "pointer-events-none overflow-hidden select-none",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
