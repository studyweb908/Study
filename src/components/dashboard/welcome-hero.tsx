"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { getTimeGreeting } from "@/lib/dashboard-calendar";

type WelcomeHeroProps = {
  firstName: string;
  today: Date | null;
  currentStreak: number;
  activeToday: boolean;
  pendingCount: number;
  doneCount: number;
  totalTasksCount: number;
  nextTaskTitle?: string;
};

export function WelcomeHero({
  firstName,
  today,
  currentStreak,
  activeToday,
  pendingCount,
  doneCount,
  totalTasksCount,
  nextTaskTitle,
}: WelcomeHeroProps) {
  const greeting = today ? getTimeGreeting(today) : "Welcome";
  const formattedDate = today
    ? today.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "Daily overview";

  const summaryLine =
    totalTasksCount === 0
      ? "Your study space is clear and ready. Schedule a session below or open a workspace to begin."
      : pendingCount === 0
        ? `All ${doneCount} planned study ${doneCount === 1 ? "session" : "sessions"} for today are complete. Great consistency.`
        : `${pendingCount} study ${pendingCount === 1 ? "session" : "sessions"} left today${
            nextTaskTitle ? ` — up next: ${nextTaskTitle}` : "."
          }`;

  return (
    <section aria-label="Welcome back" data-testid="welcome-hero">
      <GlassCard className="relative overflow-hidden border-[var(--section-border)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full opacity-55 blur-3xl dark:opacity-30"
          style={{
            background:
              "radial-gradient(circle, rgba(99, 102, 241, 0.36) 0%, rgba(14, 165, 233, 0.24) 50%, transparent 74%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full opacity-45 blur-3xl dark:opacity-25"
          style={{
            background:
              "radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, rgba(139, 92, 246, 0.18) 55%, transparent 74%)",
          }}
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <div className="min-w-0 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted">
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                {greeting}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>{formattedDate}</span>
              <span aria-hidden="true">&middot;</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                {currentStreak > 0
                  ? `${currentStreak}-day streak`
                  : activeToday
                    ? "Active today"
                    : "Ready to start"}
              </span>
            </div>

            <h1 className="text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Welcome back,{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 bg-clip-text text-transparent dark:from-indigo-300 dark:via-violet-300 dark:to-sky-300">
                {firstName}
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
              {summaryLine}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="whitespace-nowrap px-6 shadow-md">
              <Link href="/workspace" prefetch={false}>
                <BookOpen className="h-4 w-4" />
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="whitespace-nowrap border-violet-500/35 bg-violet-500/10 px-5 text-violet-700 hover:bg-violet-500/18 dark:border-violet-400/35 dark:bg-violet-400/12 dark:text-violet-200 dark:hover:bg-violet-400/20"
            >
              <Link href="/assistant" prefetch={false}>
                <Sparkles className="h-4 w-4" />
                Ask Assistant
              </Link>
            </Button>
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
