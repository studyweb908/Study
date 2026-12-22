import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CreditCard, FileText, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { ScrollReveal } from "@/components/public/scroll-reveal";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read how StudyWeb handles student account information, uploaded study materials, AI processing, authentication sessions, and data protection.",
  alternates: { canonical: `${baseUrl}/privacy` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/privacy`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb Privacy Policy",
    description:
      "How StudyWeb protects student accounts, notes, and workspace data.",
  },
};

const PRIVACY_SECTIONS = [
  {
    id: "information",
    num: "01",
    title: "Information You Provide",
    accent: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    body: "When you register for a StudyWeb account, we store your full name, email address, and a securely hashed representation of your password. Inside the application, we store the study materials you choose to create or upload, including workspaces, notes, summaries, quizzes, flashcards, mind maps, planner tasks, and study group messages.",
  },
  {
    id: "usage",
    num: "02",
    title: "How We Use Your Data",
    accent: "bg-teal-500/12 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
    body: "Your account and study data are used solely to authenticate your sessions, render your personal dashboard and workspaces, generate requested AI tutoring responses, quizzes, summaries, flashcards, and mind maps, and compute your personal study analytics. We never sell student study data.",
  },
  {
    id: "security",
    num: "03",
    title: "Authentication & Security Controls",
    accent: "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
    body: "Passwords are hashed server-side using salted scrypt key derivation and are never stored in plain text. Authenticated requests use signed JSON Web Tokens, private dashboard routes require a valid session, and AI provider credentials remain exclusively on the server.",
  },
  {
    id: "isolation",
    num: "04",
    title: "Search Engine Isolation",
    accent: "bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
    body: "Private student pages — including your dashboard, workspaces, uploaded notes, study groups, and account settings — are excluded from public sitemaps and disallowed from search engine indexing via robots rules.",
  },
  {
    id: "controls",
    num: "05",
    title: "Your Controls & Data Rights",
    accent: "bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
    body: "You can update your profile and preferences in Settings, export individual Subject Workspaces, delete notes or study items inside your account, and sign out from any device at any time. For privacy inquiries, reach out anytime via our Contact Us page.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <section className="relative overflow-hidden px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-16 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-500/15 via-teal-500/12 to-sky-500/15 blur-3xl"
        />
        <div className="relative mx-auto max-w-4xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Legal &middot; Privacy Policy</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Privacy Policy
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            How StudyWeb protects your student account, keeps your uploaded
            notes private, and secures every authenticated session.
          </p>

          <nav
            aria-label="Privacy sections"
            className="mt-6 flex flex-wrap gap-2 text-xs font-semibold"
          >
            {PRIVACY_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="inline-flex min-h-10 items-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-foreground transition hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400"
              >
                {sec.num}. {sec.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <article className="mx-auto max-w-4xl px-4 pb-14 pt-3 sm:px-6 sm:pb-16 sm:pt-4 lg:px-8">
        <div className="space-y-4">
          {PRIVACY_SECTIONS.map((sec, idx) => (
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
              href="/terms"
              className="group flex items-center justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-indigo-500/40"
            >
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Terms &amp; Conditions
                  </p>
                  <p className="text-xs text-muted">Account &amp; AI terms</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>

            <Link
              href="/pricing"
              className="group flex items-center justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-5 transition hover:border-sky-500/40"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="h-5 w-5 text-sky-600 dark:text-sky-400" />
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
              href="/contact"
              className="group flex items-center justify-between rounded-2xl bg-emerald-600 p-5 text-white shadow-sm transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <div>
                <p className="text-sm font-bold">Privacy Questions?</p>
                <p className="text-xs opacity-90">Contact StudyWeb</p>
              </div>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </ScrollReveal>
      </article>
    </PublicShell>
  );
}
