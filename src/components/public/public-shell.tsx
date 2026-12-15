import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";
import { PublicScrollProvider } from "@/components/public/scroll-reveal";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <PublicScrollProvider>
      <PublicNav />
      <main className="relative flex-1">
        <PublicErrorBoundary>{children}</PublicErrorBoundary>
      </main>
      <PublicFooter />
    </PublicScrollProvider>
  );
}
