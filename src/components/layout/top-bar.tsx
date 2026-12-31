"use client";

import type { ReactNode } from "react";

type TopBarProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function TopBar({ title, subtitle, action }: TopBarProps) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <h1 className="type-title truncate font-bold text-[var(--section-heading)]">
          {title}
        </h1>
        {subtitle ? (
          <p className="type-caption mt-0.5 hidden truncate text-muted sm:block">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
