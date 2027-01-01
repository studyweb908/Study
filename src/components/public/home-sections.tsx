"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  Layers,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  SlidingTabContent,
  SlidingTabs,
  useSlidingTabState,
  type SlidingTabItem,
} from "@/components/ui/sliding-tabs";
import {
  LANDING_PLAN_CARDS,
  LANDING_SPOTLIGHT_MODULES,
  STUDENT_WORKFLOWS,
  WORKFLOW_PROOF_BADGES,
  type LandingModuleId,
} from "@/lib/home-landing-data";
import { cn } from "@/lib/utils";
import studySessionImg from "@/assets/images/studyweb_study_session_1797299541518.jpg";

const MODULE_ICONS: Record<LandingModuleId, typeof MessageSquare> = {
  "ai-tutor": MessageSquare,
  quizzes: ClipboardList,
  flashcards: Layers,
  planner: CalendarDays,
  "mind-maps": GitBranch,
};

const MODULE_ORDER: readonly LandingModuleId[] = [
  "ai-tutor",
  "quizzes",
  "flashcards",
  "planner",
  "mind-maps",
];

const MODULE_TABS: SlidingTabItem<LandingModuleId>[] =
  LANDING_SPOTLIGHT_MODULES.map((mod) => ({
    value: mod.id,
    label: mod.tabLabel,
    icon: MODULE_ICONS[mod.id],
    testId: `spotlight-tab-${mod.id}`,
  }));

const WORKFLOW_PILLARS = [
  {
    step: "01",
    title: "Create a Workspace",
    copy: "Group PDFs, slides & links by subject.",
  },
  {
    step: "02",
    title: "Turn Notes Into Recall",
    copy: "Ask Tutor, flip 3D cards & map topics.",
  },
  {
    step: "03",
    title: "Fix <70% Weak Spots",
    copy: "Track quizzes & run persistent Focus blocks.",
  },
] as const;

export function ValuePropositionSection() {
  return null;
}

export function WhyStudyWebSection() {
  return null;
}

export function LearningBenefitsSection() {
  return null;
}

/**
 * Merged Capabilities Spotlight (top 5 hooks) + 3-Step Workflow Strip
 * replacing 12+ vertically stacked mobile cards to trim scroll depth by ~40%.
 */
export function FeatureShowcaseSection() {
  const { user } = useAuth();
  const [moduleId, moduleDir, setModuleId] =
    useSlidingTabState<LandingModuleId>("ai-tutor", MODULE_ORDER);

  const activeModule =
    LANDING_SPOTLIGHT_MODULES.find((item) => item.id === moduleId) ??
    LANDING_SPOTLIGHT_MODULES[0];
  const ActiveIcon = MODULE_ICONS[activeModule.id];

  return (
    <section
      id="features"
      className="border-t border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Core Capabilities &amp; Flow
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              Five high-impact tools, wired into one exam workflow.
            </h2>
          </div>

          <Link
            href="/features"
            className="type-body inline-flex min-h-11 w-fit shrink-0 items-center gap-2 whitespace-nowrap font-semibold text-[var(--primary)] hover:underline"
          >
            Explore all 14 modules
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Single-row thumb-friendly tabs for Top 5 Student Hooks */}
        <div className="mt-6 min-w-0">
          <SlidingTabs
            items={MODULE_TABS}
            value={moduleId}
            onChange={setModuleId}
            layoutId="spotlight-module-pill"
            ariaLabel="Spotlighted StudyWeb tools"
            className="w-full sm:w-auto"
          />
        </div>

        <SlidingTabContent
          activeKey={activeModule.id}
          direction={moduleDir}
          className="mt-5"
        >
          <div className="glass-layer-2 grid overflow-hidden rounded-3xl lg:grid-cols-12">
            <div className="flex min-w-0 flex-col justify-between p-5 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="glass-layer-1 flex h-10 w-10 items-center justify-center rounded-xl text-[var(--primary)]">
                    <ActiveIcon className="h-5 w-5" />
                  </div>
                  <span className="type-caption rounded-full border border-[var(--section-border)] bg-[var(--section-tint)] px-3 py-1 font-mono font-semibold text-[var(--section-heading)]">
                    {activeModule.stepTag}
                  </span>
                </div>

                <h3 className="type-title mt-4 font-semibold text-foreground">
                  {activeModule.headline}
                </h3>

                <p className="type-body mt-2 max-w-xl text-muted">
                  {activeModule.description}
                </p>

                <div className="glass-layer-1 mt-5 rounded-2xl p-4">
                  <p className="type-caption font-mono font-semibold uppercase tracking-[0.08em] text-[var(--primary)]">
                    {activeModule.sampleLabel}
                  </p>
                  <p className="type-body mt-1.5 font-medium text-foreground">
                    {activeModule.sampleHighlight}
                  </p>
                  <p className="type-caption mt-1 text-muted">
                    {activeModule.sampleMeta}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <Link
                  href={
                    user
                      ? activeModule.route
                      : `/signup?next=${encodeURIComponent(activeModule.route)}`
                  }
                  className="type-body inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--primary)] hover:underline"
                >
                  {user ? `Open ${activeModule.tabLabel}` : `Try ${activeModule.tabLabel} free`}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Companion visual strip on larger screens + clean compact frame on mobile */}
            <div className="relative min-h-[180px] min-w-0 border-t border-[var(--panel-divider)] bg-[var(--canvas-bg)] lg:col-span-5 lg:min-h-[300px] lg:border-l lg:border-t-0">
              <Image
                src={studySessionImg}
                alt="Study table with textbook, flashcards, and tablet notes"
                fill
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-4 sm:p-5">
                <p className="type-caption font-mono font-semibold uppercase tracking-[0.08em] text-sky-300">
                  Subject Workspaces
                </p>
                <p className="type-body mt-1 font-medium text-white">
                  Upload once, study across every tool &amp; export as a ZIP archive anytime.
                </p>
              </div>
            </div>
          </div>
        </SlidingTabContent>

        {/* Compact 3-Step Horizontal Flow Strip (replaces separate stacked How It Works section) */}
        <div
          id="how-it-works"
          className="mt-5 grid gap-3 sm:grid-cols-3 sm:gap-4"
        >
          {WORKFLOW_PILLARS.map((pillar) => (
            <div
              key={pillar.step}
              className="glass-layer-1 flex items-start gap-3 rounded-2xl p-4"
            >
              <span className="type-body shrink-0 font-mono font-bold tabular-nums text-[var(--primary)]">
                {pillar.step}
              </span>
              <div className="min-w-0">
                <p className="type-body font-semibold text-foreground">
                  {pillar.title}
                </p>
                <p className="type-caption mt-0.5 text-muted">{pillar.copy}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <Link
            href="/how-it-works"
            className="type-caption inline-flex min-h-11 items-center gap-1.5 font-semibold text-muted transition-colors hover:text-foreground"
          >
            Read full step-by-step walkthrough
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Retained export signature for page compatibility; integrated cleanly above.
 */
export function HomeHowItWorksSection() {
  return null;
}

/**
 * Honest Workflow Proof & Relatable Student Scenarios Strip.
 */
export function WorkflowProofSection() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  function scrollToSlide(idx: number) {
    setActiveSlide(idx);
    const track = trackRef.current;
    if (!track) return;
    const child = track.children[idx] as HTMLElement | undefined;
    if (!child) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: child.offsetLeft,
      behavior: reduced ? "auto" : "smooth",
    });
  }

  return (
    <section
      aria-label="Real study workflows and guarantees"
      className="border-t border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Built for Real Deadlines
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              Practical workflows you can verify yourself.
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {WORKFLOW_PROOF_BADGES.map((badge) => (
              <span
                key={badge}
                className="type-caption glass-layer-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-foreground"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                {badge}
              </span>
            ))}
          </div>
        </div>

        {/* Mobile snap-swipe track -> Desktop 3-column grid */}
        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Student workflow examples"
          className="scrollbar-none mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0"
        >
          {STUDENT_WORKFLOWS.map((item, idx) => (
            <article
              key={item.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${STUDENT_WORKFLOWS.length}`}
              className="glass-layer-2 flex w-[85%] shrink-0 snap-start flex-col justify-between rounded-3xl p-5 sm:w-[68%] md:w-auto"
            >
              <div>
                <span className="type-caption inline-flex rounded-full border border-[var(--section-border)] bg-[var(--section-tint)] px-2.5 py-0.5 font-mono font-semibold text-[var(--section-heading)]">
                  {item.tag}
                </span>
                <h3 className="type-title mt-3 font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="type-body mt-2 font-medium text-foreground/90">
                  {item.workflow}
                </p>
              </div>
              <p className="type-body mt-4 flex items-start gap-2 border-t border-[var(--panel-divider)] pt-3 text-muted">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{item.outcome}</span>
              </p>
            </article>
          ))}
        </div>

        {/* Accessible slide quick-jump buttons on mobile */}
        <div className="mt-3 flex items-center justify-center gap-2 md:hidden">
          {STUDENT_WORKFLOWS.map((item, idx) => {
            const current = activeSlide === idx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-label={`View workflow ${idx + 1}: ${item.title}`}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                )}
              >
                <span
                  className={cn(
                    "block h-2 rounded-full transition-all duration-200",
                    current
                      ? "w-6 bg-[var(--primary)]"
                      : "w-2 bg-[var(--panel-border)]"
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Compact Student Plans:
 * Horizontal snap-scroll cards on mobile with one crisp Start $0 Free CTA + /pricing link.
 */
export function PricingAndPoliciesSection() {
  return (
    <section
      id="pricing-overview"
      className="border-t border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Student Plans
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              Start at $0 free, upgrade only if finals demand more.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="type-body inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-5 font-semibold text-[var(--primary-fg)] shadow-[0_6px_18px_-6px_var(--primary-glow)] transition-transform duration-150 hover:opacity-92 active:scale-[0.97] motion-reduce:active:scale-100"
            >
              Start $0 Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/pricing"
              className="type-body inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap px-2 font-semibold text-[var(--primary)] hover:underline"
            >
              Compare all plans
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Mobile compact swipeable cards -> Desktop 3-column grid */}
        <div className="scrollbar-none mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
          {LANDING_PLAN_CARDS.map((tier) => (
            <div
              key={tier.id}
              className={cn(
                "flex w-[84%] shrink-0 snap-start flex-col justify-between rounded-3xl p-5 sm:w-[64%] sm:p-6 lg:w-auto",
                tier.featured ? "glass-layer-3" : "glass-layer-2"
              )}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="type-title font-semibold text-foreground">
                    {tier.name}
                  </h3>
                  <span className="type-caption font-medium text-muted">
                    {tier.cadence}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="type-display font-mono font-bold tabular-nums text-foreground">
                    {tier.price}
                  </span>
                  <span className="type-caption font-medium text-[var(--primary)]">
                    {tier.highlight}
                  </span>
                </div>

                <p className="type-body mt-3 text-muted">{tier.summary}</p>
              </div>

              <Link
                href={tier.href}
                className={cn(
                  "type-body mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-all duration-150 active:scale-[0.98] motion-reduce:active:scale-100",
                  tier.featured
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-[0_4px_14px_-4px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.2)] hover:opacity-90"
                    : "glass-layer-1 text-foreground hover:bg-[var(--panel-hover)]"
                )}
              >
                {tier.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <div className="type-caption mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-muted">
          <span className="inline-flex min-h-11 items-center gap-2 font-medium text-foreground">
            <TrendingUp className="h-4 w-4 text-[var(--primary)]" />
            Built for student privacy
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            &middot;
          </span>
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center hover:text-foreground hover:underline"
          >
            Terms &amp; Conditions
          </Link>
          <span aria-hidden="true" className="hidden sm:inline">
            &middot;
          </span>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center hover:text-foreground hover:underline"
          >
            Privacy Policy
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  const { user, loading } = useAuth();

  return (
    <section
      id="final-cta-section"
      className="px-4 pb-20 pt-8 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-[#0f172a]/95 px-6 py-10 text-center text-white shadow-[0_24px_56px_-24px_var(--primary-glow)] backdrop-blur-xl sm:px-12 sm:py-14 dark:bg-[#111827]/90">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{ background: "var(--orb-1)" }}
          />
          <div className="relative z-10">
            <h2 className="type-display font-display mx-auto max-w-2xl font-semibold">
              Ready to bring your classes into one calm workspace?
            </h2>
            <p className="type-body mx-auto mt-3 max-w-xl text-slate-300">
              Create a free account to turn slides into cited answers, quizzes,
              3D flashcards, and persistent focus sprints.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row sm:gap-4">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="type-body inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100 sm:w-auto"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="type-body inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100 sm:w-auto"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="type-body inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 font-semibold text-white transition-colors duration-150 hover:bg-white/12 sm:w-auto"
                  >
                    Log in
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

