import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { FaqAccordion } from "@/components/public/faq-accordion";
import {
  getSiteBaseUrl,
  STUDYWEB_BRAND,
  STUDYWEB_FAQS,
} from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "FAQ — Frequently Asked Questions",
  description:
    "Find answers to common questions about StudyWeb's AI Tutor, document uploads, quizzes, flashcards, accounts, pricing, and security.",
  alternates: { canonical: `${baseUrl}/faq` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/faq`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb FAQ",
    description:
      "Answers to common questions about using StudyWeb for AI-assisted studying.",
  },
};

export default function FaqPage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: STUDYWEB_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <section className="px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-sm font-medium text-muted">FAQ</p>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
            Clear answers about StudyWeb&apos;s tools, student accounts, data
            security, and how the platform connects to your personal study
            dashboard.
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <FaqAccordion showFilters />

          <div className="glass-panel mt-10 flex flex-col items-stretch justify-between gap-4 rounded-2xl p-5 sm:mt-12 sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                Still have a question?
              </h2>
              <p className="mt-1 text-sm text-muted">
                Send us a message on the Contact Us page or create your free
                account to explore StudyWeb firsthand.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/contact"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] sm:h-10 sm:w-auto"
              >
                Contact Us
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 sm:h-10 sm:w-auto"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
