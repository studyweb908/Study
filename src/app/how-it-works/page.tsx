import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "How It Works — Student Workflow",
  description:
    "See how StudyWeb takes you from registration to organized Subject Workspaces, grounded AI tutoring, quizzes, flashcards, and progress tracking.",
  alternates: { canonical: `${baseUrl}/how-it-works` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/how-it-works`,
    siteName: STUDYWEB_BRAND.name,
    title: "How StudyWeb Works",
    description:
      "Five clear steps from creating your student account to consistent exam preparation.",
  },
};

const STEPS = [
  {
    step: "01",
    title: "Join StudyWeb",
    route: "/signup",
    summary: "Create your student account through the registration page.",
    details:
      "Enter your full name, email address, and password on the Sign Up page. Your account is provisioned immediately using StudyWeb's existing authentication system — with zero teacher or parent role clutter.",
  },
  {
    step: "02",
    title: "Enter Your Study Environment",
    route: "/dashboard",
    summary: "Access your existing StudyWeb dashboard automatically.",
    details:
      "Right after signing up or logging in, StudyWeb directs you straight to your personal dashboard (/dashboard), where your study overview, calendar, task list, and full sidebar navigation are ready.",
  },
  {
    step: "03",
    title: "Start Learning",
    route: "/assistant",
    summary:
      "Use AI Tutor, Workspace, Notes, Quizzes, Flashcards, and other available tools.",
    details:
      "Upload PDFs, slides, or notes, ask source-grounded questions in the AI Assistant or Voice Tutor, generate structured summaries, test your recall with practice quizzes, and flip through flashcard decks.",
  },
  {
    step: "04",
    title: "Organize Your Learning",
    route: "/workspace",
    summary: "Save and organize your learning materials by subject.",
    details:
      "Group each class inside its own Subject Workspace. Pin important files, favorite key notes, create visual mind maps, schedule revision tasks in the Study Planner, or collaborate with classmates in Study Groups.",
  },
  {
    step: "05",
    title: "Continue Your Learning Journey",
    route: "/progress",
    summary: "Return to your dashboard and continue where you left off.",
    details:
      "Your session stays active across visits so you can pick up right where you stopped. Track quiz averages, study hours, recent activity, and weak topics under 70% to focus every revision session.",
  },
];

export default function HowItWorksPage() {
  return (
    <PublicShell>
      <section className="px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-muted">How It Works</p>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            A Clear Study Workflow From Day One to Exam Week
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
            Follow the exact path from visitor to active student inside
            StudyWeb.
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <ol className="space-y-5 sm:space-y-6">
            {STEPS.map((item) => (
              <li
                key={item.step}
                className="glass-panel grid gap-4 rounded-2xl p-5 sm:gap-5 sm:p-8 md:grid-cols-12"
              >
                <div className="md:col-span-3">
                  <span className="font-mono text-2xl font-bold tabular-nums text-muted">
                    Step {item.step}
                  </span>
                  <p className="mt-1 font-mono text-xs text-muted">
                    {item.route}
                  </p>
                </div>
                <div className="md:col-span-9">
                  <h2 className="text-xl font-bold text-foreground sm:text-2xl">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-base font-medium text-foreground/90">
                    {item.summary}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                    {item.details}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="glass-panel mt-10 flex flex-col items-stretch justify-between gap-5 rounded-2xl p-5 sm:mt-12 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Ready to enter your StudyWeb dashboard?
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Create a free student account or sign in to continue your
                existing study sessions.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/signup"
                className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 sm:w-auto"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] sm:w-auto"
              >
                Login
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
