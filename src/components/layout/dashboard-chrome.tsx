"use client";

import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import {
  PageHeaderProvider,
  usePageHeader,
} from "@/components/layout/page-header-context";
import { TopBarActions } from "@/components/layout/top-bar-actions";
import {
  AmbientGlassCanvas,
  RouteSlideViewport,
} from "@/components/layout/route-transition";
import { AuthGuard } from "@/components/auth/auth-guard";
import { NotificationProvider } from "@/components/providers/notification-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

function DashboardTopBar() {
  const { pageHeader } = usePageHeader();

  return (
    <header
      className={cn(
        "relative z-20 shrink-0 items-center gap-2.5 border-b border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-2.5 backdrop-blur-2xl sm:gap-3 sm:px-6",
        pageHeader ? "flex" : "flex md:hidden"
      )}
    >
      <Link
        href="/dashboard"
        prefetch={false}
        aria-label="StudyWeb Dashboard"
        className="flex shrink-0 items-center gap-2 md:hidden"
      >
        <BrandEmblem className="h-8 w-8" />
        {!pageHeader ? (
          <span className="text-base font-bold tracking-tight text-foreground">
            StudyWeb
          </span>
        ) : null}
      </Link>
      <div className="min-w-0 flex-1">{pageHeader}</div>
      <div className="shrink-0">
        <TopBarActions />
      </div>
    </header>
  );
}

export function DashboardChrome({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthGuard>
        <ThemeProvider>
          <NotificationProvider>
            <PageHeaderProvider>
              <div className="relative flex h-dvh max-h-dvh w-full overflow-hidden bg-[var(--background)]">
                <AmbientGlassCanvas />
                <Sidebar />
                <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--chrome-main)]">
                  <DashboardTopBar />
                  <main className="min-h-0 flex-1 overflow-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
                    <RouteSlideViewport>{children}</RouteSlideViewport>
                  </main>
                </div>
                <MobileBottomNav />
              </div>
            </PageHeaderProvider>
          </NotificationProvider>
        </ThemeProvider>
      </AuthGuard>
    </MotionConfig>
  );
}
