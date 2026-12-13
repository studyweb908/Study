import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Info } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import {
  getPricingPlans,
  getSiteBaseUrl,
  STUDYWEB_BRAND,
} from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Pricing — StudyWeb Free & Pro Plans",
  description:
    "Compare StudyWeb Free and configurable Pro student plans. Start free with core AI learning tools, workspaces, notes, quizzes, and flashcards.",
  alternates: { canonical: `${baseUrl}/pricing` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/pricing`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb Pricing",
    description:
      "Start learning free on StudyWeb and review configurable Pro tier capabilities.",
  },
};

export default function PricingPage() {
  const { plans, billingConfigured } = getPricingPlans();

  return (
    <PublicShell>
      <section className="px-4 pb-12 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-muted">Pricing</p>
          <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Simple Plans Built Around Student Study Needs
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            Start with full access to your personal StudyWeb workspace for free.
            Pro plan pricing is configurable once subscription billing is
            connected.
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-6 md:grid-cols-2">
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={`glass-panel flex flex-col justify-between rounded-2xl p-7 sm:p-8 ${
                  plan.highlighted ? "ring-1 ring-[var(--primary)]/30" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-2xl font-bold text-foreground">
                      {plan.name}
                    </h2>
                    <span className="text-xs font-medium text-muted">
                      {plan.badge}
                    </span>
                  </div>

                  <p className="mt-4 text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {plan.priceLabel}
                  </p>
                  <p className="mt-1 text-xs text-muted">{plan.billingNote}</p>

                  <p className="mt-4 text-sm leading-relaxed text-muted">
                    {plan.description}
                  </p>

                  <ul className="mt-6 space-y-3 border-t border-[var(--panel-divider)] pt-6 text-sm text-foreground">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-2">
                  <Link
                    href={plan.ctaHref}
                    className={
                      plan.id === "free"
                        ? "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
                        : "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
                    }
                  >
                    {plan.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {!billingConfigured ? (
            <div className="mt-10 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-6">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Subscription Billing Configuration Notice
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    No payment provider is currently connected to this StudyWeb
                    deployment, so Pro pricing is shown in presentation-only
                    mode without checkout or fabricated prices. To enable live
                    Pro subscriptions, configure a billing provider (such as
                    Stripe Checkout and webhooks on the server), set{" "}
                    <code className="font-mono text-xs text-foreground">
                      NEXT_PUBLIC_PRO_PRICE_LABEL
                    </code>{" "}
                    for your published rate, and store subscription status on
                    user profiles.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </PublicShell>
  );
}
