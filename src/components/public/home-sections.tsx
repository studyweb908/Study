"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import studySessionImg from "@/assets/images/studyweb_study_session_1797299541518.jpg";

const CORE_CAPABILITIES = [
  {
    id: "ai-tutor",
    icon: MessageSquare,
    title: "Source-Cited AI Tutor",
    description:
      "Ask questions directly against your uploaded slides and readings, or switch to Voice Tutor for hands-free review.",
    route: "/assistant",
    tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
  {
    id: "quizzes",
    icon: ClipboardList,
    title: "Practice Quizzes",
    description:
      "Generate multiple-choice, true/false, and short-answer tests with instant grading and weak-topic tracking.",
    route: "/quizzes",
    tone: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  },
  {
    id: "flashcards",
    icon: Layers,
    title: "Active Recall Flashcards",
    description:
      "Build flippable 3D revision decks from any lecture document and mark tricky cards for targeted review.",
    route: "/flashcards",
    tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "mind-maps",
    icon: GitBranch,
    title: "Visual Mind Maps",
    description:
      "Map how concepts connect across chapters so complex topics make sense at a glance.",
    route: "/mind-maps",
    tone: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  },
  {
    id: "planner",
    icon: CalendarDays,
    title: "Study Planner & Analytics",
    description:
      "Schedule daily blocks, monitor study hours, and focus revision where your quiz scores need lift.",
    route: "/planner",
    tone: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01.",
    title: "Organize each course in a workspace",
    description:
      "Create a workspace per class or exam and upload PDFs, lecture slides, notes, or article links in one step.",
  },
  {
    number: "02.",
    title: "Study actively with AI-generated tools",
    description:
      "Ask the AI Tutor about tricky concepts, generate concise summaries, and build practice quizzes or flashcard decks.",
  },
  {
    number: "03.",
    title: "Follow your plan and close weak spots",
    description:
      "Check off daily study tasks and let Progress Analytics highlight topics scoring below 70% before exam day.",
  },
];

export function ValuePropositionSection() {
  return null;
}

export function WhyStudyWebSection() {
  return null;
}

export function LearningBenefitsSection() {
  return null;
}

export function FeatureShowcaseSection() {
  const { user } = useAuth();

  return (
    <section
      id="features"
      className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Core Capabilities
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              Everything your coursework needs, connected under one roof.
            </h2>
          </div>
          <Link
            href="/features"
            className="type-body inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap font-semibold text-[var(--primary)] hover:underline"
          >
            Explore all 14 modules
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Asymmetric Editorial Bento Grid on 8pt Rhythm */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Marquee Feature Card with Editorial Photo */}
          <article className="glass-layer-2 flex flex-col justify-between overflow-hidden rounded-3xl lg:col-span-7">
            <div className="p-6 sm:p-8">
              <div className="glass-layer-1 flex h-10 w-10 items-center justify-center rounded-xl text-sky-700 dark:text-sky-300">
                <FolderKanban className="h-5 w-5" />
              </div>
              <h3 className="type-title mt-4 font-semibold text-foreground">
                Subject Workspaces
              </h3>
              <p className="type-body mt-2 max-w-xl text-muted">
                Group every class into its own dedicated workspace. Upload
                files, paste study links, generate summaries, quizzes,
                flashcards, and mind maps — or export your entire course as a
                ZIP archive.
              </p>
              <Link
                href={user ? "/workspace" : "/signup?next=%2Fworkspace"}
                className="type-body mt-4 inline-flex min-h-10 items-center gap-2 font-semibold text-[var(--primary)] hover:underline"
              >
                {user ? "Open Workspaces" : "Create your first workspace"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="relative aspect-[16/9] w-full border-t border-[var(--panel-divider)] bg-[var(--canvas-bg)]">
              <Image
                src={studySessionImg}
                alt="Study table with textbook, flashcards, and tablet notes"
                fill
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
              />
            </div>
          </article>

          {/* Complementary Stacked Capabilities */}
          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {CORE_CAPABILITIES.slice(0, 2).map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className="glass-layer-2 flex flex-col justify-between rounded-3xl p-6"
                >
                  <div>
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl",
                        item.tone
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="type-title mt-4 font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="type-body mt-2 text-muted">
                      {item.description}
                    </p>
                  </div>
                  <Link
                    href={
                      user
                        ? item.route
                        : `/signup?next=${encodeURIComponent(item.route)}`
                    }
                    className="type-body mt-4 inline-flex min-h-10 items-center gap-2 font-semibold text-[var(--primary)] hover:underline"
                  >
                    {user ? `Open ${item.title}` : "Get started"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>

          {/* Lower Three Focused Capabilities */}
          {CORE_CAPABILITIES.slice(2).map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.id}
                className="glass-layer-2 flex flex-col justify-between rounded-3xl p-6 lg:col-span-4"
              >
                <div>
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl",
                      item.tone
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="type-title mt-4 font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="type-body mt-2 text-muted">
                    {item.description}
                  </p>
                </div>
                <Link
                  href={
                    user
                      ? item.route
                      : `/signup?next=${encodeURIComponent(item.route)}`
                  }
                  className="type-body mt-4 inline-flex min-h-10 items-center gap-2 font-semibold text-[var(--primary)] hover:underline"
                >
                  {user ? `Open ${item.title}` : "Try inside StudyWeb"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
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
      className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              How It Works
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              From raw lecture files to exam readiness in three steps.
            </h2>
          </div>
          <Link
            href="/how-it-works"
            className="type-body inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap font-semibold text-[var(--primary)] hover:underline"
          >
            Read full walkthrough
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li
              key={step.number}
              className="glass-layer-2 flex flex-col justify-between rounded-3xl p-6"
            >
              <div>
                <span className="type-title font-mono font-bold tabular-nums text-[var(--primary)]">
                  {step.number}
                </span>
                <h3 className="type-title mt-4 font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="type-body mt-2 text-muted">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function PricingAndPoliciesSection() {
  return (
    <section
      id="pricing-overview"
      className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Student Plans
            </p>
            <h2 className="type-display font-display mt-2 font-semibold text-foreground">
              Start free, upgrade only when you need more.
            </h2>
          </div>
          <Link
            href="/pricing"
            className="type-body inline-flex min-h-10 w-fit shrink-0 items-center gap-2 whitespace-nowrap font-semibold text-[var(--primary)] hover:underline"
          >
            Compare all plans
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {[
            {
              name: "Free Student",
              price: "$0",
              cadence: "forever",
              desc: "3 Subject Workspaces, AI Tutor, Summariser, Quizzes, Flashcards, Mind Maps, and Study Planner.",
              featured: false,
              href: "/signup",
              cta: "Start Free",
            },
            {
              name: "Pro Student",
              price: "$9",
              cadence: "per month",
              desc: "Unlimited Workspaces, priority AI & Voice Tutor sessions, ZIP exports, and full mastery analytics.",
              featured: true,
              href: "/pricing",
              cta: "View Pro Plan",
            },
            {
              name: "Study Squad",
              price: "$19",
              cadence: "per month · 5 seats",
              desc: "Everything in Pro for up to 5 classmates with shared flashcard decks and group study rooms.",
              featured: false,
              href: "/pricing",
              cta: "View Squad Plan",
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={cn(
                "flex flex-col justify-between rounded-3xl p-6 sm:p-8",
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
                <p className="type-display mt-4 font-mono font-bold tabular-nums text-foreground">
                  {tier.price}
                </p>
                <p className="type-body mt-4 text-muted">
                  {tier.desc}
                </p>
              </div>
              <Link
                href={tier.href}
                className={cn(
                  "type-body mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-all duration-150",
                  tier.featured
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-[0_4px_14px_-4px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.2)] hover:opacity-90"
                    : "glass-layer-1 text-foreground hover:bg-[var(--panel-hover)]"
                )}
              >
                {tier.cta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <div className="type-caption mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-muted">
          <span className="inline-flex min-h-10 items-center gap-2 font-medium text-foreground">
            <TrendingUp className="h-4 w-4 text-[var(--primary)]" />
            Built for student privacy
          </span>
          <span aria-hidden="true" className="hidden sm:inline">&middot;</span>
          <Link
            href="/terms"
            className="inline-flex min-h-10 items-center hover:text-foreground hover:underline"
          >
            Terms &amp; Conditions
          </Link>
          <span aria-hidden="true" className="hidden sm:inline">&middot;</span>
          <Link
            href="/privacy"
            className="inline-flex min-h-10 items-center hover:text-foreground hover:underline"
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
    <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-[#0f172a]/95 px-6 py-12 text-center text-white shadow-[0_24px_56px_-24px_var(--primary-glow)] backdrop-blur-xl sm:px-12 sm:py-16 dark:bg-[#111827]/90">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{ background: "var(--orb-1)" }}
          />
          <div className="relative z-10">
            <h2 className="type-display font-display mx-auto max-w-2xl font-semibold">
              Ready to bring your classes into one calm workspace?
            </h2>
            <p className="type-body mx-auto mt-4 max-w-xl text-slate-300">
              Create a free account to organize notes, talk to your AI Tutor, and
              prepare for exams without juggling five separate apps.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="type-body inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 sm:w-auto"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="type-body inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-slate-950 transition-opacity duration-150 hover:opacity-90 sm:w-auto"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="type-body inline-flex h-12 w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 font-semibold text-white transition-colors duration-150 hover:bg-white/12 sm:w-auto"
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
