"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FolderKanban,
  History,
  Loader2,
  MessageSquareText,
  Share2,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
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
import type {
  QuizQuestionType,
  WorkspaceCardSummary,
} from "@/lib/workspace-types";
import { loadChatThreads } from "@/lib/chat-history";
import {
  listQuizChatContextOptions,
  type QuizChatContextSummary,
} from "@/lib/quiz-chat-context";
import { QuizOptionsControls } from "@/components/quizzes/quiz-options-controls";
import { QuizShareModal } from "@/components/quizzes/quiz-share-modal";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import { summarizeQuizAttempts } from "@/lib/quiz-performance";
import { cn } from "@/lib/utils";

type Difficulty = "Easy" | "Medium" | "Hard";
type QuizFilter = "all" | "completed" | "pending";

function formatShortDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatAttemptDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function QuizzesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [chatOptions, setChatOptions] = useState<QuizChatContextSummary[]>([]);
  const [selectedChatId, setSelectedChatId] = useState("");
  const [chatModalOpen, setChatModalOpen] = useState(false);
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
  const [shareTarget, setShareTarget] = useState<QuizRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [avgScore, setAvgScore] = useState(0);

  const load = useCallback(async () => {
    const cachedQuizzes = quizzesApi.peekList();
    const cachedWs = workspacesApi.peekList({ archived: "active" });
    if (cachedQuizzes) {
      setQuizzes(cachedQuizzes.quizzes);
      setLoading(false);
    }
    if (cachedWs) {
      setWorkspaces(cachedWs.workspaces);
    }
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
    setSelectedChatId((prev) => {
      if (prev && options.some((o) => o.threadId === prev)) return prev;
      return options[0]?.threadId || "";
    });
  }, [user?.id]);

  useEffect(() => {
    if (!chatModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setChatModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chatModalOpen]);

  const activeChatContext = useMemo(
    () => chatOptions.find((c) => c.threadId === selectedChatId) || null,
    [chatOptions, selectedChatId]
  );

  async function generateQuiz() {
    if (!workspaceId && !activeChatContext) {
      setError(
        "Select a workspace or a previous AI Tutor chat thread first to generate a quiz."
      );
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const { quiz } = await aiApi.generateQuiz({
        workspaceId: workspaceId || undefined,
        difficulty,
        questionCount,
        questionTypes: selectedTypes,
        chatContext: activeChatContext?.contextText,
        chatThreadTitle: activeChatContext?.threadTitle,
      });
      if (quiz?._id) {
        router.push(`/quizzes/${quiz._id}`);
        return;
      }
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

  const completedCount = useMemo(
    () =>
      quizzes.filter(
        (q) => summarizeQuizAttempts(q.attempts).lastScore !== null
      ).length,
    [quizzes]
  );

  const filteredQuizzes = useMemo(() => {
    if (filter === "completed") {
      return quizzes.filter(
        (q) => summarizeQuizAttempts(q.attempts).lastScore !== null
      );
    }
    if (filter === "pending") {
      return quizzes.filter(
        (q) => summarizeQuizAttempts(q.attempts).lastScore === null
      );
    }
    return quizzes;
  }, [quizzes, filter]);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Quizzes"
          subtitle="Build one-at-a-time practice sessions from your notes or AI chats"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-4 pb-20 md:pb-6">
        {error ? (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 sm:text-sm dark:text-amber-300">
            {error}
          </div>
        ) : null}

        {/* Quiz Studio Header Stats */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-2">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total quizzes
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {quizzes.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {quizzes.length === 1 ? "quiz" : "quizzes"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-600">
                <ClipboardList className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {completedCount} completed · {quizzes.length - completedCount} ready
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Average score
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {avgScore}%
                  </span>
                  <span className="text-sm font-medium text-muted">across attempts</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {completedCount > 0 ? "Strong mastery trajectory" : "Take your first quiz to set a baseline"}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Questions per quiz
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {questionCount}
                  </span>
                  <span className="text-sm font-medium text-muted">per session</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <Bot className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {difficulty} difficulty · {selectedTypes.length} format{selectedTypes.length === 1 ? "" : "s"}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Study sources
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {workspaces.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {workspaces.length === 1 ? "workspace" : "workspaces"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-500/25 bg-purple-500/12 text-purple-600">
                <FolderKanban className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {workspaces.length === 0
                ? "Create a workspace to generate from your notes"
                : "Generate quizzes from uploaded materials"}
            </p>
          </GlassCard>
        </div>

        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          {/* Primary Focus: Quiz Studio */}
          <GlassCard className="divide-y divide-[var(--panel-divider)] p-4 sm:p-6 lg:col-span-7 h-full">
            <div className="space-y-4 pb-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                    New Practice Quiz
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Pick your material, choose how you want to practice, and start right away.
                  </p>
                </div>
              </div>

              {/* Step 1: Source Material + Inspectable AI Chat */}
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex min-h-8 items-center">
                    <label className="block text-xs font-semibold text-foreground">
                      Subject workspace
                    </label>
                  </div>
                  {workspaces.length > 0 ? (
                    <WorkspaceSelect
                      workspaces={workspaces}
                      value={workspaceId}
                      onChange={(next) => {
                        setWorkspaceId(next);
                        setError("");
                      }}
                      placeholder="Choose a workspace"
                      triggerClassName="h-11 sm:h-10"
                      testId="quiz-workspace-select"
                    />
                  ) : !loading ? (
                    <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--panel-border)] px-3 text-xs text-muted sm:h-10">
                      <span>No active workspaces yet.</span>
                      <Link
                        href="/workspace"
                        prefetch={false}
                        className="font-semibold text-[var(--primary)] hover:underline"
                      >
                        Create one
                      </Link>
                    </div>
                  ) : (
                    <div className="flex h-11 items-center rounded-xl border border-[var(--panel-border)] px-3 text-xs text-muted sm:h-10">
                      Loading workspaces…
                    </div>
                  )}
                </div>

                <div data-testid="quiz-chat-context-panel">
                  <div className="mb-1.5 flex min-h-8 items-center justify-between gap-2">
                    <label
                      htmlFor="quiz-chat-context-select"
                      className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 text-[var(--primary)]" />
                      AI Tutor chat (optional)
                    </label>
                    {activeChatContext ? (
                      <button
                        type="button"
                        data-testid="quiz-check-chat-button"
                        onClick={() => setChatModalOpen(true)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--accent-soft)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Check chat
                      </button>
                    ) : null}
                  </div>

                  {chatOptions.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <select
                        id="quiz-chat-context-select"
                        data-testid="quiz-chat-context-select"
                        aria-label="Previous AI chat thread context"
                        value={selectedChatId}
                        onChange={(e) => {
                          setSelectedChatId(e.target.value);
                          setError("");
                        }}
                        className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-xs font-medium text-foreground outline-none transition focus-visible:border-[var(--foreground)]/35 sm:h-10 sm:text-sm"
                      >
                        <option value="">None (workspace notes only)</option>
                        {chatOptions.map((item) => (
                          <option key={item.threadId} value={item.threadId}>
                            {item.threadTitle} ({item.messageCount} msgs)
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <Link
                      href="/assistant"
                      prefetch={false}
                      className="flex h-11 items-center justify-between rounded-xl border border-[var(--panel-border)] px-3 text-xs text-muted transition hover:border-foreground/25 hover:text-foreground sm:h-10"
                    >
                      <span>Start an AI Tutor chat to quiz from it</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--primary)]" />
                    </Link>
                  )}
                </div>
              </div>

              {activeChatContext ? (
                <button
                  type="button"
                  onClick={() => setChatModalOpen(true)}
                  data-testid="quiz-chat-preview-card"
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 px-3.5 py-2.5 text-left transition hover:border-[var(--primary)]/45 hover:bg-[var(--panel-hover)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                      <span className="font-semibold text-foreground">
                        {activeChatContext.threadTitle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {activeChatContext.messageCount} messages
                      </span>
                      {activeChatContext.updatedAt ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDate(activeChatContext.updatedAt)}</span>
                        </>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {activeChatContext.previewText}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary)]">
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </span>
                </button>
              ) : null}
            </div>

            {/* Step 2: Style, Difficulty & Question Count */}
            <div className="py-4">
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

            {/* Footer CTA */}
            <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono text-xs tabular-nums text-muted">
                <span className="font-semibold text-foreground">{difficulty}</span>
                {" · "}
                <span className="font-semibold text-foreground">{questionCount} Qs</span>
                {" · "}
                <span>
                  {selectedTypes.length} format{selectedTypes.length === 1 ? "" : "s"}
                </span>
              </p>
              <Button
                className="min-h-12 w-full shrink-0 gap-2 rounded-2xl px-6 text-sm font-semibold sm:min-h-10 sm:w-auto"
                data-testid="quizzes-generate-button"
                onClick={() => void generateQuiz()}
                disabled={generating}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Quiz…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Create {questionCount}-Question Quiz
                  </>
                )}
              </Button>
            </div>
          </GlassCard>

          {/* Right Column: Readiness Summary + Quiz Library */}
          <div className="space-y-4 lg:col-span-5">
            <GlassCard className="h-full p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <h2 className="text-sm font-bold text-foreground">
                      Quiz Readiness
                    </h2>
                    <p className="text-xs text-muted">
                      Average across your completed quizzes
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <dt className="text-[11px] text-muted">Completed</dt>
                      <dd className="font-mono text-base font-bold tabular-nums text-foreground">
                        {completedCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Remaining</dt>
                      <dd className="font-mono text-base font-bold tabular-nums text-foreground">
                        {Math.max(0, quizzes.length - completedCount)}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="shrink-0">
                  <ProgressRing value={avgScore} label="Average" />
                </div>
              </div>
            </GlassCard>

            <GlassCard className="h-full p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-sm font-bold text-foreground">Your Quizzes</h2>
                <SlidingTabs<QuizFilter>
                  layoutId="quiz-filter-pill"
                  value={filter}
                  onChange={setFilter}
                  size="sm"
                  ariaLabel="Filter quizzes"
                  items={[
                    { value: "all", label: "All", count: quizzes.length },
                    {
                      value: "pending",
                      label: "Ready",
                      count: quizzes.length - completedCount,
                    },
                    { value: "completed", label: "Done", count: completedCount },
                  ]}
                />
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-muted sm:text-sm">
                  Loading quizzes…
                </div>
              ) : filteredQuizzes.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {quizzes.length === 0
                      ? "No quizzes created yet"
                      : "No quizzes in this filter"}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {quizzes.length === 0
                      ? "Use New Practice Quiz to build your first run."
                      : "Switch filter tabs to see your other quizzes."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--panel-divider)]">
                  {filteredQuizzes.map((quiz) => {
                    const attemptStats = summarizeQuizAttempts(quiz.attempts);
                    const hasScore = attemptStats.lastScore !== null;
                    const diff = (quiz.difficulty as Difficulty) || "Medium";
                    const historyOpen = Boolean(expandedHistoryIds[quiz._id]);
                    return (
                      <div
                        key={quiz._id}
                        data-testid={`quiz-card-${quiz._id}`}
                        className="py-3 first:pt-1 last:pb-1"
                      >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-sm font-semibold text-foreground">
                              {quiz.title}
                            </h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                              <span>{diff}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {quiz.questions?.length || 0} Qs
                              </span>
                              {hasScore ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {attemptStats.attemptCount}{" "}
                                    {attemptStats.attemptCount === 1 ? "attempt" : "attempts"}
                                  </span>
                                  {attemptStats.attemptCount > 1 &&
                                  attemptStats.bestScore !== null ? (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono font-semibold tabular-nums text-foreground">
                                        Best {attemptStats.bestScore}%
                                      </span>
                                    </>
                                  ) : null}
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {attemptStats.lastScore}%
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex w-full shrink-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-nowrap">
                            {hasScore ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  data-testid={`quiz-share-button-${quiz._id}`}
                                  onClick={() => setShareTarget(quiz)}
                                  className="min-h-11 gap-1 rounded-xl px-2.5 text-xs font-medium sm:min-h-9"
                                >
                                  <Share2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                                  Share
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  data-testid={`quiz-history-toggle-${quiz._id}`}
                                  aria-expanded={historyOpen}
                                  onClick={() =>
                                    setExpandedHistoryIds((prev) => ({
                                      ...prev,
                                      [quiz._id]: !prev[quiz._id],
                                    }))
                                  }
                                  className="min-h-11 gap-1 rounded-xl px-2.5 text-xs font-medium sm:min-h-9"
                                >
                                  <History className="h-3.5 w-3.5" />
                                  History
                                  <ChevronDown
                                    className={cn(
                                      "h-3.5 w-3.5 transition-transform duration-150",
                                      historyOpen && "rotate-180"
                                    )}
                                  />
                                </Button>
                              </>
                            ) : null}
                            <Button
                              size="sm"
                              className="min-h-11 flex-1 rounded-xl px-3.5 text-xs font-semibold sm:min-h-9 sm:flex-none"
                              asChild
                            >
                              <Link href={`/quizzes/${quiz._id}`} prefetch={false}>
                                {hasScore ? "Retake" : "Start"}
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
                              className="min-h-11 min-w-11 rounded-xl p-0 text-muted hover:bg-red-500/10 hover:text-red-600 sm:min-h-9 sm:min-w-9 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        {historyOpen && attemptStats.history.length > 0 ? (
                          <div
                            data-testid={`quiz-history-list-${quiz._id}`}
                            className="mt-2.5 space-y-1.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/65 p-3"
                          >
                            <div className="flex items-center justify-between text-[11px] text-muted">
                              <span className="font-semibold text-foreground">
                                Past performances
                              </span>
                              <span className="font-mono tabular-nums">
                                Best {attemptStats.bestScore}%
                              </span>
                            </div>
                            <ul className="space-y-1.5">
                              {attemptStats.history.map((entry) => (
                                <li
                                  key={`${quiz._id}-attempt-${entry.attemptNumber}`}
                                  className="flex items-center gap-2.5 text-xs"
                                >
                                  <span className="w-20 shrink-0 font-mono font-medium tabular-nums text-foreground">
                                    Run #{entry.attemptNumber}
                                  </span>
                                  <span className="min-w-0 flex-1 truncate text-[11px] text-muted">
                                    {formatAttemptDateTime(entry.takenAt) || "Recorded"}
                                    {entry.isBest ? " · Best" : ""}
                                    {entry.isLatest && attemptStats.history.length > 1
                                      ? " · Latest"
                                      : ""}
                                  </span>
                                  <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-[var(--panel-border)] sm:block">
                                    <div
                                      className={cn(
                                        "h-full rounded-full",
                                        entry.score >= 70
                                          ? "bg-emerald-500"
                                          : entry.score >= 50
                                            ? "bg-amber-500"
                                            : "bg-blue-500"
                                      )}
                                      style={{ width: `${entry.score}%` }}
                                    />
                                  </div>
                                  <span
                                    className={cn(
                                      "w-10 shrink-0 text-right font-mono font-bold tabular-nums",
                                      entry.score >= 70
                                        ? "text-emerald-700 dark:text-emerald-400"
                                        : entry.score >= 50
                                          ? "text-amber-700 dark:text-amber-300"
                                          : "text-foreground"
                                    )}
                                  >
                                    {entry.score}%
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      </div>

      {/* Inspect Selected AI Chat Modal */}
      {chatModalOpen && activeChatContext ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`AI chat transcript: ${activeChatContext.threadTitle}`}
          data-testid="quiz-chat-viewer-modal"
          className="fixed inset-0 z-[95] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setChatModalOpen(false);
          }}
        >
          <div className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl sm:max-w-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted">
                  Selected AI Tutor Chat
                </p>
                <h2 className="mt-0.5 truncate text-base font-bold text-foreground">
                  {activeChatContext.threadTitle}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted">
                  {activeChatContext.messageCount} messages
                  {activeChatContext.updatedAt
                    ? ` · Updated ${formatShortDate(activeChatContext.updatedAt)}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close AI chat preview"
                data-testid="quiz-chat-viewer-close"
                onClick={() => setChatModalOpen(false)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] text-muted transition hover:text-foreground sm:min-h-9 sm:min-w-9"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
              {activeChatContext.messages.map((msg, idx) => {
                const isStudent = msg.role === "user";
                return (
                  <div
                    key={`${msg.role}-${idx}`}
                    className={cn(
                      "flex items-start gap-2.5 rounded-2xl border p-3 text-xs leading-relaxed sm:text-sm",
                      isStudent
                        ? "border-[var(--primary)]/30 bg-[var(--primary)]/8 text-foreground"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl",
                        isStudent
                          ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "bg-[var(--surface-solid)] text-foreground"
                      )}
                    >
                      {isStudent ? (
                        <User className="h-3.5 w-3.5" />
                      ) : (
                        <Bot className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-muted">
                        {isStudent ? "Student" : "AI Tutor"}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">
                        {msg.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--panel-divider)] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setSelectedChatId("");
                  setChatModalOpen(false);
                }}
                className="min-h-11 rounded-xl px-3 text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-9"
              >
                Exclude this chat
              </button>
              <Button
                type="button"
                className="min-h-11 rounded-xl px-5 text-xs font-semibold sm:min-h-9"
                onClick={() => setChatModalOpen(false)}
              >
                Use this chat
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {shareTarget ? (() => {
        const stats = summarizeQuizAttempts(shareTarget.attempts);
        const total = shareTarget.questions?.length || 0;
        const pct = stats.bestScore ?? stats.lastScore ?? 0;
        const correct = total > 0 ? Math.round((pct / 100) * total) : 0;
        return (
          <QuizShareModal
            open={true}
            onClose={() => setShareTarget(null)}
            quizTitle={shareTarget.title}
            score={pct}
            correctCount={correct}
            totalQuestions={total}
            takenAt={stats.latestTakenAt}
          />
        );
      })() : null}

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
