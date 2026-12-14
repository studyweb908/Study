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
import { ScrollReveal } from "@/components/public/scroll-reveal";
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

const FEATURE_ACCENTS: Record<
  string,
  { border: string; iconBg: string; link: string }
> = {
  "ai-tutor": {
    border: "border-violet-500/25 hover:border-violet-500/45",
    iconBg: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    link: "text-violet-700 dark:text-violet-300",
  },
  "voice-tutor": {
    border: "border-purple-500/25 hover:border-purple-500/45",
    iconBg: "bg-purple-500/12 text-purple-700 dark:text-purple-300",
    link: "text-purple-700 dark:text-purple-300",
  },
  summariser: {
    border: "border-teal-500/25 hover:border-teal-500/45",
    iconBg: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
    link: "text-teal-700 dark:text-teal-300",
  },
  workspace: {
    border: "border-sky-500/25 hover:border-sky-500/45",
    iconBg: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    link: "text-sky-700 dark:text-sky-300",
  },
  notes: {
    border: "border-amber-500/25 hover:border-amber-500/45",
    iconBg: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    link: "text-amber-800 dark:text-amber-300",
  },
  "mind-maps": {
    border: "border-cyan-500/25 hover:border-cyan-500/45",
    iconBg: "bg-cyan-500/12 text-cyan-800 dark:text-cyan-300",
    link: "text-cyan-800 dark:text-cyan-300",
  },
  quizzes: {
    border: "border-rose-500/25 hover:border-rose-500/45",
    iconBg: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    link: "text-rose-700 dark:text-rose-300",
  },
  flashcards: {
    border: "border-orange-500/25 hover:border-orange-500/45",
    iconBg: "bg-orange-500/12 text-orange-800 dark:text-orange-300",
    link: "text-orange-800 dark:text-orange-300",
  },
  planner: {
    border: "border-emerald-500/25 hover:border-emerald-500/45",
    iconBg: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    link: "text-emerald-700 dark:text-emerald-300",
  },
  progress: {
    border: "border-blue-500/25 hover:border-blue-500/45",
    iconBg: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
    link: "text-blue-700 dark:text-blue-300",
  },
  groups: {
    border: "border-red-500/25 hover:border-red-500/45",
    iconBg: "bg-red-500/12 text-red-700 dark:text-red-300",
    link: "text-red-700 dark:text-red-300",
  },
};

const PAIN_SOLUTIONS = [
  {
    problem: "Disorganized study materials",
    solution:
      "Group every course into dedicated Subject Workspaces with notes, summaries, quizzes, and decks side by side.",
    module: "Subject Workspaces",
    tone: "text-sky-700 dark:text-sky-300",
    border: "border-sky-500/20",
  },
  {
    problem: "Difficulty understanding concepts",
    solution:
      "Ask the AI Tutor or Voice Tutor to break down hard topics directly from your uploaded lecture notes.",
    module: "AI Tutor & Voice Tutor",
    tone: "text-violet-700 dark:text-violet-300",
    border: "border-violet-500/20",
  },
  {
    problem: "Inefficient revision",
    solution:
      "Move past passive rereading with AI-generated practice quizzes, flippable flashcards, and visual mind maps.",
    module: "Quizzes & Flashcards",
    tone: "text-rose-700 dark:text-rose-300",
    border: "border-rose-500/20",
  },
  {
    problem: "Lack of study planning",
    solution:
      "Map out daily and weekly study blocks with clear Pending, In Progress, and Done checkpoints.",
    module: "Study Planner",
    tone: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/20",
  },
  {
    problem: "Difficulty organizing documents",
    solution:
      "Upload PDFs, presentations, and documents once into your Notes library so every StudyWeb tool can reference them.",
    module: "Smart Notes Library",
    tone: "text-amber-800 dark:text-amber-300",
    border: "border-amber-500/20",
  },
  {
    problem: "Lack of personalized learning support",
    solution:
      "Spot weak topics scoring below 70% in Progress Analytics and focus your next revision session where it counts.",
    module: "Progress Analytics",
    tone: "text-blue-700 dark:text-blue-300",
    border: "border-blue-500/20",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    accent: "text-indigo-600 dark:text-indigo-400",
    border: "border-indigo-500/20",
    title: "Create your free StudyWeb account",
    description:
      "Register with your name, email, and password in under a minute to open your private student account.",
  },
  {
    number: "02",
    accent: "text-sky-600 dark:text-sky-400",
    border: "border-sky-500/20",
    title: "Access your personalized learning environment",
    description:
      "Sign straight into your StudyWeb dashboard with Workspaces, Notes, AI Tutor, Quizzes, Flashcards, and Planner ready.",
  },
  {
    number: "03",
    accent: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500/20",
    title: "Learn, organize, practice, and track your progress",
    description:
      "Upload course documents, ask grounded AI questions, revise with active recall, and monitor weak topics over time.",
  },
];

const WHY_STUDYWEB_ITEMS = [
  {
    icon: MessageSquare,
    iconTone: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    title: "Personal AI Tutor",
    body: "Get source-grounded explanations and step-by-step concept breakdowns whenever you get stuck.",
  },
  {
    icon: FolderKanban,
    iconTone: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    title: "All-in-one study workspace",
    body: "Notes, files, summaries, quizzes, flashcards, mind maps, and tasks live together instead of across five apps.",
  },
  {
    icon: Sparkles,
    iconTone: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
    title: "Smart learning tools",
    body: "Generate structured summaries, custom difficulty quizzes, and flashcard decks directly from your study text.",
  },
  {
    icon: BookOpen,
    iconTone: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    title: "Organized study materials",
    body: "Pin, favorite, filter by subject, and export complete course workspaces whenever you need a backup.",
  },
  {
    icon: TrendingUp,
    iconTone: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
    title: "Personalized learning",
    body: "Follow your own quiz performance trends and revisit flagged weak topics before exam week.",
  },
  {
    icon: Smartphone,
    iconTone: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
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
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Built for Students
            </p>
            <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Everything You Need to Learn Better.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              StudyWeb replaces fragmented tabs and passive rereading with one
              structured, vibrant learning environment.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PAIN_SOLUTIONS.map((item, idx) => (
            <ScrollReveal key={item.problem} delay={idx * 0.05}>
              <article
                className={cn(
                  "glass-panel flex h-full flex-col justify-between rounded-2xl border p-6 transition hover:-translate-y-0.5",
                  item.border
                )}
              >
                <div>
                  <p className={cn("text-xs font-semibold", item.tone)}>
                    Solved with {item.module}
                  </p>
                  <h3 className="mt-2 text-lg font-semibold text-foreground">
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
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                Interactive Feature Demos
              </p>
              <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Try a Live Mini-Demo of Every StudyWeb Tool
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Every capability below is built into StudyWeb and includes a
                live demonstration you can click and test right now.
              </p>
            </div>
            <Link
              href="/features"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
            >
              View all features
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STUDYWEB_FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.id] ?? Compass;
            const accent = FEATURE_ACCENTS[feature.id] ?? {
              border: "border-indigo-500/20",
              iconBg: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
              link: "text-indigo-700 dark:text-indigo-300",
            };
            return (
              <ScrollReveal key={feature.id} delay={(index % 3) * 0.06}>
                <article
                  className={cn(
                    "glass-panel glass-interactive flex h-full flex-col justify-between rounded-2xl border p-6",
                    accent.border
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-xl",
                          accent.iconBg
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs text-muted">
                        {feature.appRoute}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-foreground">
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
                      className={cn(
                        "inline-flex items-center gap-1.5 text-sm font-semibold transition hover:underline",
                        accent.link
                      )}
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
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                How It Works
              </p>
              <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                From Sign Up to Smarter Revision in Three Steps
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
            >
              Full walkthrough
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollReveal>

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step, idx) => (
            <ScrollReveal key={step.number} delay={idx * 0.08}>
              <li
                className={cn(
                  "glass-panel flex h-full flex-col justify-between rounded-2xl border p-6 sm:p-7",
                  step.border
                )}
              >
                <div>
                  <span
                    className={cn(
                      "font-mono text-2xl font-bold tabular-nums",
                      step.accent
                    )}
                  >
                    {step.number}
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {step.description}
                  </p>
                </div>
              </li>
            </ScrollReveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function WhyStudyWebSection() {
  return (
    <section className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Why StudyWeb
            </p>
            <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Designed Around How Students Actually Study
            </h2>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_STUDYWEB_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.title} delay={(idx % 3) * 0.06}>
                <div className="h-full rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-6 transition hover:-translate-y-0.5">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl",
                      item.iconTone
                    )}
                  >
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
    <section className="border-t border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12">
        <ScrollReveal className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            Learning Benefits
          </p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Turn Study Hours Into Measurable Understanding
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            StudyWeb connects your notes, active-recall tools, and daily
            planning so every session builds on the last.
          </p>
        </ScrollReveal>

        <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {LEARNING_BENEFITS.map((benefit, idx) => (
            <ScrollReveal key={benefit} delay={(idx % 4) * 0.04}>
              <li className="flex h-full items-start gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-4 text-sm leading-relaxed text-foreground">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>{benefit}</span>
              </li>
            </ScrollReveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PricingAndPoliciesSection() {
  return (
    <section
      id="pricing-overview"
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Pricing &amp; Transparency
              </p>
              <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Simple Student Plans, Clear Terms &amp; Privacy
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Start free forever with no credit card required, and review our
                full pricing tiers, Terms &amp; Conditions, and Privacy Policy anytime.
              </p>
            </div>
            <Link
              href="/pricing"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:opacity-92"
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
              border: "border-emerald-500/25",
              accent: "text-emerald-700 dark:text-emerald-300",
              href: "/signup",
              cta: "Start Free",
            },
            {
              name: "Pro Student",
              price: "$9",
              cadence: "/mo · $7/mo yearly",
              desc: "Unlimited Workspaces, unlimited priority AI & Voice Tutor sessions, exports, and full analytics.",
              border: "border-indigo-500/40 ring-1 ring-indigo-500/25",
              accent: "text-indigo-700 dark:text-indigo-300",
              href: "/pricing",
              cta: "See Pro Details",
            },
            {
              name: "Study Squad",
              price: "$19",
              cadence: "/mo · 5 student seats",
              desc: "Everything in Pro for up to 5 classmates with shared flashcard decks and group quiz rooms.",
              border: "border-rose-500/25",
              accent: "text-rose-700 dark:text-rose-300",
              href: "/pricing",
              cta: "See Squad Details",
            },
          ].map((tier, idx) => (
            <ScrollReveal key={tier.name} delay={idx * 0.06}>
              <div
                className={cn(
                  "glass-panel flex h-full flex-col justify-between rounded-2xl border p-6",
                  tier.border
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-foreground">
                      {tier.name}
                    </h3>
                    <span className={cn("font-mono text-xs font-semibold", tier.accent)}>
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
                  className={cn(
                    "mt-6 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline",
                    tier.accent
                  )}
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
              className="glass-panel group flex items-center justify-between rounded-2xl p-5 transition hover:border-indigo-500/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300">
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
              <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-1 group-hover:text-foreground" />
            </Link>

            <Link
              href="/privacy"
              className="glass-panel group flex items-center justify-between rounded-2xl p-5 transition hover:border-emerald-500/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Privacy Policy
                  </p>
                  <p className="text-xs text-muted">
                    How StudyWeb protects your notes, sessions, and private workspace
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-1 group-hover:text-foreground" />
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
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-600 px-6 py-12 text-center text-white shadow-xl shadow-indigo-500/20 sm:px-12 sm:py-16">
            <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight sm:text-4xl">
              Your Next Learning Journey Starts Here.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/85">
              Start learning smarter with your personal AI-powered study
              environment and 14 color-coded study modules.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-white/92"
                >
                  Open StudyWeb Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-white/92"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/pricing"
                    className="inline-flex h-12 items-center rounded-xl border border-white/30 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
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
