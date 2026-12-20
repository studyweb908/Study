"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { useAuth } from "@/components/providers/auth-provider";
import { getToken } from "@/lib/api";
import { shouldRedirectHomeToDashboard } from "@/lib/auth-redirect";

const subscribeNoop = () => () => {};

function getHasStoredTokenSnapshot(): boolean {
  return Boolean(getToken());
}

function getServerHasStoredTokenSnapshot(): boolean {
  return false;
}

export function HomeAuthRedirect({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading, justLoggedOut } = useAuth();
  const hasToken = useSyncExternalStore(
    subscribeNoop,
    getHasStoredTokenSnapshot,
    getServerHasStoredTokenSnapshot
  );

  const shouldHoldOrRedirect = shouldRedirectHomeToDashboard({
    user,
    loading,
    hasToken,
    justLoggedOut,
  });

  useEffect(() => {
    if (!justLoggedOut && user) {
      router.replace("/dashboard");
    }
  }, [user, justLoggedOut, router]);

  if (shouldHoldOrRedirect) {
    return (
      <div
        data-testid="home-auth-redirect"
        className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 bg-[var(--background)] px-6 text-center text-foreground"
      >
        <BrandEmblem className="h-10 w-10" />
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Opening your StudyWeb dashboard...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
