"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AuthToast } from "@/components/auth/auth-toast";
import { AuthProvider } from "@/components/providers/auth-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    try {
      const stored =
        localStorage.getItem("studyweb_theme") ||
        localStorage.getItem("studymind_theme");
      if (stored === "dark" || stored === "light") {
        document.documentElement.dataset.theme = stored;
        document.documentElement.style.colorScheme = stored;
      }
    } catch {
      // Ignore storage access errors
    }
  }, [pathname]);

  return (
    <AuthProvider>
      {children}
      <AuthToast />
    </AuthProvider>
  );
}
