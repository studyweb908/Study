import { AmbientGlassCanvas } from "@/components/layout/route-transition";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";
import { PublicScrollProvider } from "@/components/public/scroll-reveal";
import {
  StackRecedeProvider,
  StackRecedeSurface,
} from "@/components/ui/stack-recede-provider";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <PublicScrollProvider>
      <StackRecedeProvider>
        <div className="relative flex min-h-dvh flex-col bg-black/5 dark:bg-black/40">
          <AmbientGlassCanvas />
          <StackRecedeSurface className="relative z-10 flex flex-1 flex-col">
            <PublicNav />
            <main className="relative flex-1">
              <PublicErrorBoundary>{children}</PublicErrorBoundary>
            </main>
            <PublicFooter />
          </StackRecedeSurface>
        </div>
      </StackRecedeProvider>
    </PublicScrollProvider>
  );
}
