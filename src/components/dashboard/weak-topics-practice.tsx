"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Columns2,
  FolderKanban,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { aiApi, type ProgressPayload } from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { buildWeakTopicTutorHref } from "@/lib/weak-topics";
import { cn } from "@/lib/utils";

type WeakTopicDetail = ProgressPayload["weakTopicDetails"][number];

function scoreTone(score: number) {
  if (score >= 70) {
    return {
      badge: "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      bar: "bg-emerald-600/80 dark:bg-emerald-400/80",
    };
  }
  if (score >= 50) {
    return {
      badge: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300",
      bar: "bg-amber-600/80 dark:bg-amber-400/80",
    };
  }
  return {
    badge: "border-red-500/30 bg-red-500/12 text-red-700 dark:text-red-300",
    bar: "bg-red-600/80 dark:bg-red-400/80",
  };
}

export function WeakTopicsPractice({
  weakTopics,
  preferredWorkspace,
  quizzesCompleted = 0,
  dueFlashcardCount = 0,
}: {
  weakTopics: WeakTopicDetail[];
  preferredWorkspace?: WorkspaceCardSummary | null;
  quizzesCompleted?: number;
  dueFlashcardCount?: number;
}) {
  const router = useRouter();
  const [launchingQuizId, setLaunchingQuizId] = useState<string | null>(null);
  const [launchingQuickQuiz, setLaunchingQuickQuiz] = useState(false);
  const [error, setError] = useState("");

  const topWeak = weakTopics.slice(0, 3);
  const preferredMaterialCount = preferredWorkspace
    ? (preferredWorkspace.counts?.notes ?? 0) + (preferredWorkspace.counts?.materials ?? 0)
    : 0;

  async function handlePracticeDrill(item: WeakTopicDetail) {
    if (launchingQuizId || launchingQuickQuiz) return;
    setLaunchingQuizId(item.quizId);
    setError("");
    try {
      const { quiz } = await aiApi.practiceWeakTopic({
        quizId: item.quizId,
        topic: item.topic,
        workspaceId: item.workspaceId,
        score: item.score,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create a focused practice drill right now."
      );
    } finally {
      setLaunchingQuizId(null);
    }
  }

  async function handleQuickWorkspaceQuiz() {
    if (!preferredWorkspace || launchingQuickQuiz || launchingQuizId) return;
    setLaunchingQuickQuiz(true);
    setError("");
    try {
      const { quiz } = await aiApi.generateQuiz({
        workspaceId: preferredWorkspace.id,
        difficulty: "Medium",
        questionCount: 5,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate a quick quiz for this workspace."
      );
    } finally {
      setLaunchingQuickQuiz(false);
    }
  }

  return (
    <GlassCard className="p-4 sm:p-6" data-testid="dashboard-weak-topics-practice">
      <div className="mb-4 flex flex-col gap-3 border-b border-[var(--panel-divider)] pb-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
            <Target className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              One-Click Practice
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {topWeak.length > 0
                ? "Targeted 5-question drills calibrated from your latest quiz scores"
                : quizzesCompleted > 0
                  ? "All recent quiz topics are above 70% — keep your momentum with a quick check"
                  : "Launch an instant practice quiz from your workspace materials to benchmark mastery"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(topWeak[0]?.workspaceId || preferredWorkspace?.id) ? (
            <Link
              href={`/workspace/${topWeak[0]?.workspaceId || preferredWorkspace?.id}?tab=study-desk`}
              prefetch={false}
              data-testid="dashboard-study-desk-pill"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-0"
            >
              <Columns2 className="h-3.5 w-3.5 text-[var(--primary)]" />
              Study Desk
            </Link>
          ) : null}
          <Link
            href="/flashcards?mode=due"
            prefetch={false}
            data-testid="dashboard-due-flashcards-link"
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0",
              dueFlashcardCount > 0
                ? "border-[var(--primary)]/35 bg-[var(--accent-soft)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-fg)]"
                : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            {dueFlashcardCount > 0
              ? `${dueFlashcardCount} due ${dueFlashcardCount === 1 ? "card" : "cards"}`
              : "Flashcards"}
          </Link>
          <Link
            href="/progress/weak-topics"
            prefetch={false}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-0"
          >
            Weak topics
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300"
        >
          {error}
        </div>
      ) : null}

      {topWeak.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-3">
          {topWeak.map((item) => {
            const tone = scoreTone(item.score);
            const isLoading = launchingQuizId === item.quizId;
            return (
              <div
                key={item.quizId}
                className="flex flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/quizzes/${item.quizId}`}
                      prefetch={false}
                      className="line-clamp-2 text-sm font-semibold leading-snug text-foreground underline-offset-4 hover:underline"
                    >
                      {item.topic}
                    </Link>
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        tone.badge
                      )}
                    >
                      {item.score}%
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    {item.workspaceName ? (
                      <span className="inline-flex items-center gap-1 truncate">
                        <FolderKanban className="h-3 w-3 shrink-0" />
                        <span className="truncate">{item.workspaceName}</span>
                      </span>
                    ) : null}
                    {item.attemptCount ? (
                      <span className="font-mono tabular-nums">
                        {item.attemptCount} {item.attemptCount === 1 ? "attempt" : "attempts"}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-solid)]/70">
                    <div
                      className={cn("h-full rounded-full transition-all duration-300", tone.bar)}
                      style={{ width: `${Math.max(6, item.score)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    className="h-10 flex-1 gap-1.5 px-3 text-xs sm:h-8"
                    disabled={Boolean(launchingQuizId) || launchingQuickQuiz}
                    onClick={() => void handlePracticeDrill(item)}
                    data-testid={`practice-drill-${item.quizId}`}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Building…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Practice drill
                      </>
                    )}
                  </Button>
                  <Button asChild type="button" size="sm" variant="outline" className="h-10 w-10 px-0 text-xs sm:h-8 sm:w-auto sm:px-2.5">
                    <Link href={`/quizzes/${item.quizId}`} prefetch={false} title="Retake original quiz">
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="sr-only sm:not-sr-only">Retake</span>
                    </Link>
                  </Button>
                  <Button asChild type="button" size="sm" variant="ghost" className="h-10 w-10 px-0 text-xs sm:h-8 sm:w-auto sm:px-2.5">
                    <Link
                      href={buildWeakTopicTutorHref(item)}
                      prefetch={false}
                      title="Review this topic with AI Tutor"
                      aria-label={`Ask AI Tutor about ${item.topic}`}
                    >
                      <Bot className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {quizzesCompleted > 0
                  ? "No weak topics right now"
                  : preferredWorkspace && preferredMaterialCount > 0
                    ? `Ready to practice "${preferredWorkspace.name}"`
                    : "Start your first adaptive study check"}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {preferredWorkspace && preferredMaterialCount > 0
                  ? `${preferredMaterialCount} ${preferredMaterialCount === 1 ? "material" : "materials"} ready in ${preferredWorkspace.name} for a 5-question quick quiz.`
                  : "Upload notes or PDFs to a workspace, then generate quizzes and flashcards in one click."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
            {preferredWorkspace && preferredMaterialCount > 0 ? (
              <Button
                type="button"
                size="sm"
                className="h-10 w-full gap-1.5 sm:h-8 sm:w-auto"
                disabled={launchingQuickQuiz}
                onClick={() => void handleQuickWorkspaceQuiz()}
                data-testid="dashboard-quick-quiz-button"
              >
                {launchingQuickQuiz ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Quick quiz
                  </>
                )}
              </Button>
            ) : (
              <Button asChild size="sm" className="h-10 w-full gap-1.5 sm:h-8 sm:w-auto">
                <Link href="/workspace" prefetch={false}>
                  <FolderKanban className="h-3.5 w-3.5" />
                  Open workspaces
                </Link>
              </Button>
            )}
            <Button asChild size="sm" variant="outline" className="h-10 w-full gap-1.5 sm:h-8 sm:w-auto">
              <Link href="/flashcards?mode=due" prefetch={false}>
                <Layers className="h-3.5 w-3.5" />
                {dueFlashcardCount > 0
                  ? `Review ${dueFlashcardCount} due`
                  : "Flashcards"}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
