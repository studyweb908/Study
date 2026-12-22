"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import heroDeskImg from "@/assets/images/studyweb_hero_desk_1797299542206.jpg";

export function HomeHero() {
  const { user, loading } = useAuth();

  return (
    <section className="px-4 pb-12 pt-7 sm:px-6 sm:pt-10 md:pb-24 md:pt-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-stretch gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-[var(--primary)]">
              StudyWeb for Students
            </p>

            <h1 className="font-display mt-2.5 max-w-xl text-balance text-[clamp(2rem,4.2vw,3.75rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:mt-3">
              Study everything in one calm, intelligent workspace.
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:mt-5 sm:text-[17px]">
              Keep lecture slides, class notes, AI tutoring, practice quizzes,
              flashcards, mind maps, and your weekly exam plan together in one
              focused place.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/signup"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  Start Learning Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <Link
                href="#live-preview"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] px-5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
              >
                Try interactive preview
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--panel-divider)] pt-5 text-xs text-muted sm:mt-8 sm:gap-x-4 sm:pt-6 sm:text-sm">
              <span className="font-medium text-foreground">Free to start</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">&middot;</span>
              <span>14 integrated study tools</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">&middot;</span>
              <span>Source-cited AI answers</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[250px] overflow-hidden rounded-3xl border border-[var(--panel-border)] bg-[var(--surface)] shadow-sm sm:min-h-[380px]">
              <Image
                src={heroDeskImg}
                alt="Student organizing course notes and study schedule at a sunlit university desk"
                fill
                priority
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4 sm:p-6">
                <p className="text-sm font-semibold text-white">
                  Notes, AI Tutor, Quizzes &amp; Planner — synchronized by subject
                </p>
                <p className="mt-1 text-xs text-slate-200/90">
                  Upload PDFs, slides, or links once and turn them into active recall sessions in seconds.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
