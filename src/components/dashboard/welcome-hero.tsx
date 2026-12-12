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
    ? today.toLocaleDateString(undefined, {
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
      <GlassCard className="relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-55 blur-3xl dark:opacity-25"
          style={{
            background:
              "radial-gradient(circle, var(--pastel-peach) 0%, var(--pastel-lavender) 52%, transparent 75%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full opacity-40 blur-3xl dark:opacity-20"
          style={{
            background:
              "radial-gradient(circle, var(--pastel-mint) 0%, transparent 72%)",
          }}
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <div className="min-w-0 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted">
              <span>{greeting}</span>
              <span aria-hidden="true">·</span>
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-foreground/80">
                {currentStreak > 0
                  ? `${currentStreak}-day streak`
                  : activeToday
                    ? "Active today"
                    : "Ready to start"}
              </span>
            </div>

            <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Welcome back, {firstName}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
              {summaryLine}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="whitespace-nowrap px-6">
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
              className="whitespace-nowrap px-5"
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
