"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Loader2, MessageSquareText, Sparkles, Trash2 } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { ProgressRing } from "@/components/charts/lazy-charts";
import { useAuth } from "@/components/providers/auth-provider";
import {
  aiApi,
  progressApi,
  quizzesApi,
  workspacesApi,
  type QuizRecord,
} from "@/lib/api";
import type { QuizQuestionType, WorkspaceCardSummary } from "@/lib/workspace-types";
import { loadChatThreads } from "@/lib/chat-history";
import { listQuizChatContextOptions, type QuizChatContextSummary } from "@/lib/quiz-chat-context";
import { QuizOptionsControls } from "@/components/quizzes/quiz-options-controls";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";

type Difficulty = "Easy" | "Medium" | "Hard";
type QuizFilter = "all" | "completed" | "pending";

const difficultyVariant = {
  Easy: "success",
  Medium: "warning",
  Hard: "default",
} as const;

export default function QuizzesPage() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [chatOptions, setChatOptions] = useState<QuizChatContextSummary[]>([]);
  const [selectedChatId, setSelectedChatId] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [questionCount, setQuestionCount] = useState<number>(8);
  const [selectedTypes, setSelectedTypes] = useState<QuizQuestionType[]>([
    "mcq",
    "true_false",
    "fill_blank",
    "match",
  ]);
  const [filter, setFilter] = useState<QuizFilter>("all");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<QuizRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [avgScore, setAvgScore] = useState(0);

  const load = useCallback(async () => {
    try {
      const [quizRes, wsRes, progressRes] = await Promise.all([
        quizzesApi.list(),
        workspacesApi.list({ archived: "active" }),
        progressApi.get(),
      ]);
      setQuizzes(quizRes.quizzes);
      setWorkspaces(wsRes.workspaces);
      setAvgScore(progressRes.stats.averageScore);
      if (wsRes.workspaces.length > 0) {
        const preferred =
          wsRes.workspaces.find(
            (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
          ) ?? wsRes.workspaces[0];
        setWorkspaceId((prev) =>
          prev && wsRes.workspaces.some((w) => w.id === prev) ? prev : preferred.id
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load quizzes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!user?.id) {
      setChatOptions([]);
      setSelectedChatId("");
      return;
    }
    const threads = loadChatThreads(user.id);
    const options = listQuizChatContextOptions(threads);
    setChatOptions(options);
    if (options.length > 0 && !selectedChatId) {
      setSelectedChatId(options[0].threadId);
    }
  }, [user?.id, selectedChatId]);

  const activeChatContext = useMemo(
    () => chatOptions.find((c) => c.threadId === selectedChatId) || null,
    [chatOptions, selectedChatId]
  );

  async function generateQuiz() {
    if (!workspaceId && !activeChatContext) {
      setError("Select a workspace or a previous AI Tutor chat thread first to generate a quiz.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      await aiApi.generateQuiz({
        workspaceId: workspaceId || undefined,
        difficulty,
        questionCount,
        questionTypes: selectedTypes,
        chatContext: activeChatContext?.contextText,
        chatThreadTitle: activeChatContext?.threadTitle,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Quiz generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function confirmDeleteQuiz() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await quizzesApi.delete(deleteTarget._id);
      setQuizzes((prev) => prev.filter((q) => q._id !== deleteTarget._id));
      setDeleteTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete quiz");
    } finally {
      setDeleting(false);
    }
  }

  function getLastScore(quiz: QuizRecord): number | null {
    const list = quiz.attempts;
    if (!list || list.length === 0) return null;
    const last = list[list.length - 1];
    return typeof last?.score === "number" ? last.score : null;
  }

  const completedCount = useMemo(
    () => quizzes.filter((q) => getLastScore(q) !== null).length,
    [quizzes]
  );

  const filteredQuizzes = useMemo(() => {
    if (filter === "completed") return quizzes.filter((q) => getLastScore(q) !== null);
    if (filter === "pending") return quizzes.filter((q) => getLastScore(q) === null);
    return quizzes;
  }, [quizzes, filter]);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Quizzes"
          subtitle="Practice assessments generated directly from your workspaces"
        />
      }
    >
      <div className="space-y-4 pb-3 sm:pb-2">
        <GlassCard className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
              {workspaces.length > 0 ? (
                <div className="w-full sm:max-w-sm sm:flex-1">
                  <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    Source workspace
                  </label>
                  <WorkspaceSelect
                    workspaces={workspaces}
                    value={workspaceId}
                    onChange={(next) => {
                      setWorkspaceId(next);
                      setError("");
                    }}
                    placeholder="Choose a workspace"
                    testId="quiz-workspace-select"
                  />
                </div>
              ) : !loading ? (
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span>No active workspaces yet.</span>
                  <Link
                    href="/workspace"
                    prefetch={false}
                    className="font-medium text-[var(--primary)] hover:underline"
                  >
                    Create a workspace
                  </Link>
                </div>
              ) : null}
            </div>

            <Button
              className="w-full shrink-0 sm:w-auto"
              data-testid="quizzes-generate-button"
              onClick={() => void generateQuiz()}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate {questionCount}-Question Quiz
                </>
              )}
            </Button>
          </div>

          <QuizOptionsControls
            difficulty={difficulty}
            onDifficultyChange={setDifficulty}
            questionCount={questionCount}
            onQuestionCountChange={setQuestionCount}
            selectedTypes={selectedTypes}
            onSelectedTypesChange={setSelectedTypes}
            testIdPrefix="quizzes-page-options"
          />

          <div
            data-testid="quiz-chat-context-panel"
            className="mt-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3.5"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)]">
                  <MessageSquareText className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Previous AI Chat Context
                  </p>
                  <p className="text-[11px] text-muted">
                    Pull concepts from your recent AI Tutor discussions directly into this quiz.
                  </p>
                </div>
              </div>

              {chatOptions.length > 0 ? (
                <select
                  data-testid="quiz-chat-context-select"
                  aria-label="Previous AI chat thread context"
                  value={selectedChatId}
                  onChange={(e) => {
                    setSelectedChatId(e.target.value);
                    setError("");
                  }}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] pl-3 pr-8 text-base font-medium text-foreground sm:h-9 sm:w-72 sm:text-xs"
                >
                  <option value="">Do not attach chat context</option>
                  {chatOptions.map((item) => (
                    <option key={item.threadId} value={item.threadId}>
                      {item.threadTitle} ({item.messageCount} msgs)
                    </option>
                  ))}
                </select>
              ) : (
                <Link
                  href="/assistant"
                  prefetch={false}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                >
                  Start an AI Tutor chat
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>

            {activeChatContext ? (
              <p className="mt-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2 text-xs leading-relaxed text-muted">
                <span className="font-semibold text-foreground">Included context: </span>
                {activeChatContext.previewText}
              </p>
            ) : null}
          </div>
        </GlassCard>

        {error ? (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SlidingTabs<QuizFilter>
                layoutId="quiz-filter-pill"
                value={filter}
                onChange={setFilter}
                size="sm"
                ariaLabel="Filter quizzes"
                items={[
                  { value: "all", label: "All", count: quizzes.length },
                  { value: "pending", label: "Unattempted", count: quizzes.length - completedCount },
                  { value: "completed", label: "Completed", count: completedCount },
                ]}
              />
            </div>

            {loading ? (
              <GlassCard className="p-8 text-center">
                <p className="text-sm text-muted">Loading quizzes…</p>
              </GlassCard>
            ) : filteredQuizzes.length === 0 ? (
              <GlassCard className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {quizzes.length === 0
                    ? "No quizzes yet"
                    : "No quizzes match this filter"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {quizzes.length === 0
                    ? "Select one of your workspaces above to build your first practice quiz."
                    : "Switch tabs to view your other quizzes."}
                </p>
              </GlassCard>
            ) : (
              <div className="space-y-2.5">
                {filteredQuizzes.map((quiz) => {
                  const lastScore = getLastScore(quiz);
                  const hasScore = lastScore !== null;
                  return (
                    <GlassCard key={quiz._id} interactive className="p-4 sm:px-5 sm:py-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                            {quiz.title}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                            <span className="font-mono tabular-nums">
                              {quiz.questions?.length || 0} questions
                            </span>
                            {hasScore ? (
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Last score {lastScore}%
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-2.5">
                          <Badge
                            variant={
                              difficultyVariant[
                                quiz.difficulty as keyof typeof difficultyVariant
                              ] || "muted"
                            }
                          >
                            {quiz.difficulty}
                          </Badge>
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <Button size="sm" className="h-10 px-4 sm:h-8 sm:px-3" asChild>
                              <Link href={`/quizzes/${quiz._id}`} prefetch={false}>
                                {hasScore ? "Retake" : "Attempt"}
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              data-testid="delete-quiz-button"
                              aria-label={`Delete ${quiz.title}`}
                              title="Delete quiz"
                              onClick={() => setDeleteTarget(quiz)}
                              className="h-10 w-10 p-0 text-muted hover:bg-red-500/10 hover:text-red-600 sm:h-8 sm:w-8 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>

          <GlassCard className="p-5">
            <h2 className="text-sm font-semibold text-foreground">Performance</h2>
            <p className="mt-0.5 text-xs text-muted">Rolling quiz average across attempts</p>
            <div className="mt-5 flex justify-center">
              <ProgressRing value={avgScore} label="Average" />
            </div>
            <dl className="mt-6 space-y-2.5 border-t border-[var(--panel-divider)] pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">Total quizzes</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground">
                  {quizzes.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">Completed</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground">
                  {completedCount}
                </dd>
              </div>
            </dl>
          </GlassCard>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete quiz?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" and all of its recorded attempts? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete quiz"
        destructive
        confirming={deleting}
        onConfirm={() => void confirmDeleteQuiz()}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
