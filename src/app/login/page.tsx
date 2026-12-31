import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Login",
  description:
    "Sign in to your StudyWeb student account to access your dashboard, workspaces, AI Tutor, notes, quizzes, and flashcards.",
  alternates: { canonical: `${baseUrl}/login` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/login`,
    siteName: STUDYWEB_BRAND.name,
    title: "Sign in to StudyWeb",
    description:
      "Access your StudyWeb dashboard and AI-powered study workspace.",
  },
};

export default function LoginPage() {
  return (
    <AuthPageShell>
      <Suspense
        fallback={
          <div className="glass-panel min-h-[460px] rounded-2xl p-8 text-center text-sm text-muted flex items-center justify-center">
            Loading sign in...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthPageShell>
  );
}
