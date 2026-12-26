"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import dynamic from "next/dynamic";
import { LogOut, Moon, Search, Settings, Sun, User } from "lucide-react";
import { Button } from "@/components/ui/button";

const GlobalSearchModal = dynamic(
  () => import("@/components/layout/global-search-modal").then((m) => m.GlobalSearchModal),
  { ssr: false }
);
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { isDemoEmail } from "@/lib/demo-seed";
import { cn } from "@/lib/utils";

const menuContent = "dropdown-panel";

const menuItem =
  "dropdown-item flex items-center gap-2 px-3 py-2 text-sm text-foreground";

export function TopBarActions() {
  const { user, requestLogout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);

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

      {searchOpen ? (
        <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
