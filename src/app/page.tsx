import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { HomeHero } from "@/components/public/home-hero";
import {
  FeatureShowcaseSection,
  FinalCtaSection,
  HomeHowItWorksSection,
  LearningBenefitsSection,
  PricingAndPoliciesSection,
  ValuePropositionSection,
  WhyStudyWebSection,
} from "@/components/public/home-sections";
import { ProductPreviewSection } from "@/components/public/product-preview";
import { GuestStudyTools } from "@/components/public/guest-study-tools";
import { FaqAccordion } from "@/components/public/faq-accordion";
import { ScrollReveal } from "@/components/public/scroll-reveal";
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
      <ValuePropositionSection />
      <FeatureShowcaseSection />
      <HomeHowItWorksSection />
      <WhyStudyWebSection />
      <ProductPreviewSection />

      <PublicErrorBoundary
        compact
        fallbackTitle="Interactive preview is temporarily unavailable"
      >
        <ScrollReveal>
          <GuestStudyTools />
        </ScrollReveal>
      </PublicErrorBoundary>

      <LearningBenefitsSection />
      <PricingAndPoliciesSection />

      <section
        id="faq"
        className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
      >
        <ScrollReveal>
          <div className="mx-auto max-w-4xl">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                  08 &middot; FAQ
                </p>
                <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
                  Frequently asked questions.
                </h2>
              </div>
              <Link
                href="/faq"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:underline"
              >
                Browse searchable FAQ
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <FaqAccordion />
          </div>
        </ScrollReveal>
      </section>

      <FinalCtaSection />
    </PublicShell>
  );
}
