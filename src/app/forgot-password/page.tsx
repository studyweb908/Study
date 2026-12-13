import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Forgot Password — StudyWeb",
  description:
    "Request a secure password reset for your StudyWeb student account.",
  alternates: { canonical: `${baseUrl}/forgot-password` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/forgot-password`,
    siteName: STUDYWEB_BRAND.name,
    title: "Forgot Password — StudyWeb",
    description: "Recover access to your StudyWeb student account.",
  },
};

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell>
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
