"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  Info,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import {
  computePackMultiplier,
  PACK_SIZE_DETENTS,
  UpgradeUpiModal,
} from "@/components/billing/upgrade-upi-modal";
import { ScrollReveal } from "@/components/public/scroll-reveal";
import { DiffNumberRoll } from "@/components/ui/diff-number-roll";
import { HapticDetentPicker } from "@/components/ui/haptic-detent-picker";
import { LiquidHeartButton } from "@/components/ui/liquid-heart-button";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { cn } from "@/lib/utils";

type BillingCycle = "monthly" | "yearly";

const FAVORITES_STORAGE_KEY = "studyweb_liked_plans";

interface PricingInteractiveProps {
  proPriceOverride?: string;
  billingConfigured: boolean;
}

const COMPARISON_ROWS = [
  {
    feature: "Subject Workspaces & File Uploads",
    free: "Unlimited workspaces",
    pro: "Unlimited subjects",
    squad: "Unlimited + shared hubs",
  },
  {
    feature: "AI Tutor & Step-by-Step Explanations",
    free: "Text tutor included",
    pro: "Unlimited priority",
    squad: "Unlimited for 5 seats",
  },
  {
    feature: "Voice Tutor (Interactive Spoken Study)",
    free: "2 sessions / day",
    pro: "Unlimited sessions",
    squad: "Unlimited for 5 seats",
  },
  {
    feature: "AI Summariser, Quizzes & Flashcards",
    free: "5 AI generations / day",
    pro: "Unlimited exam packs",
    squad: "Shared decks & quizzes",
  },
  {
    feature: "Interactive Mind Maps & Study Planner",
    free: "Included",
    pro: "Smart exam schedules",
    squad: "Group study calendars",
  },
  {
    feature: "Progress Analytics & Streak Tracking",
    free: "Weekly overview",
    pro: "Deep mastery insights",
    squad: "Team & individual stats",
  },
];

export function PricingInteractive({
  proPriceOverride,
  billingConfigured,
}: PricingInteractiveProps) {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [packSeats, setPackSeats] = useState<number>(1);
  const [likedTiers, setLikedTiers] = useState<Record<string, boolean>>({});

  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiPlanId, setUpiPlanId] = useState<"pro" | "squad">("pro");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setLikedTiers(parsed as Record<string, boolean>);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTierLike = (tierId: string, next: boolean) => {
    setLikedTiers((prev) => {
      const updated = { ...prev, [tierId]: next };
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  };

  const baseProUsd = cycle === "monthly" ? 9 : 7;
  const baseSquadUsd = cycle === "monthly" ? 19 : 15;
  const proAmountUsd = Math.round(baseProUsd * computePackMultiplier(packSeats, "pro"));
  const squadAmountUsd = Math.round(
    baseSquadUsd * computePackMultiplier(packSeats, "squad")
  );
  const proPrice =
    proPriceOverride && packSeats === 1 ? proPriceOverride : `$${proAmountUsd}`;
  const squadPrice = `$${squadAmountUsd}`;
  const periodSuffix = proPriceOverride && packSeats === 1 ? "" : "/mo";
  const likedCount = Object.values(likedTiers).filter(Boolean).length;

  const tiers = [
    {
      id: "free",
      name: "Free Student",
      subtitle: "Everything you need to start studying smarter today.",
      price: "$0",
      suffix: "/forever",
      note: "No credit card required",
      icon: Zap,
      accentBar: "from-emerald-500 to-teal-500",
      iconBg:
        "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
      checkColor: "text-emerald-600 dark:text-emerald-400",
      borderClass: "border-emerald-500/25",
      ctaLabel: "Start Free Account",
      ctaHref: "/signup",
      ctaClass:
        "border border-emerald-500/35 bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400",
      featured: false,
      highlights: [
        "Unlimited Workspaces, saved notes, decks & quizzes",
        "5 AI generations/day (summaries, quizzes, decks, maps)",
        "2 spoken Voice Tutor sessions/day + AI text tutor",
        "Study planner, calendar & daily streak tracking",
        "Private account with secure authentication",
      ],
    },
    {
      id: "pro",
      name: "Pro Student",
      subtitle: "Built for exam prep, full course loads, and daily revision.",
      price: proPrice,
      suffix: periodSuffix,
      note:
        cycle === "yearly" && !proPriceOverride
          ? `Billed $${proAmountUsd * 12} yearly · ${packSeats} ${packSeats === 1 ? "seat" : "seats"}`
          : `Cancel anytime · ${packSeats} ${packSeats === 1 ? "seat" : "seats"}`,
      icon: Sparkles,
      accentBar: "from-indigo-500 via-violet-500 to-sky-500",
      iconBg:
        "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
      checkColor: "text-indigo-600 dark:text-indigo-400",
      borderClass: "border-indigo-500/40 ring-1 ring-indigo-500/25",
      ctaLabel: "Open in Study Bag",
      ctaHref: "/signup",
      ctaClass:
        "bg-indigo-600 text-white shadow-md hover:bg-indigo-700 dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400",
      featured: true,
      highlights: [
        "Unlimited Subject Workspaces & document uploads",
        "Unlimited AI Tutor & spoken Voice Tutor sessions",
        "Exam-length quizzes, summaries & spaced flashcards",
        "Interactive Mind Maps from any note or PDF",
        "Advanced progress analytics & weak-topic focus",
      ],
    },
    {
      id: "squad",
      name: "Study Squad",
      subtitle: "Share notes, quizzes, and revision momentum with your study group.",
      price: squadPrice,
      suffix: "/mo",
      note:
        cycle === "yearly"
          ? `Billed $${squadAmountUsd * 12} yearly · up to ${Math.max(5, packSeats)} seats`
          : `Covers up to ${Math.max(5, packSeats)} linked student accounts`,
      icon: Users,
      accentBar: "from-rose-500 via-pink-500 to-amber-500",
      iconBg:
        "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
      checkColor: "text-rose-600 dark:text-rose-400",
      borderClass: "border-rose-500/25",
      ctaLabel: "Open Squad Bag",
      ctaHref: "/signup",
      ctaClass:
        "border border-rose-500/35 bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-white dark:hover:bg-rose-400",
      featured: false,
      highlights: [
        "Everything in Pro Student for linked seats",
        "Shared Study Groups & collaborative workspaces",
        "Group flashcard decks & revision leaderboards",
        "Coordinated exam countdown & planner milestones",
        "Priority educational support",
      ],
    },
  ];

  return (
    <div className="space-y-12">
      {/* Interactive Billing Tabs, Pack Size Detents & Bag Launcher */}
      <ScrollReveal>
        <div className="glass-layer-2 space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Configure your study plan &amp; pack size
              </p>
              <p className="text-xs text-muted">
                Switch cadence or snap pack sizes — only changed digits roll live.
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
              <SlidingTabs<BillingCycle>
                layoutId="pricing-billing-pill"
                ariaLabel="Billing cycle"
                value={cycle}
                onChange={setCycle}
                items={[
                  { value: "monthly", label: "Monthly", testId: "billing-monthly" },
                  {
                    value: "yearly",
                    label: "Yearly",
                    badge: "Save 22%",
                    testId: "billing-yearly",
                  },
                ]}
              />

              <button
                type="button"
                data-testid="open-study-bag-button"
                onClick={() => {
                  setUpiPlanId(likedTiers.squad && !likedTiers.pro ? "squad" : "pro");
                  setUpiModalOpen(true);
                }}
                className="glass-layer-1 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <ShoppingBag className="h-4 w-4 text-[var(--primary)]" />
                <span>Study Bag</span>
                {likedCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500/15 px-1.5 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                    {likedCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--panel-divider)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-muted">
              Pack size (snap with light haptic tick):
            </p>
            <HapticDetentPicker
              items={PACK_SIZE_DETENTS}
              value={packSeats}
              onChange={setPackSeats}
              ariaLabel="Study pack size detents"
              data-testid="pricing-seat-detents"
              className="w-full sm:w-auto"
            />
          </div>
        </div>
      </ScrollReveal>

      {/* 3 Plan Cards */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        {tiers.map((tier, idx) => {
          const Icon = tier.icon;
          return (
            <ScrollReveal key={tier.id} delay={idx * 0.08}>
              <article
                data-testid={`pricing-card-${tier.id}`}
                className={cn(
                  "glass-layer-2 relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-5 transition duration-200 hover:-translate-y-0.5 sm:p-7",
                  tier.borderClass
                )}
              >
                <div
                  className={cn(
                    "absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r",
                    tier.accentBar
                  )}
                />

                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-xl",
                          tier.iconBg
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="text-xl font-bold text-foreground">
                          {tier.name}
                        </h2>
                        {tier.featured ? (
                          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            Most popular for exam prep
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <LiquidHeartButton
                      size="sm"
                      liked={Boolean(likedTiers[tier.id])}
                      onToggle={(next) => toggleTierLike(tier.id, next)}
                      ariaLabel={`Save ${tier.name} plan`}
                      data-testid={`pricing-heart-${tier.id}`}
                    />
                  </div>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span
                      data-testid={`pricing-amount-${tier.id}`}
                      className="text-4xl font-extrabold tracking-tight tabular-nums text-foreground"
                    >
                      <DiffNumberRoll value={tier.price} suffix={tier.suffix} />
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted">{tier.note}</p>
                  <p className="mt-4 text-sm leading-relaxed text-muted">
                    {tier.subtitle}
                  </p>

                  <ul className="mt-6 space-y-3 border-t border-[var(--panel-divider)] pt-6 text-sm text-foreground">
                    {tier.highlights.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            tier.checkColor
                          )}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-2">
                  {tier.id === "free" ? (
                    <Link
                      href={tier.ctaHref}
                      className={cn(
                        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition",
                        tier.ctaClass
                      )}
                    >
                      {tier.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      data-testid={`pricing-upgrade-${tier.id}`}
                      onClick={() => {
                        setUpiPlanId(tier.id === "squad" ? "squad" : "pro");
                        setUpiModalOpen(true);
                      }}
                      className={cn(
                        "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition",
                        tier.ctaClass
                      )}
                    >
                      {tier.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            </ScrollReveal>
          );
        })}
      </div>

      {/* Feature Comparison Table (responsive cards on mobile, full table on md+) */}
      <ScrollReveal>
        <div className="glass-panel overflow-hidden rounded-2xl border border-[var(--panel-border)]">
          <div className="border-b border-[var(--panel-divider)] px-5 py-4 sm:px-6 sm:py-5">
            <h2 className="text-xl font-bold text-foreground">
              Compare Every StudyWeb Feature
            </h2>
            <p className="mt-1 text-sm text-muted">
              Transparent breakdown of what is included in each plan.
            </p>
          </div>

          {/* Mobile stacked breakdown */}
          <div className="divide-y divide-[var(--panel-divider)] md:hidden">
            {COMPARISON_ROWS.map((row) => (
              <div key={row.feature} className="space-y-2.5 p-4">
                <p className="text-sm font-semibold text-foreground">
                  {row.feature}
                </p>
                <div className="grid grid-cols-1 gap-1.5 min-[400px]:grid-cols-3">
                  <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Free ($0)
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{row.free}</p>
                  </div>
                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.06] px-3 py-2">
                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Pro ({proPrice}
                      {periodSuffix})
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-foreground">
                      {row.pro}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      Squad ({squadPrice}/mo)
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{row.squad}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop comparison table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)]">
                  <th className="px-6 py-3.5 font-semibold text-foreground">
                    Capability
                  </th>
                  <th className="px-4 py-3.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    Free ($0)
                  </th>
                  <th className="px-4 py-3.5 font-semibold text-indigo-700 dark:text-indigo-300">
                    Pro ({proPrice}
                    {periodSuffix})
                  </th>
                  <th className="px-4 py-3.5 font-semibold text-rose-700 dark:text-rose-300">
                    Study Squad ({squadPrice}/mo)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--panel-divider)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.feature}
                    className="transition hover:bg-[var(--panel-hover)]"
                  >
                    <td className="px-6 py-3.5 font-medium text-foreground">
                      {row.feature}
                    </td>
                    <td className="px-4 py-3.5 text-muted">{row.free}</td>
                    <td className="px-4 py-3.5 font-medium text-foreground">
                      {row.pro}
                    </td>
                    <td className="px-4 py-3.5 text-muted">{row.squad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ScrollReveal>

      {/* Billing transparency & Policy navigation */}
      <ScrollReveal>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  {billingConfigured
                    ? "Flexible Student Billing"
                    : "Free Access Active Now"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {billingConfigured
                    ? "Upgrade or cancel anytime from Settings without losing your saved notes or workspaces."
                    : "Start immediately with a free student account—no credit card is collected during signup while online checkout is in preview mode."}
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/terms"
            className="group flex items-start gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-indigo-500/40 hover:bg-[var(--panel-hover)]"
          >
            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" />
            <div>
              <h3 className="text-sm font-bold text-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                Terms &amp; Conditions
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Review student account ownership, acceptable use, and AI study
                aid guidelines.
              </p>
            </div>
          </Link>

          <Link
            href="/privacy"
            className="group flex items-start gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-emerald-500/40 hover:bg-[var(--panel-hover)]"
          >
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                Privacy Policy
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                See how StudyWeb hashes passwords, secures JWT sessions, and
                keeps your notes private.
              </p>
            </div>
          </Link>
        </div>
      </ScrollReveal>

      <UpgradeUpiModal
        open={upiModalOpen}
        onClose={() => setUpiModalOpen(false)}
        initialPlanId={upiPlanId}
        initialCycle={cycle === "yearly" ? "annual" : "monthly"}
        initialSeats={packSeats}
      />
    </div>
  );
}
