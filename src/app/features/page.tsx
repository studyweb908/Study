import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { GuestStudyTools } from "@/components/public/guest-study-tools";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import {
  FEATURE_CATEGORIES,
  getSiteBaseUrl,
  STUDYWEB_BRAND,
  STUDYWEB_FEATURES,
} from "@/lib/studyweb-catalog";

const baseUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  title: "Features — AI Learning Tools & Workspaces",
  description:
    "Explore StudyWeb's real student learning tools: AI Tutor, Voice Tutor, Subject Workspaces, Smart Notes, Summariser, Quiz Generator, Flashcards, Mind Maps, Planner, Progress Analytics, and Study Groups.",
  alternates: { canonical: `${baseUrl}/features` },
  openGraph: {
    type: "website",
    url: `${baseUrl}/features`,
    siteName: STUDYWEB_BRAND.name,
    title: "StudyWeb Features — Built for Student Learning",
    description:
      "Every AI tutoring, organization, active-recall, and planning module inside StudyWeb.",
  },
};

export default function FeaturesPage() {
  return (
    <PublicShell>
      <section className="px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-muted">
              StudyWeb Features &middot; Verified Platform Modules
            </p>
            <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              Every Study Tool You Need, Connected in One Workspace
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted sm:mt-5 sm:text-lg">
              StudyWeb combines contextual AI assistance, structured subject
              organization, active-recall practice, and progress analytics inside
              a single student workspace.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/signup"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 sm:w-auto"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] sm:w-auto"
              >
                Login to StudyWeb
              </Link>
            </div>
          </div>

          <nav
            aria-label="Feature categories"
            className="mt-8 flex gap-2 overflow-x-auto border-t border-[var(--panel-divider)] pt-5 pb-1 scrollbar-none sm:mt-10 sm:flex-wrap sm:overflow-visible sm:pt-6"
          >
            {FEATURE_CATEGORIES.map((cat) => (
              <a
                key={cat.id}
                href={`#${cat.id}`}
                className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-3.5 text-sm font-medium text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-10 sm:px-4"
              >
                {cat.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {FEATURE_CATEGORIES.map((category) => {
        const items = STUDYWEB_FEATURES.filter(
          (f) => f.category === category.id
        );
        return (
          <section
            key={category.id}
            id={category.id}
            className="scroll-mt-20 border-t border-[var(--panel-divider)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
          >
            <div className="mx-auto max-w-7xl">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {category.title}
                </h2>
                <p className="mt-2.5 text-base leading-relaxed text-muted">
                  {category.subtitle}
                </p>
              </div>

              <div className="mt-7 grid gap-5 sm:mt-8 sm:gap-6 lg:grid-cols-2">
                {items.map((feature) => (
                  <article
                    key={feature.id}
                    className="glass-panel flex flex-col justify-between rounded-2xl p-5 sm:p-7"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xl font-bold text-foreground">
                          {feature.name}
                        </h3>
                        <span className="shrink-0 font-mono text-xs text-muted">
                          {feature.appRoute}
                        </span>
                      </div>

                      <dl className="mt-5 space-y-4 text-sm leading-relaxed">
                        <div>
                          <dt className="font-semibold text-foreground">
                            What it does
                          </dt>
                          <dd className="mt-1 text-muted">
                            {feature.whatItDoes}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-foreground">
                            Why it is useful
                          </dt>
                          <dd className="mt-1 text-muted">
                            {feature.whyItMatters}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-foreground">
                            How students use it
                          </dt>
                          <dd className="mt-1 text-muted">
                            {feature.howStudentsUseIt}
                          </dd>
                        </div>
                      </dl>

                      <ul className="mt-5 space-y-2 border-t border-[var(--panel-divider)] pt-4 text-xs text-muted">
                        {feature.previewItems.map((bullet) => (
                          <li key={bullet} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-4">
                      <span className="text-xs text-muted">
                        Included in StudyWeb
                      </span>
                      <Link
                        href={`/signup?next=${encodeURIComponent(feature.appRoute)}`}
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-foreground hover:underline"
                      >
                        Open after sign up
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );
      })}

      <div className="border-t border-[var(--panel-divider)]">
        <PublicErrorBoundary compact>
          <GuestStudyTools />
        </PublicErrorBoundary>
      </div>
    </PublicShell>
  );
}
