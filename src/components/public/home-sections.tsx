"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  Compass,
  FileCheck2,
  FileText,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquare,
  Mic,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { STUDYWEB_FEATURES } from "@/lib/studyweb-catalog";
import { useAuth } from "@/components/providers/auth-provider";
import {
  ScrollReveal,
  ScrollTrackLine,
} from "@/components/public/scroll-reveal";
import { FeatureMiniDemo } from "@/components/public/feature-mini-demos";
import { cn } from "@/lib/utils";

const FEATURE_ICONS: Record<string, LucideIcon> = {
  "ai-tutor": MessageSquare,
  "voice-tutor": Mic,
  summariser: Sparkles,
  workspace: FolderKanban,
  notes: FileText,
  "mind-maps": GitBranch,
  quizzes: ClipboardList,
  flashcards: Layers,
  planner: CalendarDays,
  progress: TrendingUp,
  groups: Users,
};

const FEATURE_ICON_TONES: Record<string, string> = {
  "ai-tutor": "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  "voice-tutor": "bg-purple-500/10 text-purple-700 dark:text-purple-300",
  summariser: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
  workspace: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  notes: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  "mind-maps": "bg-cyan-500/10 text-cyan-800 dark:text-cyan-300",
  quizzes: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  flashcards: "bg-orange-500/10 text-orange-800 dark:text-orange-300",
  planner: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  progress: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  groups: "bg-red-500/10 text-red-700 dark:text-red-300",
};

const PAIN_SOLUTIONS = [
  {
    index: "01",
    problem: "Disorganized study materials",
    solution:
      "Group every course into dedicated Subject Workspaces with notes, summaries, quizzes, and decks side by side.",
    module: "Subject Workspaces",
  },
  {
    index: "02",
    problem: "Difficulty understanding concepts",
    solution:
      "Ask the AI Tutor or Voice Tutor to break down hard topics directly from your uploaded lecture notes.",
    module: "AI Tutor & Voice Tutor",
  },
  {
    index: "03",
    problem: "Inefficient passive revision",
    solution:
      "Move past rereading with AI-generated practice quizzes, flippable flashcards, and visual mind maps.",
    module: "Quizzes & Flashcards",
  },
  {
    index: "04",
    problem: "Lack of study planning",
    solution:
      "Map out daily and weekly study blocks with clear Pending, In Progress, and Done checkpoints.",
    module: "Study Planner",
  },
  {
    index: "05",
    problem: "Scattered course documents",
    solution:
      "Upload PDFs, presentations, and documents once into your Notes library so every StudyWeb tool can reference them.",
    module: "Smart Notes Library",
  },
  {
    index: "06",
    problem: "No visibility on weak topics",
    solution:
      "Spot topics scoring below 70% in Progress Analytics and focus your next revision session where it counts.",
    module: "Progress Analytics",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Create your free StudyWeb account",
    description:
      "Register with your name, email, and password in under a minute to open your private student workspace.",
  },
  {
    number: "02",
    title: "Enter your structured learning environment",
    description:
      "Sign straight into your StudyWeb dashboard with Workspaces, Notes, AI Tutor, Quizzes, Flashcards, and Planner ready.",
  },
  {
    number: "03",
    title: "Learn, practice, and track mastery",
    description:
      "Upload course documents, ask source-cited AI questions, revise with active recall, and monitor weak topics over time.",
  },
];

const WHY_STUDYWEB_ITEMS = [
  {
    icon: MessageSquare,
    title: "Personal AI Tutor",
    body: "Get source-grounded explanations and step-by-step concept breakdowns whenever you get stuck.",
  },
  {
    icon: FolderKanban,
    title: "All-in-one study workspace",
    body: "Notes, files, summaries, quizzes, flashcards, mind maps, and tasks live together instead of across five apps.",
  },
  {
    icon: Sparkles,
    title: "Smart learning tools",
    body: "Generate structured summaries, custom difficulty quizzes, and flashcard decks directly from your study text.",
  },
  {
    icon: BookOpen,
    title: "Organized study materials",
    body: "Pin, favorite, filter by subject, and export complete course workspaces whenever you need a backup.",
  },
  {
    icon: TrendingUp,
    title: "Personalized learning",
    body: "Follow your own quiz performance trends and revisit flagged weak topics before exam week.",
  },
  {
    icon: Smartphone,
    title: "Easy access across devices",
    body: "Responsive desktop and mobile navigation lets you review flashcards and tasks wherever you study.",
  },
];

const LEARNING_BENEFITS = [
  "Understand difficult topics with grounded explanations from your own course notes",
  "Study more effectively by turning readings into concise structured summaries",
  "Organize learning materials cleanly by course inside Subject Workspaces",
  "Practice with Easy, Medium, and Hard quizzes that grade answers immediately",
  "Revise using flippable flashcard decks and mark difficult cards for extra review",
  "Track learning activities, study hours, and quiz score trends from your dashboard",
  "Develop consistent study habits using daily and weekly Study Planner tasks",
];

export function ValuePropositionSection() {
  return (
    <section
      id="value-proposition"
      className="border-t border-[var(--panel-divider)] px-4 py-18 sm:px-6 md:py-22 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
              01 &middot; Built for Students
            </p>
            <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
              Everything you need to learn clearly.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              StudyWeb replaces fragmented tabs and passive rereading with one
              structured, calm learning environment.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PAIN_SOLUTIONS.map((item, idx) => (
            <ScrollReveal key={item.problem} delay={(idx % 3) * 0.05} className="h-full">
              <article className="glass-panel glass-interactive flex h-full flex-col justify-between rounded-2xl p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--primary)]">
                      {item.index}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {item.module}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">
                    {item.problem}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">
                    {item.solution}
                  </p>
                </div>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeatureShowcaseSection() {
  const { user } = useAuth();

  return (
    <section
      id="features"
      className="border-t border-[var(--panel-divider)] px-4 py-18 sm:px-6 md:py-22 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                02 &middot; Interactive Feature Demos
              </p>
              <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
                Try a live mini-demo of every StudyWeb tool.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Every capability below is built into StudyWeb and includes a
                live demonstration you can click and test right now.
              </p>
            </div>
            <Link
              href="/features"
              className="inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)]"
            >
              View all features
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STUDYWEB_FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.id] ?? Compass;
            const iconTone =
              FEATURE_ICON_TONES[feature.id] ??
              "bg-[var(--section-tint)] text-[var(--primary)]";
            const isFinalOddCard = index === STUDYWEB_FEATURES.length - 1;
            return (
              <ScrollReveal
                key={feature.id}
                delay={(index % 3) * 0.05}
                className={cn(
                  "h-full",
                  isFinalOddCard ? "md:col-span-2 lg:col-span-2" : ""
                )}
              >
                <article className="glass-panel glass-interactive flex h-full flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-xl",
                          iconTone
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs text-muted">
                        {feature.appRoute}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold tracking-tight text-foreground">
                      {feature.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {feature.shortDesc}
                    </p>

                    <div className="mt-4">
                      <FeatureMiniDemo featureId={feature.id} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[var(--panel-divider)] pt-4">
                    <Link
                      href={
                        user
                          ? feature.appRoute
                          : `/signup?next=${encodeURIComponent(feature.appRoute)}`
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] transition-opacity duration-150 hover:underline"
                    >
                      {user ? `Open ${feature.name}` : "Try inside StudyWeb"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HomeHowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-t border-[var(--panel-divider)] px-4 py-18 sm:px-6 md:py-22 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                03 &middot; How It Works
              </p>
              <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
                From sign up to smarter revision in three steps.
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)]"
            >
              Full walkthrough
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollReveal>

        <ScrollTrackLine className="mt-10">
          <ol className="grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <li key={step.number} className="h-full">
                <ScrollReveal delay={idx * 0.08} className="h-full">
                  <div className="glass-panel flex h-full flex-col justify-between rounded-2xl p-6 sm:p-7">
                    <div>
                      <span className="font-mono text-2xl font-bold tabular-nums text-[var(--primary)]">
                        {step.number}
                      </span>
                      <h3 className="mt-4 text-xl font-bold tracking-tight text-foreground">
                        {step.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              </li>
            ))}
          </ol>
        </ScrollTrackLine>
      </div>
    </section>
  );
}

export function WhyStudyWebSection() {
  return (
    <section className="border-t border-[var(--panel-divider)] px-4 py-18 sm:px-6 md:py-22 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
              04 &middot; Why StudyWeb
            </p>
            <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
              Designed around how students actually study.
            </h2>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_STUDYWEB_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.title} delay={(idx % 3) * 0.05} className="h-full">
                <div className="glass-panel glass-interactive h-full rounded-2xl p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--section-tint)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.body}
                  </p>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LearningBenefitsSection() {
  return (
    <section className="border-t border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-18 sm:px-6 md:py-22 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-start gap-10 lg:grid-cols-12">
        <ScrollReveal className="lg:col-span-5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
            06 &middot; Learning Outcomes
          </p>
          <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
            Turn study hours into measurable understanding.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            StudyWeb connects your notes, active-recall tools, and daily
            planning so every session builds cleanly on the last.
          </p>
        </ScrollReveal>

        <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {LEARNING_BENEFITS.map((benefit, idx) => {
            const isFinalOdd = idx === LEARNING_BENEFITS.length - 1;
            return (
              <li
                key={benefit}
                className={cn("h-full", isFinalOdd ? "sm:col-span-2" : "")}
              >
                <ScrollReveal delay={(idx % 4) * 0.04} className="h-full">
                  <div className="flex h-full items-start gap-3 rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-4 text-sm leading-relaxed text-foreground">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--primary)] text-[var(--primary-fg)]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{benefit}</span>
                  </div>
                </ScrollReveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function PricingAndPoliciesSection() {
  return (
    <section
      id="pricing-overview"
      className="border-t border-[var(--panel-divider)] px-4 py-18 sm:px-6 md:py-22 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                07 &middot; Pricing &amp; Transparency
              </p>
              <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
                Simple student plans, clear terms &amp; privacy.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Start free forever with no credit card required, and review our
                full pricing tiers, Terms &amp; Conditions, and Privacy Policy
                anytime.
              </p>
            </div>
            <Link
              href="/pricing"
              className="inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90"
            >
              Compare All Plans
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {[
            {
              name: "Free Student",
              price: "$0",
              cadence: "forever",
              desc: "3 Subject Workspaces, AI Tutor, Summariser, Quizzes, Flashcards, Mind Maps & Planner.",
              featured: false,
              href: "/signup",
              cta: "Start Free",
            },
            {
              name: "Pro Student",
              price: "$9",
              cadence: "/mo · $7/mo yearly",
              desc: "Unlimited Workspaces, unlimited priority AI & Voice Tutor sessions, exports, and full analytics.",
              featured: true,
              href: "/pricing",
              cta: "See Pro Details",
            },
            {
              name: "Study Squad",
              price: "$19",
              cadence: "/mo · 5 student seats",
              desc: "Everything in Pro for up to 5 classmates with shared flashcard decks and group quiz rooms.",
              featured: false,
              href: "/pricing",
              cta: "See Squad Details",
            },
          ].map((tier, idx) => (
            <ScrollReveal key={tier.name} delay={idx * 0.06} className="h-full">
              <div
                className={cn(
                  "glass-panel flex h-full flex-col justify-between rounded-2xl p-6",
                  tier.featured
                    ? "border-[var(--primary)] ring-1 ring-[var(--primary)]/20"
                    : ""
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-foreground">
                      {tier.name}
                    </h3>
                    <span className="font-mono text-xs font-semibold text-[var(--primary)]">
                      {tier.cadence}
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-foreground">
                    {tier.price}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {tier.desc}
                  </p>
                </div>
                <Link
                  href={tier.href}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:underline"
                >
                  {tier.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={0.1}>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Link
              href="/terms"
              className="glass-panel glass-interactive group flex items-center justify-between rounded-2xl p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--section-tint)] text-[var(--primary)]">
                  <FileCheck2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Terms &amp; Conditions
                  </p>
                  <p className="text-xs text-muted">
                    Clear student ownership, academic use, and billing rules
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-foreground" />
            </Link>

            <Link
              href="/privacy"
              className="glass-panel glass-interactive group flex items-center justify-between rounded-2xl p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Privacy Policy
                  </p>
                  <p className="text-xs text-muted">
                    How StudyWeb protects your notes, sessions, and private
                    workspace
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-foreground" />
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  const { user, loading } = useAuth();

  return (
    <section className="px-4 pb-24 pt-12 sm:px-6 lg:px-8">
      <ScrollReveal>
        <div className="mx-auto max-w-5xl">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-[#0f172a] px-6 py-12 text-center text-white shadow-xl sm:px-12 sm:py-16 dark:bg-[#141a29]">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-300">
              Start Today
            </p>
            <h2 className="font-display mx-auto mt-3 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
              Your next learning journey starts here.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Bring your notes, AI Tutor, practice quizzes, flashcards, and
              daily planner together in one focused workspace.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 sm:w-auto"
                >
                  Open StudyWeb Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 sm:w-auto"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/pricing"
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/12 sm:w-auto"
                  >
                    View Pricing
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
