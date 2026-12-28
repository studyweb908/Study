"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, Shield, X } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { isUpperStudyGroupBoundary, mainNav } from "@/lib/navigation";
import { getSectionTheme } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

interface MobileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileSidebar({ isOpen, onClose }: MobileSidebarProps) {
  const pathname = usePathname();
  const { user, requestLogout } = useAuth();
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      onClose();
    }
  }, [pathname, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45"
          />

          <motion.aside
            aria-label="Mobile navigation drawer"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex w-[280px] max-w-[85vw] flex-col justify-between border-r border-[var(--panel-divider)] bg-[var(--surface-solid)] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--panel-divider)] pb-4">
              <Link
                href="/dashboard"
                prefetch={false}
                onClick={onClose}
                className="flex items-center gap-2.5"
              >
                <BrandEmblem className="h-8 w-8" />
                <span className="text-base font-bold tracking-tight text-foreground">
                  StudyWeb
                </span>
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav
              className="scrollbar-none my-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-2"
              aria-label="Mobile navigation"
            >
              {mainNav.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const sectionTheme = getSectionTheme(item.href);
                return (
                  <Fragment key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={onClose}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                        active
                          ? "bg-[var(--primary)] font-semibold text-[var(--primary-fg)] shadow-sm"
                          : "text-foreground/85 hover:bg-[var(--panel-hover)] hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-5 w-5 shrink-0",
                          !active && sectionTheme.iconClass
                        )}
                      />
                      <span>{item.label}</span>
                    </Link>
                    {isUpperStudyGroupBoundary(item.href) ? (
                      <div
                        role="separator"
                        aria-hidden="true"
                        data-testid="mobile-sidebar-study-group-divider"
                        className="my-1.5 mx-2 h-px shrink-0 bg-[var(--panel-divider)]"
                      />
                    ) : null}
                  </Fragment>
                );
              })}
              {user?.isAdmin ? (
                <Link
                  href="/admin"
                  prefetch={false}
                  onClick={onClose}
                  data-testid="mobile-sidebar-admin-link"
                  className={cn(
                    "mt-1 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                    pathname === "/admin" || pathname.startsWith("/admin/")
                      ? "bg-[var(--primary)] font-semibold text-[var(--primary-fg)] shadow-sm"
                      : "text-foreground/85 hover:bg-[var(--panel-hover)] hover:text-foreground"
                  )}
                >
                  <Shield
                    className={cn(
                      "h-5 w-5 shrink-0",
                      !(pathname === "/admin" || pathname.startsWith("/admin/")) &&
                        "text-indigo-600 dark:text-indigo-400"
                    )}
                  />
                  <span>Admin Panel</span>
                </Link>
              ) : null}
            </nav>

            <div className="space-y-2 border-t border-[var(--panel-divider)] pb-[env(safe-area-inset-bottom)] pt-3">
              <Link
                href="/settings"
                prefetch={false}
                onClick={onClose}
                className="flex min-h-11 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[var(--panel-hover)]"
              >
                <UserAvatar
                  name={user?.name}
                  avatar={user?.avatar}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user?.name || "Demo Student"}
                  </p>
                  <p className="truncate text-xs text-muted">
                    Profile &amp; Settings
                  </p>
                </div>
              </Link>

              <button
                type="button"
                data-testid="mobile-sidebar-logout-button"
                onClick={() => {
                  onClose();
                  requestLogout();
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/8 px-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-500/15 dark:text-red-400"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
