"use client";

import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type GlassCardProps = HTMLAttributes<HTMLDivElement> & {
  glow?: boolean;
  interactive?: boolean;
  sheen?: boolean;
  layer?: 1 | 2 | 3;
};

export function GlassCard({
  className,
  glow,
  interactive = false,
  sheen = true,
  layer = 2,
  children,
  ...props
}: GlassCardProps) {
  const layerClass =
    layer === 3
      ? "glass-layer-3 glass-stage"
      : layer === 1
        ? "glass-layer-1"
        : "glass-layer-2 glass-panel";

  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-2xl p-4 sm:p-6",
        layerClass,
        interactive && "glass-interactive",
        glow && "ring-1 ring-[var(--glass-specular)]",
        className
      )}
      {...props}
    >
      {sheen && layer >= 2 ? <span aria-hidden="true" className="glass-sheen" /> : null}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
