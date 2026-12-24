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

const difficultyDotClass: Record<Difficulty, string> = {
  Easy: "bg-emerald-500",
  Medium: "bg-amber-500",
  Hard: "bg-rose-500",
};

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
          subtitle="Configure tailored assessments from your study materials"
        />
      }
    >
      <div className="space-y-3.5 pb-3 sm:space-y-4 sm:pb-2">
        <GlassCard className="divide-y divide-[var(--panel-divider)] p-3.5 sm:p-5">
          {/* Studio Header + Sources */}
          <div className="space-y-3 pb-3 sm:pb-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Quiz Studio</h2>
                  <p className="text-[11px] text-muted">
                    Pick a source, set depth &amp; formats, and launch a targeted practice run.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Source Workspace
                </label>
                {workspaces.length > 0 ? (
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
                ) : !loading ? (
                  <div className="flex h-9 items-center gap-2 rounded-lg border border-[var(--panel-border)] px-3 text-xs text-muted">
                    <span>No active workspaces yet.</span>
                    <Link
                      href="/workspace"
                      prefetch={false}
                      className="font-medium text-[var(--primary)] hover:underline"
                    >
                      Create one
                    </Link>
                  </div>
                ) : (
                  <div className="h-9 rounded-lg border border-[var(--panel-border)] px-3 py-2 text-xs text-muted">
                    Loading workspaces…
                  </div>
                )}
              </div>

              <div data-testid="quiz-chat-context-panel">
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <MessageSquareText className="h-3 w-3 text-[var(--primary)]" />
                  AI Chat Context
                </label>
                {chatOptions.length > 0 ? (
                  <select
                    data-testid="quiz-chat-context-select"
                    aria-label="Previous AI chat thread context"
                    value={selectedChatId}
                    onChange={(e) => {
                      setSelectedChatId(e.target.value);
                      setError("");
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--panel-border)] bg-[var(--input-bg)] pl-2.5 pr-7 text-xs font-medium text-foreground outline-none transition focus-visible:border-[var(--foreground)]/35 sm:rounded-xl sm:px-3"
                  >
                    <option value="">None (workspace notes only)</option>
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
                    className="flex h-9 items-center justify-between rounded-lg border border-[var(--panel-border)] px-3 text-xs text-muted transition hover:border-foreground/25 hover:text-foreground sm:rounded-xl"
                  >
                    <span>Optional: start an AI Tutor chat</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--primary)]" />
                  </Link>
                )}
              </div>
            </div>

            {activeChatContext ? (
              <p className="truncate rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 px-2.5 py-1.5 text-[11px] text-muted">
                <span className="font-semibold text-foreground">Chat topic: </span>
                {activeChatContext.previewText}
              </p>
            ) : null}
          </div>

          {/* Studio Controls */}
          <div className="py-3 sm:py-3.5">
            <QuizOptionsControls
              difficulty={difficulty}
              onDifficultyChange={setDifficulty}
              questionCount={questionCount}
              onQuestionCountChange={setQuestionCount}
              selectedTypes={selectedTypes}
              onSelectedTypesChange={setSelectedTypes}
              testIdPrefix="quizzes-page-options"
            />
          </div>

          {/* Studio Summary Footer + Primary CTA */}
          <div className="flex flex-col gap-2.5 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-[11px] tabular-nums text-muted">
              <span className="font-semibold text-foreground">{difficulty}</span>
              {" · "}
              <span className="font-semibold text-foreground">{questionCount} Qs</span>
              {" · "}
              <span>
                {selectedTypes.length} question format{selectedTypes.length === 1 ? "" : "s"}
              </span>
            </p>
            <Button
              size="sm"
              className="h-9 w-full shrink-0 sm:w-auto sm:px-4"
              data-testid="quizzes-generate-button"
              onClick={() => void generateQuiz()}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate {questionCount}-Question Quiz
                </>
              )}
            </Button>
          </div>
        </GlassCard>

        {error ? (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 sm:text-sm dark:text-amber-300">
            {error}
          </div>
        ) : null}

        <div className="grid gap-3.5 lg:grid-cols-3 lg:items-start lg:gap-4">
          <div className="space-y-2.5 lg:col-span-2">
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
              <GlassCard className="p-6 text-center">
                <p className="text-xs text-muted sm:text-sm">Loading quizzes…</p>
              </GlassCard>
            ) : filteredQuizzes.length === 0 ? (
              <GlassCard className="p-7 text-center sm:p-9">
                <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                  <ClipboardList className="h-4 w-4" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {quizzes.length === 0
                    ? "No quizzes yet"
                    : "No quizzes match this filter"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {quizzes.length === 0
                    ? "Configure Quiz Studio above to generate your first practice assessment."
                    : "Switch tabs to view your other quizzes."}
                </p>
              </GlassCard>
            ) : (
              <div className="space-y-2">
                {filteredQuizzes.map((quiz) => {
                  const lastScore = getLastScore(quiz);
                  const hasScore = lastScore !== null;
                  const diff = (quiz.difficulty as Difficulty) || "Medium";
                  const dotColor = difficultyDotClass[diff] || "bg-muted";
                  return (
                    <GlassCard key={quiz._id} interactive className="p-3 sm:px-4 sm:py-3">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {quiz.title}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                              <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                              {diff}
                            </span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              {quiz.questions?.length || 0} Qs
                            </span>
                            {hasScore ? (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {lastScore}%
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="sm" className="h-8 px-3 text-xs" asChild>
                            <Link href={`/quizzes/${quiz._id}`} prefetch={false}>
                              {hasScore ? "Retake" : "Attempt"}
                              <ArrowRight className="h-3 w-3" />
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
                            className="h-8 w-8 p-0 text-muted hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>

          <GlassCard className="p-4">
            <h2 className="text-sm font-semibold text-foreground">Performance</h2>
            <p className="mt-0.5 text-[11px] text-muted">Rolling average across attempts</p>
            <div className="mt-4 flex justify-center">
              <ProgressRing value={avgScore} label="Average" />
            </div>
            <dl className="mt-4 space-y-2 border-t border-[var(--panel-divider)] pt-3 text-xs">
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
