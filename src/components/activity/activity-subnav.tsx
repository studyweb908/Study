"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const links = [
  { label: "Analytics", href: "/progress" },
  { label: "Weak topics", href: "/progress/weak-topics" },
];

type ActivitySubNavProps = {
  embedded?: boolean;
};

export function ActivitySubNav({ embedded }: ActivitySubNavProps = {}) {
  const pathname = usePathname();

  return (
    <div
      className={cn(
        "border-b border-[var(--panel-divider)] pb-3.5",
        embedded ? "mb-4" : undefined
      )}
    >
      <nav
        className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 backdrop-blur-xl"
        aria-label="Progress and weak topics"
      >
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              className={cn(
                "relative inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-xl px-4 py-1.5 text-sm font-medium transition-colors sm:min-h-0",
                active
                  ? "text-[var(--primary-fg)]"
                  : "text-muted hover:text-foreground"
              )}
            >
              {active ? (
                <motion.span
                  layoutId="progress-subnav-indicator"
                  transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.7 }}
                  className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--primary)] shadow-sm"
                />
              ) : null}
              <span className="relative z-10">{link.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
