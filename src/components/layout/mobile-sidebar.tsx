"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { mainNav } from "@/lib/navigation";
import { getSectionTheme } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

interface MobileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileSidebar({ isOpen, onClose }: MobileSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  useEffect(() => {
    onClose();
  }, [pathname]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="relative flex w-[280px] flex-col justify-between border-r border-[var(--panel-divider)] bg-[var(--surface)] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--panel-divider)]">
              <Link
                href="/dashboard"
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground"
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
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)] font-semibold shadow-sm"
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
                );
              })}
            </nav>

            <div className="border-t border-[var(--panel-divider)] pt-3">
              <Link
                href="/settings"
                onClick={onClose}
                className="flex items-center gap-3 rounded-xl p-2 hover:bg-[var(--panel-hover)] transition-colors"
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
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
