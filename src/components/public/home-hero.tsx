"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import heroDeskImg from "@/assets/images/studyweb_hero_desk_1797299542206.jpg";

export function HomeHero() {
  const { user, loading } = useAuth();

  return (
    <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              StudyWeb for Students
            </p>

            <h1 className="type-display font-display mt-4 max-w-xl font-semibold text-foreground">
              Study everything in one calm, intelligent workspace.
            </h1>

            <p className="type-body mt-4 max-w-lg text-muted sm:mt-6">
              Keep lecture slides, class notes, AI tutoring, practice quizzes,
              flashcards, mind maps, and your weekly exam plan together in one
              focused place.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="type-body inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 font-semibold text-[var(--primary-fg)] shadow-[0_6px_20px_-6px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.22)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/signup"
                  className="type-body inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 font-semibold text-[var(--primary-fg)] shadow-[0_6px_20px_-6px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.22)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  Start Learning Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <Link
                href="#live-preview"
                className="type-body glass-layer-2 inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 font-semibold text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
              >
                Try interactive preview
              </Link>
            </div>

            <div className="type-caption mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--panel-divider)] pt-6 text-muted">
              <span className="font-semibold text-foreground">Free to start</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">&middot;</span>
              <span>14 integrated study tools</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">&middot;</span>
              <span>Source-cited AI answers</span>
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-3xl opacity-50 blur-3xl"
              style={{ background: "radial-gradient(circle at 60% 40%, var(--orb-1), var(--orb-2), transparent 72%)" }}
            />
            <div className="glass-layer-3 relative h-full min-h-[280px] overflow-hidden rounded-3xl sm:min-h-[384px]">
              <Image
                src={heroDeskImg}
                alt="Student organizing course notes and study schedule at a sunlit university desk"
                fill
                priority
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/92 via-slate-950/60 to-transparent p-4 sm:p-6">
                <p className="type-body font-semibold text-white">
                  Notes, AI Tutor, Quizzes &amp; Planner — synchronized by subject
                </p>
                <p className="type-caption mt-2 text-slate-200/90">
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
