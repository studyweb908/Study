import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "About Us — Mission & Vision",
  description:
    "Learn about StudyWeb's mission to make intelligent, organized, and effective AI-assisted learning accessible to every student.",
  alternates: { canonical: `${baseUrl}/about` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/about`,
    siteName: STUDYWEB_BRAND.name,
    title: "About StudyWeb",
    description:
      "Make intelligent, organized, and effective learning accessible to every student.",
  },
};

const PRINCIPLES = [
  {
    icon: BookOpen,
    title: "Built Around Real Study Habits",
    description:
      "Effective learning combines understanding concepts, organizing reference materials, practicing active recall, and reviewing consistently over time. StudyWeb brings those workflows under one roof.",
  },
  {
    icon: Compass,
    title: "Grounded AI Assistance",
    description:
      "AI works best in education when it clarifies ideas rather than replacing student thinking. StudyWeb grounds tutoring, summaries, quizzes, and flashcards in the notes you upload.",
  },
  {
    icon: ShieldCheck,
    title: "Focused, Private Student Spaces",
    description:
      "Your courses, uploaded documents, quiz attempts, and study plans belong in a calm, distraction-free personal workspace protected by authenticated sessions.",
  },
];

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-muted">
            About StudyWeb &middot; {STUDYWEB_BRAND.tagline}
          </p>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Purpose-Built for Students Who Want to Learn Deeper
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
            {STUDYWEB_BRAND.description}
          </p>
        </div>
      </section>

      <section className="border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto grid max-w-5xl gap-5 sm:gap-6 md:grid-cols-2">
          <article className="glass-panel rounded-2xl p-5 sm:p-8">
            <p className="text-xs font-semibold tracking-wide text-muted">
              Our Mission
            </p>
            <h2 className="mt-3 text-xl font-bold leading-snug text-foreground sm:text-2xl">
              Make intelligent, organized, and effective learning accessible to
              every student.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              Students should not have to juggle disconnected folders, passive
              PDFs, and generic chat windows just to prepare for an exam.
              StudyWeb brings structure and clear guidance to everyday studying.
            </p>
          </article>

          <article className="glass-panel rounded-2xl p-5 sm:p-8">
            <p className="text-xs font-semibold tracking-wide text-muted">
              Our Vision
            </p>
            <h2 className="mt-3 text-xl font-bold leading-snug text-foreground sm:text-2xl">
              Create a connected learning environment where students can
              understand more, achieve more, and take control of their
              education.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              When study organization, active revision, and contextual AI
              support reinforce each other, students spend less time searching
              for materials and more time mastering ideas.
            </p>
          </article>
        </div>

        <div className="mx-auto mt-12 max-w-5xl sm:mt-14">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Our Commitment to AI-Assisted Education
          </h2>
          <div className="mt-6 grid gap-5 sm:gap-6 md:grid-cols-3">
            {PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 sm:p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] text-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="glass-panel mt-10 flex flex-col items-stretch justify-between gap-5 rounded-2xl p-5 sm:mt-12 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Start building your study workspace today
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Create a student account or get in touch with questions about
                StudyWeb.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/signup"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 sm:w-auto"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] sm:w-auto"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
