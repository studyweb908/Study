"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Compass, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

export function HomeHero() {
  const { user, loading } = useAuth();

  return (
    <section className="relative px-4 pb-20 pt-14 sm:px-6 md:pb-24 md:pt-20 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-stretch gap-12 lg:grid-cols-12 lg:gap-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-center lg:col-span-6"
        >
          <p className="text-sm font-medium text-muted">
            StudyWeb &middot; AI-Powered Student Learning Ecosystem
          </p>

          <h1 className="mt-4 max-w-2xl text-balance text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem]">
            Your Entire Learning Journey, Powered by AI.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Study smarter with your personal AI tutor, intelligent workspaces,
            smart notes, quizzes, flashcards, and personalized learning tools —
            all in one place.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <LayoutDashboard className="h-4 w-4" />
                Open Your StudyWeb Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            <Link
              href="/features"
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <Compass className="h-4 w-4" />
              Explore Features
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--panel-divider)] pt-6 text-xs text-muted sm:text-sm">
            <span>AI Tutor</span>
            <span aria-hidden="true">&middot;</span>
            <span>Subject Workspaces</span>
            <span aria-hidden="true">&middot;</span>
            <span>Smart Notes</span>
            <span aria-hidden="true">&middot;</span>
            <span>Quizzes &amp; Flashcards</span>
            <span aria-hidden="true">&middot;</span>
            <span>Study Planner</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:col-span-6"
        >
          <div className="glass-panel flex h-full flex-col overflow-hidden rounded-2xl p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--panel-divider)] px-1 pb-2.5 text-xs text-muted">
              <span className="font-medium text-foreground">
                StudyWeb Student Dashboard
              </span>
              <span className="font-mono">/dashboard</span>
            </div>

            <div className="relative aspect-[16/10] w-full flex-1 overflow-hidden rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]">
              <Image
                src="/studymind-showcase.png"
                alt="Preview of the StudyWeb student application showing dashboard, notes, AI assistant, quizzes, and flashcards"
                fill
                priority
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-left-top"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
              <span>
                Connected directly to your existing StudyWeb workspace
              </span>
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="font-semibold text-foreground hover:underline"
                >
                  Continue session &rarr;
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="font-semibold text-foreground hover:underline"
                >
                  Sign in to workspace &rarr;
                </Link>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
