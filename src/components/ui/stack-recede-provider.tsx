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
import {
  animate,
  motion,
  motionValue,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { getFeelTransition } from "@/lib/motion-feel";
import { cn } from "@/lib/utils";

const fallbackRecedeDepth = motionValue(0);

type StackRecedeContextValue = {
  receded: boolean;
  recedeDepth: MotionValue<number>;
  setLayerOpen: (id: string, open: boolean) => void;
  setDragDismissFraction: (fraction: number) => void;
  snapBackOpen: () => void;
};

const StackRecedeContext = createContext<StackRecedeContextValue>({
  receded: false,
  recedeDepth: fallbackRecedeDepth,
  setLayerOpen: () => {},
  setDragDismissFraction: () => {},
  snapBackOpen: () => {},
});

export function StackRecedeProvider({ children }: { children: ReactNode }) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const prefersReduced = useReducedMotion();
  const recedeDepth = useMotionValue(0);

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

  useEffect(() => {
    const controls = animate(
      recedeDepth,
      receded ? 1 : 0,
      getFeelTransition(prefersReduced, "sheet")
    );
    return () => controls.stop();
  }, [receded, prefersReduced, recedeDepth]);

  const setDragDismissFraction = useCallback(
    (fraction: number) => {
      const clamped = Math.max(0, Math.min(1, fraction));
      recedeDepth.set(1 - clamped);
    },
    [recedeDepth]
  );

  const snapBackOpen = useCallback(() => {
    animate(recedeDepth, 1, getFeelTransition(prefersReduced, "sheet"));
  }, [recedeDepth, prefersReduced]);

  return (
    <StackRecedeContext.Provider
      value={{ receded, recedeDepth, setLayerOpen, setDragDismissFraction, snapBackOpen }}
    >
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

export function useStackRecedeControls() {
  const { setDragDismissFraction, snapBackOpen } = useContext(StackRecedeContext);
  return { setDragDismissFraction, snapBackOpen };
}

/**
 * Wraps the active screen root so any opened modal bag/sheet scales the underlying screen
 * cleanly to 0.92 with rounded depth corners and a dimmed finish, tracking finger drag 1:1.
 */
export function StackRecedeSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { receded, recedeDepth } = useContext(StackRecedeContext);
  const prefersReduced = useReducedMotion();

  const scale = useTransform(
    recedeDepth,
    [0, 1],
    prefersReduced ? [1, 1] : [1, 0.92]
  );
  const radiusPx = useTransform(
    recedeDepth,
    [0, 1],
    prefersReduced ? [0, 0] : [0, 24]
  );
  const borderRadius = useMotionTemplate`${radiusPx}px`;
  const brightness = useTransform(
    recedeDepth,
    [0, 1],
    prefersReduced ? [1, 1] : [1, 0.72]
  );
  const filter = useMotionTemplate`brightness(${brightness})`;
  const opacity = useTransform(
    recedeDepth,
    [0, 1],
    prefersReduced ? [1, 0.76] : [1, 1]
  );

  return (
    <motion.div
      data-testid="stack-recede-surface"
      data-receded={receded ? "true" : "false"}
      style={{
        transformOrigin: "50% 18%",
        scale,
        borderRadius,
        filter,
        opacity,
      }}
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
