import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="scrollbar-thin relative flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-[var(--background)] text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div
          className="ambient-orb-a absolute -left-24 -top-24 h-80 w-80 rounded-full blur-[120px]"
          style={{ background: "var(--orb-1)" }}
        />
        <div
          className="ambient-orb-b absolute right-0 top-1/4 h-96 w-96 rounded-full blur-[130px]"
          style={{ background: "var(--orb-2)" }}
        />
        <div
          className="ambient-orb-c absolute bottom-0 left-1/3 h-80 w-80 rounded-full blur-[120px]"
          style={{ background: "var(--orb-3)" }}
        />
      </div>

      <PublicNav />
      <main className="relative z-10 flex-1">
        <PublicErrorBoundary>{children}</PublicErrorBoundary>
      </main>
      <div className="relative z-10">
        <PublicFooter />
      </div>
    </div>
  );
}
