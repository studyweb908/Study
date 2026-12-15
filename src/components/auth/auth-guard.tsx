"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandEmblem } from "@/components/ui/brand-emblem";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, justLoggedOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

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

  if (loading || !user) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-[var(--background)] px-6 text-center text-foreground">
        <BrandEmblem className="h-10 w-10" />
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            {justLoggedOut
              ? "Signing you out..."
              : loading
                ? "Opening your workspace..."
                : "Redirecting to sign in..."}
          </span>
        </div>
      </div>
    );
  }

  return children;
}
