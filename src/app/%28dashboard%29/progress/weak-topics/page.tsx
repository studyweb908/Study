"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { ActivitySubNav } from "@/components/activity/activity-subnav";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { progressApi } from "@/lib/api";

function topicBarColor(score: number) {
  if (score >= 70) return "bg-emerald-600/80 dark:bg-emerald-400/80";
  if (score >= 50) return "bg-amber-600/80 dark:bg-amber-400/80";
  return "bg-red-600/80 dark:bg-red-400/80";
}

export default function WeakTopicsPage() {
  const [topics, setTopics] = useState<
    { quizId: string; topic: string; score: number }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    progressApi
      .get()
      .then((data) => setTopics(data.weakTopicDetails || []))
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load weak topics")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Weak Topic Analysis"
          subtitle="Topics to prioritise based on recent quiz scores"
        />
      }
    >
      <div className="space-y-4 pb-3 sm:pb-2">
        <ActivitySubNav />

        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <GlassCard className="p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">All weak topics</h2>
              <p className="mt-0.5 text-xs text-muted">
                Retake a quiz directly to raise mastery on any topic below
              </p>
            </div>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/quizzes">
                Practice quizzes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {loading ? (
            <p className="py-4 text-sm text-muted">Loading weak topics…</p>
          ) : topics.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Complete quizzes to identify weak topics.
            </p>
          ) : (
            <ul className="space-y-4">
              {topics.map((t) => (
                <li key={t.quizId}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <Link
                      href={`/quizzes/${t.quizId}`}
                      className="min-w-0 truncate font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      {t.topic}
                    </Link>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
                      {t.score}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${topicBarColor(t.score)}`}
                      style={{ width: `${t.score}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </PageShell>
  );
}
