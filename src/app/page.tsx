import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { HomeAuthRedirect } from "@/components/public/home-auth-redirect";
import { HomeHero } from "@/components/public/home-hero";
import {
  FeatureShowcaseSection,
  FinalCtaSection,
  PricingAndPoliciesSection,
  WorkflowProofSection,
} from "@/components/public/home-sections";
import { MobileStickyCta } from "@/components/public/mobile-sticky-cta";
import { ProductPreviewSection } from "@/components/public/product-preview";
import { FaqAccordion } from "@/components/public/faq-accordion";
import {
  getSiteBaseUrl,
  STUDYWEB_BRAND,
  STUDYWEB_FAQS,
} from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: {
    absolute: "StudyWeb — AI-Powered Learning Platform for Students",
  },
  description:
    "Study smarter with your personal AI tutor, subject workspaces, smart notes, quizzes, flashcards, and study planner — all in one place on StudyWeb.",
  alternates: {
    canonical: `${baseUrl}/`,
  },
  openGraph: {
    type: "website",
    url: `${baseUrl}/`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb — Your Entire Learning Journey, Powered by AI",
    description: STUDYWEB_BRAND.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "StudyWeb — Your Entire Learning Journey, Powered by AI",
    description: STUDYWEB_BRAND.description,
  },
};

export default function HomePage() {
  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: STUDYWEB_BRAND.name,
    applicationCategory: "EducationalApplication",
    operatingSystem: "All",
    url: baseUrl,
    description: STUDYWEB_BRAND.description,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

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
    <HomeAuthRedirect>
      <PublicShell>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />

        <HomeHero />
        <FeatureShowcaseSection />
        <ProductPreviewSection />
        <WorkflowProofSection />
        <PricingAndPoliciesSection />

        <section
          id="faq"
          className="border-t border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
        >
          <div className="mx-auto max-w-4xl">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
                  FAQ
                </p>
                <h2 className="type-display font-display mt-2 text-balance font-semibold text-foreground">
                  Frequently asked questions.
                </h2>
              </div>
              <Link
                href="/faq"
                className="type-body inline-flex min-h-11 items-center gap-1.5 font-semibold text-[var(--primary)] hover:underline"
              >
                View all questions
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <FaqAccordion />
          </div>
        </section>

        <FinalCtaSection />
        <MobileStickyCta />
      </PublicShell>
    </HomeAuthRedirect>
  );
}
