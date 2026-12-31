"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Menu } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";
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
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { NotificationProvider } from "@/components/providers/notification-provider";
import { FocusTimerProvider } from "@/components/providers/focus-timer-provider";
import { StudyTimeProvider } from "@/components/providers/study-time-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import {
  StackRecedeProvider,
  StackRecedeSurface,
} from "@/components/ui/stack-recede-provider";

const OnboardingModal = dynamic(
  () => import("@/components/auth/onboarding-modal").then((m) => m.OnboardingModal),
  { ssr: false }
);
const WelcomeBackOverlay = dynamic(
  () => import("@/components/dashboard/welcome-back-overlay").then((m) => m.WelcomeBackOverlay),
  { ssr: false }
);
import {
  BackgroundUploadDock,
  WorkspaceUploadProvider,
} from "@/components/providers/workspace-upload-provider";
import { getSectionThemeId } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

function DashboardTopBar({ onOpenMobileSidebar }: { onOpenMobileSidebar: () => void }) {
  const { pageHeader } = usePageHeader();

  return (
    <header
      className={cn(
        "relative z-20 shrink-0 items-center gap-2 border-b border-[var(--panel-divider)] bg-[var(--rail-bg)] px-4 py-2 backdrop-blur-md sm:gap-4 sm:px-6",
        pageHeader ? "flex" : "flex md:hidden"
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 hidden h-[2px] bg-[var(--primary)] opacity-85 transition-colors duration-300 md:block"
      />
      <button
        type="button"
        onClick={onOpenMobileSidebar}
        aria-label="Open navigation menu"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition-colors hover:bg-[var(--panel-hover)] md:hidden"
      >
        <Menu className="h-4 w-4" />
      </button>
      {!pageHeader ? (
        <Link
          href="/dashboard"
          prefetch={false}
          aria-label="StudyWeb Dashboard"
          className="flex shrink-0 items-center gap-2 md:hidden"
        >
          <BrandEmblem className="h-7 w-7" />
          <span className="text-sm font-bold tracking-tight text-foreground">
            StudyWeb
          </span>
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">{pageHeader}</div>
      <div className="shrink-0">
        <TopBarActions />
      </div>
    </header>
  );
}

export function DashboardChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const sectionId = getSectionThemeId(pathname);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const handleOpenMobileSidebar = useCallback(() => setMobileSidebarOpen(true), []);
  const handleCloseMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);

  return (
    <MotionConfig reducedMotion="user">
      <AuthGuard>
        <ThemeProvider>
          <NotificationProvider>
            <StudyTimeProvider>
              <FocusTimerProvider>
                <WorkspaceUploadProvider>
                  <PageHeaderProvider>
                    <StackRecedeProvider>
                      <div
                        data-section={sectionId}
                        data-testid="dashboard-chrome"
                        className="relative flex h-dvh max-h-dvh w-full overflow-hidden bg-[var(--background)]"
                      >
                        <AmbientGlassCanvas />
                        <StackRecedeSurface className="relative z-10 flex h-full w-full min-h-0 min-w-0">
                          <Sidebar />
                          <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--chrome-main)] transition-colors duration-300">
                            <DashboardTopBar onOpenMobileSidebar={handleOpenMobileSidebar} />
                            <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
                              <RouteSlideViewport>{children}</RouteSlideViewport>
                            </main>
                          </div>
                          <MobileBottomNav />
                        </StackRecedeSurface>
                        <MobileSidebar
                          isOpen={mobileSidebarOpen}
                          onClose={handleCloseMobileSidebar}
                        />
                        <FeatureErrorBoundary
                          title="Upload dock unavailable"
                          description="Your study workspace and background uploads remain unaffected."
                          resetLabel="Reload upload dock"
                        >
                          <BackgroundUploadDock />
                        </FeatureErrorBoundary>
                        <FeatureErrorBoundary
                          title="Onboarding wizard unavailable"
                          description="You can still access your dashboard and complete your study profile in Settings."
                          resetLabel="Retry onboarding"
                        >
                          <Suspense fallback={null}>
                            <OnboardingModal />
                          </Suspense>
                        </FeatureErrorBoundary>
                        <FeatureErrorBoundary
                          title="Welcome screen unavailable"
                          description="Continue directly to your dashboard."
                          resetLabel="Dismiss"
                        >
                          <Suspense fallback={null}>
                            <WelcomeBackOverlay />
                          </Suspense>
                        </FeatureErrorBoundary>
                      </div>
                    </StackRecedeProvider>
                  </PageHeaderProvider>
                </WorkspaceUploadProvider>
              </FocusTimerProvider>
            </StudyTimeProvider>
          </NotificationProvider>
        </ThemeProvider>
      </AuthGuard>
    </MotionConfig>
  );
}
