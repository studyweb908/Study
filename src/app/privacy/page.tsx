import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Privacy Policy — StudyWeb",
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

export default function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-muted">
          Legal &middot; Privacy Policy
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-foreground">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm text-muted">
          This Privacy Policy explains how StudyWeb collects, uses, and protects
          information when you visit the public website or use your StudyWeb
          student account.
        </p>

        <div className="mt-10 space-y-8 border-t border-[var(--panel-divider)] pt-8 text-sm leading-relaxed text-muted sm:text-base">
          <section>
            <h2 className="text-xl font-bold text-foreground">
              1. Information You Provide
            </h2>
            <p className="mt-2.5">
              When you register for a StudyWeb account, we store your full name,
              email address, and a securely hashed representation of your
              password. Inside the application, we store the study materials you
              choose to create or upload, including workspaces, notes,
              summaries, quizzes, flashcards, mind maps, planner tasks, and
              study group messages.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              2. How We Use Your Data
            </h2>
            <p className="mt-2.5">
              Your account and study data are used solely to authenticate your
              sessions, render your personal dashboard and workspaces, generate
              requested AI tutoring responses, quizzes, summaries, flashcards,
              and mind maps, and compute your personal study analytics.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              3. Authentication &amp; Security Controls
            </h2>
            <p className="mt-2.5">
              Passwords are hashed server-side using salted scrypt key
              derivation and are never stored in plain text. Authenticated
              requests use signed JSON Web Tokens, private dashboard routes
              require a valid session, and AI provider credentials are kept
              exclusively on the server.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              4. Search Engine Isolation
            </h2>
            <p className="mt-2.5">
              Private student pages — including your dashboard, workspaces,
              uploaded notes, study groups, and account settings — are excluded
              from public sitemaps and disallowed from search engine indexing
              via robots rules.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              5. Your Controls
            </h2>
            <p className="mt-2.5">
              You can update your profile and preferences in Settings, export
              individual Subject Workspaces, delete notes or study items inside
              your account, and sign out from any device at any time. For
              privacy inquiries, please reach out through our{" "}
              <Link href="/contact" className="font-semibold text-foreground underline">
                Contact Us
              </Link>{" "}
              page.
            </p>
          </section>
        </div>
      </article>
    </PublicShell>
  );
}
