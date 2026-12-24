"use client";

import type { HTMLAttributes, PointerEvent } from "react";
import { useCallback, useRef } from "react";
import { cn } from "@/lib/utils";

type GlassCardProps = HTMLAttributes<HTMLDivElement> & {
  glow?: boolean;
  interactive?: boolean;
  sheen?: boolean;
};

export function GlassCard({
  className,
  glow,
  interactive = false,
  sheen = true,
  children,
  onPointerMove,
  ...props
}: GlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (sheen && e.pointerType !== "touch" && cardRef.current) {
        const rect = cardRef.current.getBoundingClientRect();
        cardRef.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        cardRef.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
      }
      onPointerMove?.(e);
    },
    [onPointerMove, sheen]
  );

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      className={cn(
        "glass-panel relative flex min-w-0 flex-col overflow-hidden rounded-xl p-3 sm:rounded-2xl sm:p-4",
        interactive && "glass-interactive",
        glow && "ring-1 ring-[var(--glass-specular)]",
        className
      )}
      {...props}
    >
      {sheen ? <span aria-hidden="true" className="glass-sheen" /> : null}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
