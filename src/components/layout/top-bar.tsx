"use client";

type TopBarProps = {
  title: string;
  subtitle?: string;
};

export function TopBar({ title, subtitle }: TopBarProps) {
  return (
    <div className="min-w-0 py-0.5">
      <h1 className="truncate text-[15px] font-bold tracking-tight text-[var(--section-heading)] sm:text-lg">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-0.5 hidden truncate text-xs text-muted sm:block">{subtitle}</p>
      ) : null}
    </div>
  );
}
