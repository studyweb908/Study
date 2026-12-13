"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  FolderKanban,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { PublicErrorBoundary } from "@/components/public/public-error-boundary";
import { STUDYWEB_BRAND } from "@/lib/studyweb-catalog";

const AUTH_HIGHLIGHTS = [
  {
    icon: MessageSquare,
    title: "Personal AI Tutor",
    description:
      "Ask questions grounded in your uploaded lecture slides and study notes.",
  },
  {
    icon: FolderKanban,
    title: "Subject Workspaces",
    description:
      "Keep notes, summaries, quizzes, flashcards, and mind maps grouped per course.",
  },
  {
    icon: TrendingUp,
    title: "Progress Analytics",
    description:
      "Track quiz scores, activity history, and weak topics automatically.",
  },
  {
    icon: CalendarCheck,
    title: "Study Planner",
    description:
      "Organize daily and weekly study tasks so exam preparation stays on track.",
  },
];

export function AuthPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="scrollbar-thin flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-[var(--background)] text-foreground lg:flex-row">
      <aside className="relative hidden w-full max-w-[440px] shrink-0 flex-col justify-between overflow-hidden border-r border-[var(--panel-border)] bg-[#141414] px-9 py-10 text-[#f4f2ee] lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/4 h-72 w-72 rounded-full opacity-25 blur-[100px]"
          style={{ background: "var(--pastel-lavender)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-12 h-64 w-64 rounded-full opacity-20 blur-[100px]"
          style={{ background: "var(--pastel-mint)" }}
        />

        <div className="relative">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <BrandEmblem className="h-9 w-9 invert brightness-110 contrast-125" />
            <span className="text-lg font-bold tracking-tight">
              {STUDYWEB_BRAND.name}
            </span>
          </Link>

          <h2 className="mt-10 text-3xl font-bold leading-tight tracking-tight">
            {STUDYWEB_BRAND.tagline}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#f4f2ee]/75">
            Sign in to enter your existing StudyWeb student dashboard,
            workspaces, AI Tutor, notes, quizzes, and flashcards.
          </p>

          <ul className="mt-8 space-y-4">
            {AUTH_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#f4f2ee]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#f4f2ee]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#f4f2ee]/70">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative pt-8 text-xs text-[#f4f2ee]/60">
          Student learning platform &middot; Private authenticated workspace
        </p>
      </aside>

      <main className="flex min-h-full flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:px-10">
        <div className="mx-auto w-full max-w-[460px]">
          <div className="mb-6 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to StudyWeb Home
            </Link>
            <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
              <BrandEmblem className="h-7 w-7" />
              <span className="text-sm font-bold text-foreground">StudyWeb</span>
            </Link>
          </div>

          <PublicErrorBoundary compact>{children}</PublicErrorBoundary>
        </div>
      </main>
    </div>
  );
}
