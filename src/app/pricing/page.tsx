import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";
import { PricingInteractive } from "@/components/public/pricing-interactive";
import {
  getPricingPlans,
  getSiteBaseUrl,
  STUDYWEB_BRAND,
} from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Pricing — Free, Pro & Study Squad Plans",
  description:
    "Compare StudyWeb Free ($0), Pro Student, and Study Squad plans. Start free with AI Tutor, Subject Workspaces, Notes, Quizzes, Flashcards, and Mind Maps.",
  alternates: { canonical: `${baseUrl}/pricing` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/pricing`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb Pricing",
    description:
      "Simple student pricing: start learning free on StudyWeb or unlock unlimited Pro and Study Squad tools.",
  },
};

export default function PricingPage() {
  const { plans, billingConfigured } = getPricingPlans();
  const proPlan = plans.find((plan) => plan.id === "pro");

  return (
    <PublicShell>
      <section className="relative overflow-hidden px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle at 50% 45%, var(--orb-1), var(--orb-2), transparent 72%)" }}
        />
        <div className="relative mx-auto max-w-6xl">
          <p className="text-sm font-semibold text-[var(--primary)]">
            Pricing &middot; Built for students
          </p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Simple, Transparent Plans for Every Stage of Your Studies
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
            Start for $0 with full access to your personal StudyWeb workspace,
            AI Tutor, quizzes, and flashcards—then scale effortlessly when exams
            ramp up.
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <PricingInteractive
            proPriceOverride={billingConfigured ? proPlan?.priceLabel : undefined}
            billingConfigured={billingConfigured}
          />
        </div>
      </section>
    </PublicShell>
  );
}
