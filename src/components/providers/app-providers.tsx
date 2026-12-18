"use client";

import { AuthToast } from "@/components/auth/auth-toast";
import { AuthProvider } from "@/components/providers/auth-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <AuthToast />
    </AuthProvider>
  );
}
