"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { useAuth } from "@/components/providers/auth-provider";
import { ScrollProgressRail } from "@/components/public/scroll-reveal";
import { cn } from "@/lib/utils";

const DESKTOP_NAV_LINKS = [
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

const MOBILE_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
];

export function PublicNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const prefersReduced = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === "dark" || current === "light") {
      setTheme(current);
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try {
      localStorage.setItem("studyweb_theme", next);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--panel-border)] bg-[var(--background)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <BrandEmblem className="h-8 w-8 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-tight text-foreground">
            StudyWeb
          </span>
        </Link>

        <nav
          data-testid="desktop-public-nav"
          aria-label="Primary public navigation"
          className="hidden items-center gap-5 md:flex lg:gap-7"
        >
          {DESKTOP_NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors duration-150",
                  active
                    ? "font-semibold text-foreground"
                    : "text-muted hover:text-foreground"
                )}
              >
                {item.label}
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[var(--primary)]"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 lg:gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface)] text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:h-9 md:w-9"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          {!loading && user ? (
            <Link
              href="/dashboard"
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--primary)] px-3.5 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:inline-flex lg:h-10 lg:px-4"
            >
              Open StudyWeb
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <div className="hidden items-center gap-1.5 md:flex lg:gap-2">
              <Link
                href="/login"
                className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] lg:h-10 lg:px-3.5"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--primary)] px-3.5 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] lg:h-10 lg:px-4"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          <button
            type="button"
            data-testid="mobile-menu-button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface)] text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <ScrollProgressRail />

      <AnimatePresence initial={false}>
        {mobileOpen ? (
          <motion.div
            key="mobile-drawer"
            data-testid="mobile-public-drawer"
            initial={prefersReduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 pb-6 pt-3 shadow-lg md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {MOBILE_NAV_LINKS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium transition-colors duration-150",
                      active
                        ? "bg-[var(--section-tint)] font-semibold text-[var(--primary)]"
                        : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--panel-divider)] pt-4">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
                >
                  Open StudyWeb
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="flex min-h-11 items-center justify-center rounded-lg border border-[var(--panel-border)] px-4 text-sm font-medium text-foreground"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
