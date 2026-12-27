"use client";

import type { ReactNode } from "react";

type TopBarProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function TopBar({ title, subtitle, action }: TopBarProps) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 py-0.5">
      <div className="min-w-0">
        <h1 className="truncate text-[15px] font-bold tracking-tight text-[var(--section-heading)] sm:text-lg">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-0.5 hidden truncate text-xs text-muted sm:block">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
