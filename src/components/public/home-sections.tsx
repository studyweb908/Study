"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  Compass,
  FileText,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquare,
  Mic,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { STUDYWEB_FEATURES } from "@/lib/studyweb-catalog";
import { useAuth } from "@/components/providers/auth-provider";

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

const PAIN_SOLUTIONS = [
  {
    problem: "Disorganized study materials",
    solution:
      "Group every course into dedicated Subject Workspaces with notes, summaries, quizzes, and decks side by side.",
    module: "Subject Workspaces",
  },
  {
    problem: "Difficulty understanding concepts",
    solution:
      "Ask the AI Tutor or Voice Tutor to break down hard topics directly from your uploaded lecture notes.",
    module: "AI Tutor & Voice Tutor",
  },
  {
    problem: "Inefficient revision",
    solution:
      "Move past passive rereading with AI-generated practice quizzes, flippable flashcards, and visual mind maps.",
    module: "Quizzes & Flashcards",
  },
  {
    problem: "Lack of study planning",
    solution:
      "Map out daily and weekly study blocks with clear Pending, In Progress, and Done checkpoints.",
    module: "Study Planner",
  },
  {
    problem: "Difficulty organizing documents",
    solution:
      "Upload PDFs, presentations, and documents once into your Notes library so every StudyWeb tool can reference them.",
    module: "Smart Notes Library",
  },
  {
    problem: "Lack of personalized learning support",
    solution:
      "Spot weak topics scoring below 70% in Progress Analytics and focus your next revision session where it counts.",
    module: "Progress Analytics",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Create your free StudyWeb account",
    description:
      "Register with your name, email, and password in under a minute to open your private student account.",
  },
  {
    number: "02",
    title: "Access your personalized learning environment",
    description:
      "Sign straight into your StudyWeb dashboard with Workspaces, Notes, AI Tutor, Quizzes, Flashcards, and Planner ready.",
  },
  {
    number: "03",
    title: "Learn, organize, practice, and track your progress",
    description:
      "Upload course documents, ask grounded AI questions, revise with active recall, and monitor weak topics over time.",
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
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-muted">Built for Students</p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything You Need to Learn Better.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted">
            StudyWeb replaces fragmented tabs and passive rereading with one
            structured learning environment.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PAIN_SOLUTIONS.map((item) => (
            <article
              key={item.problem}
              className="glass-panel flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <p className="text-xs font-medium text-muted">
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
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeatureShowcaseSection() {
  const { user } = useAuth();
  const featuredIds = [
    "ai-tutor",
    "workspace",
    "notes",
    "quizzes",
    "flashcards",
    "planner",
    "summariser",
    "progress",
    "mind-maps",
    "groups",
  ];
  const showcaseFeatures = featuredIds
    .map((id) => STUDYWEB_FEATURES.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  return (
    <section
      id="features-showcase"
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-muted">
              Verified StudyWeb Modules
            </p>
            <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Real Study Tools Connected in One Ecosystem
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Every capability listed here is already built into your StudyWeb
              application and ready when you sign in.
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

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {showcaseFeatures.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.id] ?? Compass;
            const isWide = index === 0 || index === 1;
            return (
              <article
                key={feature.id}
                className={`glass-panel glass-interactive flex flex-col justify-between rounded-2xl p-6 ${
                  isWide ? "lg:col-span-3 xl:col-span-1" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground">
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

                  <p className="mt-3 text-xs font-medium text-foreground/85">
                    Benefit: {feature.benefit}
                  </p>

                  <ul className="mt-4 space-y-1.5 border-t border-[var(--panel-divider)] pt-4 text-xs text-muted">
                    {feature.previewItems.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  <Link
                    href={
                      user
                        ? feature.appRoute
                        : `/signup?next=${encodeURIComponent(feature.appRoute)}`
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition hover:underline"
                  >
                    {user ? `Open ${feature.name}` : "Start using free"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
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
      className="border-t border-[var(--panel-divider)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-muted">How It Works</p>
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

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li
              key={step.number}
              className="glass-panel flex flex-col justify-between rounded-2xl p-6 sm:p-7"
            >
              <div>
                <span className="font-mono text-2xl font-bold tabular-nums text-muted">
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
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-muted">Why StudyWeb</p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Designed Around How Students Actually Study
          </h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_STUDYWEB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {item.body}
                </p>
              </div>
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
        <div className="lg:col-span-5">
          <p className="text-sm font-medium text-muted">Learning Benefits</p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Turn Study Hours Into Measurable Understanding
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            StudyWeb connects your notes, active-recall tools, and daily
            planning so every session builds on the last.
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {LEARNING_BENEFITS.map((benefit) => (
            <li
              key={benefit}
              className="flex items-start gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-4 text-sm leading-relaxed text-foreground"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)]">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  const { user, loading } = useAuth();

  return (
    <section className="px-4 pb-24 pt-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="glass-panel rounded-3xl px-6 py-12 text-center sm:px-12 sm:py-16">
          <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Your Next Learning Journey Starts Here.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted">
            Start learning smarter with your personal AI-powered study
            environment.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
              >
                Open StudyWeb Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/signup"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
