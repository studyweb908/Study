import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { getSiteBaseUrl, STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Terms and Conditions — StudyWeb",
  description:
    "Review the Terms and Conditions governing student accounts, acceptable academic use, user-owned study content, and AI-assisted study tools on StudyWeb.",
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

export default function TermsPage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-muted">
          Legal &middot; Terms and Conditions
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-foreground">
          Terms and Conditions
        </h1>
        <p className="mt-4 text-sm text-muted">
          By creating an account or accessing StudyWeb, you agree to the
          following terms governing use of the platform.
        </p>

        <div className="mt-10 space-y-8 border-t border-[var(--panel-divider)] pt-8 text-sm leading-relaxed text-muted sm:text-base">
          <section>
            <h2 className="text-xl font-bold text-foreground">
              1. Student Accounts &amp; Responsibility
            </h2>
            <p className="mt-2.5">
              You are responsible for maintaining the confidentiality of your
              login credentials and for all activity conducted under your
              StudyWeb account. Please provide accurate registration details and
              use a strong, unique password.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              2. Acceptable Educational Use
            </h2>
            <p className="mt-2.5">
              StudyWeb is built to help students understand concepts, organize
              study materials, and practice active recall. You agree not to
              misuse the platform, attempt unauthorized access to other users&apos;
              data, abuse rate-limited endpoints, or upload unlawful or
              malicious content.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              3. Your Study Materials
            </h2>
            <p className="mt-2.5">
              You retain ownership of the notes, documents, flashcards, and
              other materials you upload or author in StudyWeb. You grant
              StudyWeb permission only to store and process those materials as
              needed to provide the features you invoke inside your workspace.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              4. AI-Assisted Study Outputs
            </h2>
            <p className="mt-2.5">
              AI-generated explanations, summaries, quizzes, flashcards, and
              mind maps are study aids designed to support revision. Always
              verify critical academic definitions, formulas, and exam
              requirements against your official course materials.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground">
              5. Privacy &amp; Contact
            </h2>
            <p className="mt-2.5">
              Use of StudyWeb is also governed by our{" "}
              <Link href="/privacy" className="font-semibold text-foreground underline">
                Privacy Policy
              </Link>
              . Questions regarding these terms can be submitted via our{" "}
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
