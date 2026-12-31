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
import { AmbientGlassCanvas } from "@/components/layout/route-transition";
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
    <div className="scrollbar-thin relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[var(--background)] text-foreground lg:flex-row">
      <AmbientGlassCanvas />
      <aside className="relative z-10 hidden w-full max-w-[440px] shrink-0 flex-col justify-between overflow-hidden border-r border-[var(--panel-border)] bg-[#0f172a]/92 px-8 py-10 text-[#f4f2ee] backdrop-blur-xl lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/4 h-72 w-72 rounded-full opacity-30 blur-[100px]"
          style={{ background: "var(--orb-1)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-12 h-64 w-64 rounded-full opacity-25 blur-[100px]"
          style={{ background: "var(--orb-2)" }}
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

      <main
        id="auth-main"
        className="flex min-h-full flex-1 flex-col justify-start px-3.5 py-6 sm:justify-center sm:px-6 sm:py-8 lg:px-10"
      >
        <a
          href="#auth-form-card"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-lg focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to form
        </a>
        <div id="auth-form-card" className="mx-auto w-full max-w-[460px]">
          <div className="mb-5 flex items-center justify-between gap-3 sm:mb-6">
            <Link
              href="/"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-1 text-sm font-medium text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Back to home</span>
              <span className="hidden sm:inline">Back to StudyWeb Home</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
            >
              <BrandEmblem className="h-7 w-7 shrink-0" />
              <span className="text-sm font-bold text-foreground">StudyWeb</span>
            </Link>
          </div>

          <PublicErrorBoundary compact>{children}</PublicErrorBoundary>
        </div>
      </main>
    </div>
  );
}
