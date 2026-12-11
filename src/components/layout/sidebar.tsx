"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, Upload } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { mainNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const railNavItems = mainNav.filter((item) => item.href !== "/settings");

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const settingsActive = pathname === "/settings" || pathname.startsWith("/settings/");

  return (
    <aside
      aria-label="StudyWeb workspace rail"
      className={cn(
        "hidden md:flex my-3 ml-3 w-[74px] shrink-0 flex-col items-center justify-between rounded-[28px] bg-[var(--rail-bg)] py-4",
        "border border-[var(--panel-border)]"
      )}
    >
      <div className="flex flex-col items-center gap-3">
        <Link
          href="/dashboard"
          prefetch={false}
          aria-label="StudyWeb Home"
          title="StudyWeb"
          className="flex h-11 w-11 items-center justify-center transition-transform hover:scale-105"
        >
          <BrandEmblem className="h-9 w-9" />
        </Link>

        <Link
          href="/notes"
          prefetch={false}
          aria-label="Quick upload notes"
          title="Upload Notes"
          className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-solid)] text-foreground shadow-sm transition hover:scale-105"
        >
          <Upload className="h-4 w-4" />
          <span
            className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#ef8a8d]"
            aria-hidden="true"
          />
        </Link>
      </div>

      <nav
        className="scrollbar-none my-3 flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto px-2 py-1"
        aria-label="Main navigation"
      >
        {railNavItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              title={item.label}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-150",
                active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-md"
                  : "bg-[var(--surface-solid)] text-foreground/75 shadow-xs hover:scale-105 hover:text-foreground"
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col items-center gap-2.5 pt-1">
        <Link
          href="/settings"
          prefetch={false}
          aria-label="Settings"
          title="Settings"
          aria-current={settingsActive ? "page" : undefined}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full transition-all",
            settingsActive
              ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-md"
              : "bg-[var(--surface-solid)] text-foreground/75 shadow-xs hover:scale-105 hover:text-foreground"
          )}
        >
          <Settings className="h-[18px] w-[18px]" />
        </Link>

        <Link
          href="/settings"
          prefetch={false}
          aria-label="Profile settings"
          title={user?.name || "Demo Student"}
          className="rounded-full transition-transform hover:scale-105"
        >
          <UserAvatar name={user?.name} avatar={user?.avatar} size="sm" />
        </Link>
      </div>
    </aside>
  );
}
