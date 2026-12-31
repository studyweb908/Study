"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { SplitFlapCounter } from "@/components/ui/split-flap-counter";
import {
  FocusHourglassEmblem,
  LivingFlameEmblem,
} from "@/components/dashboard/living-flame-pulse";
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
  focusedMinutes?: number;
  goalMinutes?: number;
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
  focusedMinutes = 0,
  goalMinutes = 25,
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
      <GlassCard layer={3} className="relative overflow-hidden p-4 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full opacity-55 blur-3xl"
          style={{ background: "var(--orb-1)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/4 h-48 w-48 rounded-full opacity-35 blur-3xl"
          style={{ background: "var(--orb-2)" }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="min-w-0 max-w-2xl space-y-2 sm:space-y-4">
            <div className="type-caption flex flex-wrap items-center gap-x-2 gap-y-1 font-mono font-semibold uppercase tracking-[0.1em] text-muted sm:tracking-[0.12em]">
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

            <h2 className="type-display font-display break-words font-semibold text-foreground">
              Welcome back,{" "}
              <em className="italic text-[var(--primary)]">{firstName}</em>
            </h2>

            <p className="type-body max-w-xl break-words text-muted">
              {summaryLine}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Button
              asChild
              size="lg"
              className="w-full whitespace-nowrap sm:w-auto"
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
              className="w-full whitespace-nowrap border-[var(--panel-border)] text-foreground hover:border-[var(--section-border)] sm:w-auto"
            >
              <Link href="/assistant" prefetch={false}>
                <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                Ask Assistant
              </Link>
            </Button>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--panel-divider)] pt-6 sm:grid-cols-4 sm:gap-6">
          <div className="glass-layer-1 min-w-0 rounded-xl p-4">
            <dt className="type-caption truncate font-medium text-muted">Study Streak</dt>
            <dd className="type-title mt-2 flex items-center gap-2 font-mono font-bold tabular-nums text-foreground">
              <LivingFlameEmblem
                streakCount={currentStreak}
                active={activeToday}
                size="sm"
              />
              <span className="flex items-baseline gap-1">
                <SplitFlapCounter value={currentStreak} variant="inline" size="lg" />
                <span className="type-caption font-medium text-muted">
                  {currentStreak === 1 ? "day" : "days"}
                </span>
              </span>
            </dd>
          </div>
          <div className="glass-layer-1 min-w-0 rounded-xl p-4">
            <dt className="type-caption truncate font-medium text-muted">Focus Today</dt>
            <dd className="type-title mt-2 flex items-center gap-2 font-mono font-bold tabular-nums text-foreground">
              <FocusHourglassEmblem
                active={focusedMinutes > 0}
                completed={focusedMinutes >= goalMinutes}
                size="sm"
              />
              <span className="flex items-baseline gap-1">
                <SplitFlapCounter value={focusedMinutes} variant="inline" size="lg" />
                <span className="type-caption font-medium text-muted">
                  / {goalMinutes}m
                </span>
              </span>
            </dd>
          </div>
          <div className="glass-layer-1 min-w-0 rounded-xl p-4">
            <dt className="type-caption truncate font-medium text-muted">
              Done Today
            </dt>
            <dd className="type-title mt-2 flex items-baseline gap-1 font-mono font-bold tabular-nums text-foreground">
              <SplitFlapCounter value={doneCount} variant="inline" size="lg" />
              <span className="type-caption font-medium text-muted">
                / {totalTasksCount}
              </span>
            </dd>
          </div>
          <div className="glass-layer-1 min-w-0 rounded-xl p-4">
            <dt className="type-caption truncate font-medium text-muted">Remaining</dt>
            <dd className="type-title mt-2 flex items-baseline gap-1 font-mono font-bold tabular-nums text-foreground">
              <SplitFlapCounter value={pendingCount} variant="inline" size="lg" />
              <span className="type-caption font-medium text-muted">
                {pendingCount === 1 ? "block" : "blocks"}
              </span>
            </dd>
          </div>
        </dl>
      </GlassCard>
    </section>
  );
}
