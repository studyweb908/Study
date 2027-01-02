"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FolderKanban,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { ActivitySubNav } from "@/components/activity/activity-subnav";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { QuizRowSkeletonList, SkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { aiApi, progressApi, type ProgressPayload } from "@/lib/api";
import { buildWeakTopicTutorHref } from "@/lib/weak-topics";

type WeakTopicItem = ProgressPayload["weakTopicDetails"][number];

function topicBarColor(score: number) {
  if (score >= 70) return "bg-emerald-600/80 dark:bg-emerald-400/80";
  if (score >= 50) return "bg-amber-600/80 dark:bg-amber-400/80";
  return "bg-red-600/80 dark:bg-red-400/80";
}

export default function WeakTopicsPage() {
  const router = useRouter();
  const initialProgress = progressApi.peek();
  const [topics, setTopics] = useState<WeakTopicItem[]>(
    () => initialProgress?.weakTopicDetails ?? []
  );
  const [quizzesCompleted, setQuizzesCompleted] = useState(
    () => initialProgress?.stats?.quizzesCompleted ?? 0
  );
  const [loading, setLoading] = useState(() => !initialProgress);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const cached = progressApi.peek();
    if (cached) {
      setTopics(cached.weakTopicDetails || []);
      setQuizzesCompleted(cached.stats?.quizzesCompleted ?? 0);
      setLoading(false);
    }
    progressApi
      .get()
      .then((data) => {
        setTopics(data.weakTopicDetails || []);
        setQuizzesCompleted(data.stats?.quizzesCompleted ?? 0);
      })
      .catch((e) => {
        if (!cached) {
          setError(e instanceof Error ? e.message : "Failed to load weak topics");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function startPracticeDrill(item: WeakTopicItem) {
    if (launchingId) return;
    setLaunchingId(item.quizId);
    setError("");
    try {
      const { quiz } = await aiApi.practiceWeakTopic({
        quizId: item.quizId,
        topic: item.topic,
        workspaceId: item.workspaceId,
        score: item.score,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not generate a practice drill right now."
      );
    } finally {
      setLaunchingId(null);
    }
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Weak Topic Analysis"
          subtitle="Topics to prioritise based on your latest quiz scores"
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

        <GlassCard className="p-4 sm:p-5">
          <div className="mb-5 flex flex-col gap-3 border-b border-[var(--panel-divider)] pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">All weak topics</h2>
              <p className="mt-0.5 text-xs text-muted">
                Launch a focused 5-question drill, retake the quiz, or ask the AI Tutor
              </p>
            </div>
            <Button variant="secondary" size="sm" asChild className="h-10 w-full sm:h-8 sm:w-auto">
              <Link href="/quizzes" prefetch={false}>
                Practice quizzes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <SkeletonHandoff
            loading={loading}
            skeleton={<QuizRowSkeletonList count={3} />}
          >
            {topics.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm font-medium text-foreground">
                  {quizzesCompleted > 0
                    ? "All recent quiz topics are mastered (70%+)"
                    : "Complete quizzes to identify weak topics"}
                </p>
                <p className="max-w-md text-xs text-muted">
                  {quizzesCompleted > 0
                    ? "Any quiz where your latest score drops below 70% will automatically appear here with a one-click focus drill."
                    : "Take a quiz from any workspace and missed topics will show up here for targeted drills."}
                </p>
              </div>
            ) : (
              <ul className="space-y-4">
                {topics.map((t) => {
                  const isLaunching = launchingId === t.quizId;
                  return (
                    <li
                      key={t.quizId}
                      className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/quizzes/${t.quizId}`}
                            prefetch={false}
                            className="line-clamp-2 break-words font-semibold text-foreground underline-offset-4 hover:underline sm:truncate"
                          >
                            {t.topic}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-muted">
                            {t.workspaceName ? (
                              <span className="inline-flex items-center gap-1">
                                <FolderKanban className="h-3 w-3" />
                                {t.workspaceName}
                              </span>
                            ) : null}
                            {t.attemptCount ? (
                              <span className="font-mono tabular-nums">
                                {t.attemptCount} {t.attemptCount === 1 ? "attempt" : "attempts"}
                              </span>
                            ) : null}
                            {t.difficulty ? <span>{t.difficulty}</span> : null}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-foreground">
                          {t.score}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-solid)]/70">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${topicBarColor(t.score)}`}
                          style={{ width: `${Math.max(4, t.score)}%` }}
                        />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-11 gap-1.5 text-xs"
                          disabled={Boolean(launchingId)}
                          onClick={() => void startPracticeDrill(t)}
                        >
                          {isLaunching ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Building drill…
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5" />
                              Practice drill
                            </>
                          )}
                        </Button>
                        <Button asChild size="sm" variant="outline" className="min-h-11 gap-1.5 text-xs">
                          <Link href={`/quizzes/${t.quizId}`} prefetch={false}>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retake quiz
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost" className="min-h-11 gap-1.5 text-xs">
                          <Link href={buildWeakTopicTutorHref(t)} prefetch={false}>
                            <Bot className="h-3.5 w-3.5" />
                            Ask AI Tutor
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SkeletonHandoff>
        </GlassCard>
      </div>
    </PageShell>
  );
}
