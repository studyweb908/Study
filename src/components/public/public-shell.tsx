import { AmbientGlassCanvas } from "@/components/layout/route-transition";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";
import { PublicScrollProvider } from "@/components/public/scroll-reveal";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <PublicScrollProvider>
      <div className="relative flex min-h-dvh flex-col">
        <AmbientGlassCanvas />
        <div className="relative z-10 flex flex-1 flex-col">
          <PublicNav />
          <main className="relative flex-1">
            <PublicErrorBoundary>{children}</PublicErrorBoundary>
          </main>
          <PublicFooter />
        </div>
      </div>
    </PublicScrollProvider>
  );
}
