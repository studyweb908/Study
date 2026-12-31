import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Sign Up — Create Your Free Account",
  description:
    "Create your free StudyWeb student account to start studying with your personal AI tutor, workspaces, notes, quizzes, and flashcards.",
  alternates: { canonical: `${baseUrl}/signup` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/signup`,
    siteName: STUDYWEB_BRAND.name,
    title: "Create Your StudyWeb Student Account",
    description:
      "Sign up free to enter your StudyWeb dashboard and AI-powered study tools.",
  },
};

export default function SignupPage() {
  return (
    <AuthPageShell>
      <Suspense
        fallback={
          <div className="glass-panel min-h-[520px] rounded-2xl p-8 text-center text-sm text-muted flex items-center justify-center">
            Loading registration...
          </div>
        }
      >
        <SignupForm />
      </Suspense>
    </AuthPageShell>
  );
}
