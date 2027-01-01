import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CreditCard, FileText, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { ScrollReveal } from "@/components/public/scroll-reveal";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Review the Terms and Conditions governing student accounts, acceptable academic use, user-owned study content, pricing, and AI-assisted study tools on StudyWeb.",
  alternates: { canonical: `${baseUrl}/terms` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/terms`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb Terms and Conditions",
    description:
      "Terms governing the use of the StudyWeb public website and student learning platform.",
  },
};

const TERMS_SECTIONS = [
  {
    id: "accounts",
    num: "01",
    title: "Student Accounts & Responsibility",
    accent: "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
    body: "You are responsible for maintaining the confidentiality of your login credentials and for all activity conducted under your StudyWeb account. Please provide accurate registration details and protect your account with a strong, unique password.",
  },
  {
    id: "acceptable-use",
    num: "02",
    title: "Acceptable Educational Use",
    accent: "bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
    body: "StudyWeb is built to help students understand concepts, organize study materials, and practice active recall. You agree not to misuse the platform, attempt unauthorized access to other users' data, abuse rate-limited endpoints, or upload unlawful or malicious content.",
  },
  {
    id: "ownership",
    num: "03",
    title: "Your Study Materials & Ownership",
    accent: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    body: "You retain full ownership of the notes, documents, flashcards, quizzes, and other materials you upload or author in StudyWeb. You grant StudyWeb permission solely to store and process those materials as needed to deliver the features you invoke inside your workspace.",
  },
  {
    id: "ai-outputs",
    num: "04",
    title: "AI-Assisted Study Outputs",
    accent: "bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
    body: "AI-generated explanations, voice coaching, summaries, quizzes, flashcards, and mind maps are study aids designed to accelerate revision. Always verify critical academic definitions, formulas, citations, and exam requirements against your official course materials.",
  },
  {
    id: "plans",
    num: "05",
    title: "Free Access, Plans & Cancellation",
    accent: "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    body: "StudyWeb offers a free student tier with core workspaces, notes, AI study help, quizzes, and flashcards. Paid student plans, when active, are billed clearly on the cadence you select and may be changed or canceled without deleting your personal study notes.",
  },
  {
    id: "privacy-contact",
    num: "06",
    title: "Privacy Policy & Support Contact",
    accent: "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
    body: "Use of StudyWeb is also governed by our Privacy Policy, which explains how account data and study records are secured. Questions or feedback about these Terms can be submitted anytime via our Contact Us page.",
  },
];

export default function TermsPage() {
  return (
    <PublicShell>
      <section className="relative overflow-hidden px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-16 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle at 50% 45%, var(--orb-1), var(--orb-2), transparent 72%)" }}
        />
        <div className="relative mx-auto max-w-4xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--primary)]">
            <FileText className="h-4 w-4" />
            <span>Legal &middot; Terms and Conditions</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Terms and Conditions
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Clear, plain-language terms governing your StudyWeb student account,
            your ownership of notes and files, and responsible use of AI study
            tools.
          </p>

          <nav
            aria-label="Terms sections"
            className="mt-6 flex flex-wrap gap-2 text-xs font-semibold"
          >
            {TERMS_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="inline-flex min-h-10 items-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-foreground transition hover:border-indigo-500/40 hover:text-indigo-600 dark:hover:text-indigo-400"
              >
                {sec.num}. {sec.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <article className="mx-auto max-w-4xl px-4 pb-14 pt-3 sm:px-6 sm:pb-16 sm:pt-4 lg:px-8">
        <div className="space-y-4">
          {TERMS_SECTIONS.map((sec, idx) => (
            <ScrollReveal key={sec.id} delay={idx * 0.04}>
              <section
                id={sec.id}
                className="glass-panel scroll-mt-24 rounded-2xl border border-[var(--panel-border)] p-5 sm:p-7"
              >
                <div className="flex items-start gap-3 sm:gap-4">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums ${sec.accent}`}
                  >
                    {sec.num}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-foreground sm:text-xl">
                      {sec.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                      {sec.body}
                    </p>
                  </div>
                </div>
              </section>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={0.1}>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <Link
              href="/privacy"
              className="group flex items-center justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-emerald-500/40"
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Privacy Policy
                  </p>
                  <p className="text-xs text-muted">Data &amp; security</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>

            <Link
              href="/pricing"
              className="group flex items-center justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-indigo-500/40"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    View Pricing
                  </p>
                  <p className="text-xs text-muted">Free, Pro &amp; Squad</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>

            <Link
              href="/signup"
              className="group flex items-center justify-between rounded-2xl bg-indigo-600 p-5 text-white shadow-sm transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <div>
                <p className="text-sm font-bold">Start Studying Free</p>
                <p className="text-xs text-indigo-100">Create your account</p>
              </div>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </ScrollReveal>
      </article>
    </PublicShell>
  );
}
