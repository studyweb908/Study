"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandEmblem } from "@/components/ui/brand-emblem";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, justLoggedOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [showShellSkeleton, setShowShellSkeleton] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      if (justLoggedOut) {
        router.replace("/");
        return;
      }
      const target =
        pathname && pathname.startsWith("/") && pathname !== "/login"
          ? `/login?next=${encodeURIComponent(pathname)}`
          : "/login";
      router.replace(target);
    }
  }, [loading, user, justLoggedOut, pathname, router]);

  useEffect(() => {
    if (!loading && user) {
      setShowShellSkeleton(false);
      return;
    }
    const timer = window.setTimeout(() => setShowShellSkeleton(true), 200);
    return () => window.clearTimeout(timer);
  }, [loading, user]);

  if (loading || !user) {
    return (
      <div
        aria-live="polite"
        aria-busy="true"
        className="flex h-dvh w-full bg-[var(--background)] text-foreground"
      >
        <span className="sr-only">
          {justLoggedOut
            ? "Signing you out..."
            : loading
              ? "Opening your workspace..."
              : "Redirecting to sign in..."}
        </span>
        {showShellSkeleton ? (
          <div className="flex w-full gap-4 p-4 sm:p-6">
            <div className="hidden w-16 shrink-0 flex-col items-center gap-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] py-4 md:flex">
              <BrandEmblem className="h-8 w-8 opacity-75" />
              <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
              <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
              <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-6">
              <div className="skeleton-shimmer h-40 w-full rounded-3xl" />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <div className="skeleton-shimmer h-56 rounded-2xl" />
                <div className="skeleton-shimmer h-56 rounded-2xl" />
                <div className="skeleton-shimmer hidden h-56 rounded-2xl lg:block" />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return children;
}
