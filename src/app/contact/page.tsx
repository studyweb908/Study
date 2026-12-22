import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { ContactForm } from "@/components/public/contact-form";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Contact Us — Support & Inquiries",
  description:
    "Send questions, feedback, or technical support inquiries to the StudyWeb team through our validated contact form.",
  alternates: { canonical: `${baseUrl}/contact` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/contact`,
    siteName: STUDYWEB_BRAND.name,
    title: "Contact StudyWeb",
    description:
      "Reach out with questions, feature feedback, or account support inquiries.",
  },
};

export default function ContactPage() {
  return (
    <PublicShell>
      <section className="px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-muted">Contact Us</p>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Get in Touch With StudyWeb
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
            Have a question about your student workspace, account access, or
            platform capabilities? Send a message below.
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto grid max-w-5xl gap-6 sm:gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <PublicErrorBoundary compact>
              <ContactForm />
            </PublicErrorBoundary>
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 sm:p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-foreground">
                Validated &amp; Spam-Protected
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Messages are checked for required fields, honeypot spam
                detection, and rate limits on the server. If outbound delivery
                (such as{" "}
                <code className="font-mono text-xs text-foreground">
                  CONTACT_WEBHOOK_URL
                </code>
                ) is not configured yet, StudyWeb will tell you openly rather
                than pretending your message was delivered.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 sm:p-6">
              <h2 className="text-base font-bold text-foreground">
                Quick Self-Help Links
              </h2>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <Link
                    href="/faq"
                    className="inline-flex min-h-10 items-center text-foreground hover:underline"
                  >
                    Browse Frequently Asked Questions &rarr;
                  </Link>
                </li>
                <li>
                  <Link
                    href="/forgot-password"
                    className="inline-flex min-h-10 items-center text-foreground hover:underline"
                  >
                    Reset a forgotten password &rarr;
                  </Link>
                </li>
                <li>
                  <Link
                    href="/features"
                    className="inline-flex min-h-10 items-center text-foreground hover:underline"
                  >
                    Explore StudyWeb features &rarr;
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </PublicShell>
  );
}
