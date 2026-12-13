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
  title: "Features — StudyWeb AI Learning Tools & Workspaces",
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
      <section className="px-4 pb-12 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-muted">
              StudyWeb Features &middot; Verified Platform Modules
            </p>
            <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Every Study Tool You Need, Connected in One Workspace
            </h1>
            <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">
              StudyWeb combines contextual AI assistance, structured subject
              organization, active-recall practice, and progress analytics inside
              a single student workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
              >
                Login to StudyWeb
              </Link>
            </div>
          </div>

          <nav
            aria-label="Feature categories"
            className="mt-10 flex flex-wrap gap-2 border-t border-[var(--panel-divider)] pt-6"
          >
            {FEATURE_CATEGORIES.map((cat) => (
              <a
                key={cat.id}
                href={`#${cat.id}`}
                className="inline-flex h-10 items-center whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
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
            className="border-t border-[var(--panel-divider)] px-4 py-16 sm:px-6 lg:px-8"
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

              <div className="mt-8 grid gap-6 lg:grid-cols-2">
                {items.map((feature) => (
                  <article
                    key={feature.id}
                    className="glass-panel flex flex-col justify-between rounded-2xl p-6 sm:p-7"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-xl font-bold text-foreground">
                          {feature.name}
                        </h3>
                        <span className="font-mono text-xs text-muted">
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

                    <div className="mt-6 flex items-center justify-between border-t border-[var(--panel-divider)] pt-4">
                      <span className="text-xs text-muted">
                        Included in StudyWeb
                      </span>
                      <Link
                        href={`/signup?next=${encodeURIComponent(feature.appRoute)}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:underline"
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
