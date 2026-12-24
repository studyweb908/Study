"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { ActivitySubNav } from "@/components/activity/activity-subnav";
import { GlassCard } from "@/components/ui/glass-card";
import {
  ProgressRing,
  WeeklyActivityChart,
  WeeklyStudyBar,
} from "@/components/charts/lazy-charts";
import { progressApi } from "@/lib/api";

function topicBarColor(score: number) {
  if (score >= 70) return "bg-emerald-600/80 dark:bg-emerald-400/80";
  if (score >= 50) return "bg-amber-600/80 dark:bg-amber-400/80";
  return "bg-red-600/80 dark:bg-red-400/80";
}

export default function ProgressPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof progressApi.get>> | null>(null);

  useEffect(() => {
    progressApi.get().then(setData).catch(() => {});
  }, []);

  const s = data?.stats;
  const weakTopics = data?.weakTopicDetails ?? [];
  const weakPreview = weakTopics.slice(0, 5);

  const metrics = [
    { label: "Overall progress", ringLabel: "Overall", value: s?.overallProgress || 0 },
    { label: "Quiz mastery", ringLabel: "Average", value: s?.averageScore || 0 },
    {
      label: "Flashcard retention",
      ringLabel: "Cards",
      value: Math.min(100, (s?.flashcardsStudied || 0) * 2),
    },
    {
      label: "Library coverage",
      ringLabel: "Notes",
      value: Math.min(100, (s?.notesCount || 0) * 15),
    },
  ];

  return (
    <PageShell
      header={<TopBar title="Progress" subtitle="Analytics, trends, and mastery insights" />}
      inset
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-4 pb-3 sm:pb-2">
        <ActivitySubNav />

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((item) => (
            <GlassCard key={item.label} className="h-full p-4 sm:p-5">
              <div className="flex flex-col items-center">
                <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  {item.label}
                </p>
                <ProgressRing value={item.value} label={item.ringLabel} />
              </div>
            </GlassCard>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <GlassCard className="min-w-0 h-full p-4 sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-foreground">Activity trend</h2>
              <p className="mt-0.5 text-xs text-muted">Daily study events across the last week</p>
            </div>
            <WeeklyActivityChart data={data?.trends.activity} />
          </GlassCard>
          <GlassCard className="min-w-0 h-full p-4 sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-foreground">Study time</h2>
              <p className="mt-0.5 text-xs text-muted">Focused minutes logged per day</p>
            </div>
            <WeeklyStudyBar data={data?.trends.studyTime} />
          </GlassCard>
        </div>

        <GlassCard className="h-full p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Weak topic analysis</h2>
              <p className="mt-0.5 text-xs text-muted">
                Lowest-scoring quiz topics prioritised for review
              </p>
            </div>
            <Link
              href="/progress/weak-topics"
              prefetch={false}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
              aria-label="View all weak topics"
              title="View all weak topics"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <ul className="space-y-3.5">
            {weakPreview.length === 0 ? (
              <li className="py-4 text-sm text-muted">
                Complete quizzes to surface topics that need extra practice.
              </li>
            ) : (
              weakPreview.map((t) => (
                <li key={t.quizId}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <Link
                      href={`/quizzes/${t.quizId}`}
                      prefetch={false}
                      className="min-w-0 flex-1 truncate font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      {t.topic}
                    </Link>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <Link
                        href="/progress/weak-topics"
                        prefetch={false}
                        className="inline-flex min-h-9 items-center px-1 text-xs font-medium text-[var(--primary)] hover:underline sm:min-h-0 sm:px-0"
                      >
                        Practice
                      </Link>
                      <span className="font-mono text-xs tabular-nums text-muted">
                        {t.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${topicBarColor(t.score)}`}
                      style={{ width: `${t.score}%` }}
                    />
                  </div>
                </li>
              ))
            )}
          </ul>
        </GlassCard>
      </div>
    </PageShell>
  );
}
