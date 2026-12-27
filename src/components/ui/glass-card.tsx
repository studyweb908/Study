"use client";

import type { HTMLAttributes } from "react";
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
  ...props
}: GlassCardProps) {
  return (
    <div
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
