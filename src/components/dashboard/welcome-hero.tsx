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
      <GlassCard className="glass-stage relative overflow-hidden p-5 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-55 blur-3xl"
          style={{ background: "var(--orb-1)" }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="min-w-0 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              <span className="text-[var(--primary)]">{greeting}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{formattedDate}</span>
              <span aria-hidden="true">&middot;</span>
              <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                {currentStreak > 0
                  ? `${currentStreak}-day streak`
                  : activeToday
                    ? "Active today"
                    : "Ready to start"}
              </span>
            </div>

            <h2 className="font-display text-balance text-3xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-4xl">
              Welcome back,{" "}
              <em className="italic text-[var(--primary)]">{firstName}</em>
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
              {summaryLine}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:items-center">
            <Button
              asChild
              size="lg"
              className="min-h-11 w-full whitespace-nowrap px-6 sm:w-auto"
            >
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
              className="min-h-11 w-full whitespace-nowrap border-[var(--panel-border)] bg-[var(--background)] px-5 text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)] sm:w-auto"
            >
              <Link href="/assistant" prefetch={false}>
                <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                Ask Assistant
              </Link>
            </Button>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-[var(--panel-divider)] pt-5 sm:gap-6">
          <div>
            <dt className="text-[11px] font-medium text-muted">Study Streak</dt>
            <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-foreground sm:text-2xl">
              {currentStreak}
              <span className="ml-1 text-xs font-medium text-muted">
                {currentStreak === 1 ? "day" : "days"}
              </span>
            </dd>
          </div>
          <div className="border-l border-[var(--panel-divider)] pl-3 sm:pl-6">
            <dt className="text-[11px] font-medium text-muted">
              Completed Today
            </dt>
            <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-foreground sm:text-2xl">
              {doneCount}
              <span className="ml-1 text-xs font-medium text-muted">
                / {totalTasksCount}
              </span>
            </dd>
          </div>
          <div className="border-l border-[var(--panel-divider)] pl-3 sm:pl-6">
            <dt className="text-[11px] font-medium text-muted">Remaining</dt>
            <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-foreground sm:text-2xl">
              {pendingCount}
              <span className="ml-1 text-xs font-medium text-muted">
                {pendingCount === 1 ? "block" : "blocks"}
              </span>
            </dd>
          </div>
        </dl>
      </GlassCard>
    </section>
  );
}
