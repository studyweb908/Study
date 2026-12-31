"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

const DESKTOP_NAV_LINKS = [
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/faq" },
];

const MOBILE_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/features" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/faq" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function PublicNav() {
  const pathname = usePathname();
  const { user, loading, requestLogout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    try {
      const stored =
        localStorage.getItem("studyweb_theme") ||
        localStorage.getItem("studymind_theme");
      const current = document.documentElement.dataset.theme;
      const resolved =
        stored === "dark" || stored === "light"
          ? stored
          : current === "dark" || current === "light"
          ? current
          : "light";
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
      setTheme(resolved);
    } catch {
      // Ignore storage errors
    }
  }, [pathname]);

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
      // Ignore storage failures
    }
  }

  function handleLogout() {
    setMobileOpen(false);
    requestLogout();
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--panel-border)] bg-[var(--background)]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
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
          className="hidden items-center gap-7 md:flex"
        >
          {DESKTOP_NAV_LINKS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors duration-150",
                  active
                    ? "font-semibold text-foreground underline decoration-[var(--primary)] decoration-2 underline-offset-8"
                    : "text-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            }
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:h-9 md:w-9"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          {!loading && user ? (
            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] px-3 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
              <Link
                href="/dashboard"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div
          data-testid="mobile-public-drawer"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-lg md:hidden"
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
                    "flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors duration-150",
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
              <>
                <Link
                  href="/dashboard"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] px-4 text-sm font-medium text-foreground hover:bg-[var(--panel-hover)]"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex min-h-11 items-center justify-center rounded-xl border border-[var(--panel-border)] px-4 text-sm font-medium text-foreground"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
