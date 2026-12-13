import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Reset Password — StudyWeb",
  description:
    "Set a new password for your StudyWeb student account using a verified reset link.",
  alternates: { canonical: `${baseUrl}/reset-password` },
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    url: `${baseUrl}/reset-password`,
    siteName: STUDYWEB_BRAND.name,
    title: "Reset Password — StudyWeb",
    description: "Update your StudyWeb account password.",
  },
};

export default function ResetPasswordPage() {
  return (
    <AuthPageShell>
      <Suspense
        fallback={
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-muted">
            Loading password reset...
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthPageShell>
  );
}
