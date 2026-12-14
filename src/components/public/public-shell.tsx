import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";
import { PublicScrollProvider } from "@/components/public/scroll-reveal";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <PublicScrollProvider>
      <div
        aria-hidden="true"
        className="editorial-grid-bg pointer-events-none fixed inset-0 z-0 opacity-60 dark:opacity-40"
      />

      <PublicNav />
      <main className="relative z-10 flex-1">
        <PublicErrorBoundary>{children}</PublicErrorBoundary>
      </main>
      <div className="relative z-10">
        <PublicFooter />
      </div>
    </PublicScrollProvider>
  );
}
