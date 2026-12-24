"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Bell, LogOut, Moon, Search, Settings, Sun, User } from "lucide-react";
import { GlobalSearchModal } from "@/components/layout/global-search-modal";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { isDemoEmail } from "@/lib/demo-seed";
import { cn } from "@/lib/utils";

const menuContent = "dropdown-panel";

const menuItem =
  "dropdown-item flex items-center gap-2 px-3 py-2 text-sm text-foreground";

function timeAgo(iso: string) {
  if (typeof window === "undefined") return "";
  const d = Date.now() - new Date(iso).getTime();
  const h = Math.floor(d / 3600000);
  if (h < 1) return "Just now";
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function TopBarActions() {
  const router = useRouter();
  const { user, requestLogout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    dismissNotification,
    markAllAsRead,
    refreshFromProgress,
    pushSupported,
    permissionStatus,
    pushSubscribed,
    pushBusy,
    enableBrowserNotifications,
  } = useNotifications();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openNotification(id: string, href: string) {
    dismissNotification(id);
    router.push(href);
  }

  return (
    <>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          data-testid="global-search-trigger"
          className="h-9 w-9 shrink-0 gap-1.5 px-0 sm:h-8 sm:w-auto sm:px-2.5"
          aria-label="Global search (Ctrl+K)"
          title="Search across all workspaces (Ctrl+K / Cmd+K)"
          onClick={() => setSearchOpen(true)}
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden text-xs font-medium text-muted sm:inline">Search</span>
          <kbd className="hidden rounded border border-[var(--panel-border)] bg-[var(--surface-solid)] px-1.5 py-0.5 font-mono text-[10px] text-muted md:inline-block">
            ⌘K
          </kbd>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="hidden h-9 w-9 shrink-0 min-[390px]:inline-flex sm:h-8 sm:w-8"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

      <DropdownMenu.Root
        modal={false}
        onOpenChange={(open) => {
          if (open) void refreshFromProgress();
        }}
      >
        <DropdownMenu.Trigger asChild>
          <Button type="button" variant="secondary" size="icon" className="relative h-9 w-9 shrink-0 sm:h-8 sm:w-8" aria-label="Notifications">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-[var(--primary-fg)]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className={cn(menuContent, "w-[min(92vw,22rem)] max-w-sm")}
            align="end"
            sideOffset={8}
            collisionPadding={12}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <p className="text-xs font-medium text-muted">Notifications</p>
              {notifications.length > 0 ? (
                <button
                  type="button"
                  className="min-h-8 px-1 text-xs font-medium text-accent hover:underline sm:text-[10px]"
                  onClick={() => markAllAsRead()}
                >
                  Mark all as read
                </button>
              ) : null}
            </div>
            {pushSupported && permissionStatus !== "denied" && !pushSubscribed ? (
              <div className="mx-2 mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-2">
                <span className="text-[11px] leading-snug text-muted">
                  Get alerts even when browser is closed
                </span>
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void enableBrowserNotifications()}
                  className="min-h-8 shrink-0 rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {pushBusy ? "Enabling..." : "Enable"}
                </button>
              </div>
            ) : null}
            <div className="max-h-[55dvh] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-3 pb-3 text-sm text-muted">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <DropdownMenu.Item
                    key={n.id}
                    className="dropdown-item px-3 py-2.5 text-sm"
                    onSelect={(e) => {
                      e.preventDefault();
                      openNotification(n.id, n.href || "/activity");
                    }}
                  >
                    <p className="font-medium">{n.action}</p>
                    <p className="line-clamp-1 text-xs text-muted">{n.subject}</p>
                    <p className="mt-0.5 text-[10px] text-muted">{timeAgo(n.time)}</p>
                  </DropdownMenu.Item>
                ))
              )}
            </div>
            <DropdownMenu.Item asChild>
              <Link
                href="/activity"
                prefetch={false}
                className="dropdown-item flex min-h-10 items-center justify-center border-t border-[var(--panel-divider)] px-3 py-2 text-center text-xs font-medium text-accent"
              >
                View all activity
              </Link>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-2 ring-transparent transition hover:ring-foreground/25 sm:h-8 sm:w-8"
            aria-label="Profile and account"
          >
            <UserAvatar name={user?.name} avatar={user?.avatar} size="sm" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className={cn(menuContent, "w-[min(86vw,15rem)]")}
            align="end"
            sideOffset={8}
            collisionPadding={12}
          >
            <div className="border-b border-[var(--panel-divider)] px-3 py-2">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium">{user?.name || "Demo Student"}</p>
                {isDemoEmail(user?.email) ? (
                  <span className="shrink-0 rounded-md border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                    Demo
                  </span>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
            <DropdownMenu.Item
              className={cn(menuItem, "min-[390px]:hidden")}
              onSelect={() => toggleTheme()}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light theme" : "Dark theme"}
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild>
              <Link
                href="/settings"
                prefetch={false}
                className={menuItem}
              >
                <User className="h-4 w-4" />
                Profile
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild>
              <Link
                href="/settings"
                prefetch={false}
                className={menuItem}
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item
              className={menuItem}
              onSelect={() => {
                requestLogout();
              }}
            >
              <LogOut className="h-4 w-4" />
              Log out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
