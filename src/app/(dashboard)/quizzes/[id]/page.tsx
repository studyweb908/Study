"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Loader2,
  AlertCircle,
  CircleDot,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Textarea } from "@/components/ui/input";
import { QuizPerformanceOverlay } from "@/components/quizzes/quiz-performance-overlay";
import { aiApi, groupsApi, quizzesApi, type QuizQuestion, type QuizRecord } from "@/lib/api";
import { buildMistakeExplanationSummary, extractMissedQuizItems } from "@/lib/quiz-retest";
import { buildQuestionReviewTutorHref } from "@/lib/weak-topics";
import { PageShell } from "@/components/layout/page-shell";
import { cn } from "@/lib/utils";

type QuestionResult = {
  index: number;
  correct: boolean;
  points: number;
  expected: string;
  explanation?: string;
};

function normalizeAnswer(value: string) {
  return value.trim().toLowerCase();
}

function resultStatus(result: QuestionResult | undefined) {
  if (!result) return "pending" as const;
  if (result.correct) return "correct" as const;
  if (result.points >= 45) return "partial" as const;
  return "incorrect" as const;
}

function OptionGroup({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ul className="mt-3 space-y-1.5">
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <li key={opt.value}>
            <button
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex min-h-10 w-full touch-manipulation items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] transition sm:px-3.5 sm:py-2.5 sm:text-sm",
                selected
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                  : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground/90 hover:border-[var(--foreground)]/30 hover:bg-[var(--panel-hover)]"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                  selected
                    ? "border-[var(--primary-fg)] bg-transparent"
                    : "border-muted bg-transparent"
                )}
              >
                {selected ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary-fg)]" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1 break-words leading-snug">{opt.label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function OptionReview({
  options,
  userAnswer,
  correctAnswer,
}: {
  options: { label: string; value: string }[];
  userAnswer: string;
  correctAnswer: string;
}) {
  const userNorm = normalizeAnswer(userAnswer);
  const correctNorm = normalizeAnswer(correctAnswer);

  return (
    <ul className="mt-3 space-y-1.5">
      {options.map((opt) => {
        const isCorrectOption = normalizeAnswer(opt.value) === correctNorm;
        const isUserPick = normalizeAnswer(opt.value) === userNorm;
        const userWasWrong = isUserPick && !isCorrectOption;

        return (
          <li
            key={opt.value}
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3 py-2 text-[13px] sm:px-3.5 sm:py-2.5 sm:text-sm",
              isCorrectOption
                ? "border-emerald-500/45 bg-emerald-500/10 text-foreground"
                : userWasWrong
                  ? "border-amber-500/45 bg-amber-500/10 text-foreground"
                  : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground/80"
            )}
          >
            <span className="mt-0.5 shrink-0">
              {isCorrectOption ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : userWasWrong ? (
                <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CircleDot className="h-4 w-4 text-muted" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <span className="break-words leading-snug">{opt.label}</span>
              {isCorrectOption ? (
                <span className="mt-0.5 block text-[11px] font-medium text-emerald-700 sm:mt-0 sm:ml-2 sm:inline-block dark:text-emerald-400">
                  Correct answer
                </span>
              ) : null}
              {userWasWrong ? (
                <span className="mt-0.5 block text-[11px] font-medium text-amber-700 sm:mt-0 sm:ml-2 sm:inline-block dark:text-amber-300">
                  Your choice · review
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AnswerReviewBlock({
  userAnswer,
  correctAnswer,
  status,
}: {
  userAnswer: string;
  correctAnswer: string;
  status: "correct" | "partial" | "incorrect" | "pending";
}) {
  const showCorrect = status !== "correct";

  return (
    <div className="mt-3 space-y-2">
      <div
        className={cn(
          "rounded-xl border px-3 py-2",
          status === "correct"
            ? "border-emerald-500/40 bg-emerald-500/10"
            : status === "partial"
              ? "border-amber-500/40 bg-amber-500/10"
              : "border-amber-500/35 bg-amber-500/8"
        )}
      >
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
          Your answer
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-foreground sm:text-sm">
          {userAnswer.trim() || "—"}
        </p>
      </div>
      {showCorrect ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
            Correct answer
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-foreground sm:text-sm">{correctAnswer}</p>
        </div>
      ) : null}
    </div>
  );
}

function QuestionStatusBadge({ status }: { status: ReturnType<typeof resultStatus> }) {
  if (status === "correct") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Correct
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Partial credit
      </span>
    );
  }
  if (status === "incorrect") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Needs review
      </span>
    );
  }
  return null;
}

function QuizAttemptContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = searchParams.get("group");
  const id = params.id as string;
  const [quiz, setQuiz] = useState<QuizRecord | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [results, setResults] = useState<QuestionResult[] | null>(null);
  const [showPerformanceOverlay, setShowPerformanceOverlay] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [practicingDrill, setPracticingDrill] = useState(false);

  useEffect(() => {
    quizzesApi
      .get(id)
      .then(({ quiz: data }) => {
        setQuiz(data);
        setAnswers(data.questions.map(() => ""));
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load quiz"));
  }, [id]);

  const answeredCount = useMemo(
    () => answers.filter((a) => a.trim().length > 0).length,
    [answers]
  );

  const correctCount = useMemo(
    () => results?.filter((r) => r.correct).length ?? 0,
    [results]
  );

  const missedItems = useMemo(() => {
    if (!quiz || !results) return [];
    return extractMissedQuizItems(quiz.questions, answers, results);
  }, [quiz, answers, results]);

  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});

  function setAnswer(index: number, value: string) {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  function handleMatchSelect(
    qIndex: number,
    leftKey: string,
    rightVal: string,
    pairs: { left: string; right: string }[]
  ) {
    const nextSelections = {
      ...matchSelections,
      [`${qIndex}:${leftKey}`]: rightVal,
    };
    setMatchSelections(nextSelections);
    const encoded = pairs
      .map((p) => {
        const picked = nextSelections[`${qIndex}:${p.left}`] || "";
        return picked ? `${p.left}=${picked}` : "";
      })
      .filter(Boolean)
      .join("; ");
    setAnswer(qIndex, encoded);
  }

  function renderInput(q: QuizQuestion, index: number) {
    if (q.type === "mcq" && q.options?.length) {
      return (
        <OptionGroup
          options={q.options.map((o) => ({ label: o, value: o }))}
          value={answers[index]}
          onChange={(v) => setAnswer(index, v)}
        />
      );
    }
    if (q.type === "true_false") {
      return (
        <OptionGroup
          options={[
            { label: "True", value: "True" },
            { label: "False", value: "False" },
          ]}
          value={answers[index]}
          onChange={(v) => setAnswer(index, v)}
        />
      );
    }
    if (q.type === "match" && q.matchPairs?.length) {
      const rightOptions = [...q.matchPairs.map((p) => p.right)].sort((a, b) =>
        a.localeCompare(b)
      );
      return (
        <div className="mt-3 space-y-2">
          {q.matchPairs.map((pair) => {
            const key = `${index}:${pair.left}`;
            return (
              <div
                key={pair.left}
                className="grid items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2.5 sm:grid-cols-2"
              >
                <span className="break-words text-xs font-medium text-foreground sm:text-sm">
                  {pair.left}
                </span>
                <select
                  aria-label={`Match for ${pair.left}`}
                  value={matchSelections[key] || ""}
                  onChange={(e) =>
                    handleMatchSelect(index, pair.left, e.target.value, q.matchPairs!)
                  }
                  className="h-9 rounded-lg border border-[var(--panel-border)] bg-[var(--input-bg)] px-2.5 text-xs text-foreground"
                >
                  <option value="">Choose match...</option>
                  {rightOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      );
    }
    if (q.type === "fill_blank") {
      return (
        <Input
          className="mt-3 h-9 text-sm"
          placeholder="Fill in the blank…"
          value={answers[index] ?? ""}
          onChange={(e) => setAnswer(index, e.target.value)}
        />
      );
    }
    return (
      <Textarea
        className="mt-3 min-h-[84px]"
        placeholder="Type your answer…"
        value={answers[index]}
        onChange={(e) => setAnswer(index, e.target.value)}
      />
    );
  }

  function renderReview(q: QuizQuestion, index: number, result: QuestionResult | undefined) {
    const status = resultStatus(result);
    const expected = result?.expected ?? q.answer;
    const userAnswer = answers[index] ?? "";

    if (q.type === "mcq" && q.options?.length) {
      return (
        <OptionReview
          options={q.options.map((o) => ({ label: o, value: o }))}
          userAnswer={userAnswer}
          correctAnswer={expected}
        />
      );
    }
    if (q.type === "true_false") {
      return (
        <OptionReview
          options={[
            { label: "True", value: "True" },
            { label: "False", value: "False" },
          ]}
          userAnswer={userAnswer}
          correctAnswer={expected}
        />
      );
    }
    if (q.type === "match" && q.matchPairs?.length) {
      return (
        <div className="mt-4 space-y-2">
          {q.matchPairs.map((pair) => {
            const chosen = matchSelections[`${index}:${pair.left}`] || "";
            const isPairRight =
              normalizeAnswer(chosen) === normalizeAnswer(pair.right);
            return (
              <div
                key={pair.left}
                className={cn(
                  "flex flex-col justify-between gap-1 rounded-xl border px-3.5 py-2.5 text-sm sm:flex-row sm:items-center",
                  isPairRight
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-amber-500/40 bg-amber-500/10"
                )}
              >
                <span className="font-medium text-foreground">{pair.left}</span>
                <div className="text-xs sm:text-right">
                  <p className="text-foreground">
                    Your match: <span className="font-semibold">{chosen || "—"}</span>
                  </p>
                  {!isPairRight ? (
                    <p className="text-emerald-700 dark:text-emerald-400">
                      Correct: <span className="font-semibold">{pair.right}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      );
    }
    return (
      <AnswerReviewBlock userAnswer={userAnswer} correctAnswer={expected} status={status} />
    );
  }

  function retakeSameQuiz() {
    if (!quiz) return;
    setAnswers(quiz.questions.map(() => ""));
    setMatchSelections({});
    setScore(null);
    setResults(null);
    setShowPerformanceOverlay(false);
    setError("");
  }

  async function tryAgainWithNewQuestions() {
    if (!quiz) return;
    setRetrying(true);
    setError("");
    try {
      const { quiz: next } = await quizzesApi.regenerate(id);
      setQuiz(next);
      setAnswers(next.questions.map(() => ""));
      setMatchSelections({});
      setScore(null);
      setResults(null);
      setShowPerformanceOverlay(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate new questions");
    } finally {
      setRetrying(false);
    }
  }

  async function startPracticeDrill() {
    if (!quiz || practicingDrill) return;
    setPracticingDrill(true);
    setError("");
    try {
      const { quiz: drill } = await aiApi.practiceWeakTopic({
        quizId: quiz._id,
        topic: quiz.title,
        workspaceId: quiz.workspaceId,
        score: score ?? undefined,
        missedItems: missedItems.map((m) => ({
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          expectedAnswer: m.expectedAnswer,
        })),
      });
      router.push(`/quizzes/${drill._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create a focused retest");
    } finally {
      setPracticingDrill(false);
    }
  }

  async function handleDeleteQuiz() {
    if (!quiz) return;
    setDeleting(true);
    setError("");
    try {
      await quizzesApi.delete(id);
      setDeleteOpen(false);
      router.push("/quizzes");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete quiz");
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  async function submit() {
    if (!quiz) return;
    const unanswered = quiz.questions.length - answeredCount;
    if (unanswered > 0) {
      setError(`Please answer all questions (${unanswered} remaining).`);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await quizzesApi.submit(id, answers);
      setScore(result.score);
      setResults(result.results);
      setShowPerformanceOverlay(true);
      if (groupId && quiz) {
        void groupsApi
          .recordQuizScore(groupId, { quizTitle: quiz.title, score: result.score })
          .catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (!quiz && !error) {
    return (
      <PageShell inset>
        <p className="text-sm text-muted">Loading quiz…</p>
      </PageShell>
    );
  }

  const total = quiz?.questions.length ?? 0;
  const isReview = score !== null && results !== null;

  return (
    <PageShell scrollBody={false} inset>
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-[var(--panel-divider)] pb-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <Link
                href="/quizzes"
                prefetch={false}
                className="mb-1 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-muted transition hover:text-foreground sm:mb-1.5 sm:min-h-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All quizzes
              </Link>
              <h1 className="break-words text-base font-semibold tracking-tight text-foreground sm:text-xl">
                {quiz?.title || "Quiz"}
              </h1>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted">
                {isReview
                  ? `Review · ${correctCount} of ${total} fully correct`
                  : `${answeredCount} of ${total} answered`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isReview ? (
                <div className="flex items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 py-1.5">
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums",
                      score >= 70
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : score >= 50
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                    )}
                  >
                    {score}%
                  </div>
                  <div className="text-left leading-tight">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-muted">
                      Score
                    </p>
                    <p className="text-xs font-semibold text-foreground">
                      {score >= 70
                        ? "Well done"
                        : score >= 50
                          ? "Keep going"
                          : "Needs review"}
                    </p>
                  </div>
                </div>
              ) : null}
              {quiz ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="delete-quiz-detail-button"
                  onClick={() => setDeleteOpen(true)}
                  className="h-8 text-red-600 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              ) : null}
            </div>
          </div>

          {total > 0 && !isReview ? (
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${(answeredCount / total) * 100}%` }}
              />
            </div>
          ) : null}

          {isReview ? (
            <p className="mt-2 text-[11px] text-muted">
              Green marks the correct answer. Review your responses below before leaving.
            </p>
          ) : null}
        </header>

        {error ? (
          <div className="mt-2 shrink-0 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 sm:text-sm dark:text-amber-300">
            {error}
          </div>
        ) : null}

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto py-3">
          <div className="space-y-3">
            {quiz?.questions.map((q, i) => {
              const result = results?.find((r) => r.index === i);
              const status = resultStatus(result);
              const borderAccent = !isReview
                ? ""
                : status === "correct"
                  ? "ring-1 ring-emerald-500/30"
                  : status === "partial"
                    ? "ring-1 ring-amber-500/30"
                    : "ring-1 ring-amber-500/35";

              return (
                <GlassCard key={`${q.prompt}-${i}`} className={borderAccent}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                      Question {i + 1} · {q.type.replace("_", " ")}
                    </p>
                    {isReview ? <QuestionStatusBadge status={status} /> : null}
                  </div>
                  <p className="mt-1.5 break-words text-sm font-medium leading-relaxed text-foreground sm:text-[15px]">
                    {q.prompt}
                  </p>
                  {isReview ? renderReview(q, i, result) : renderInput(q, i)}
                  {isReview
                    ? (() => {
                        const explanationText =
                          status !== "correct"
                            ? buildMistakeExplanationSummary({
                                prompt: q.prompt,
                                userAnswer: answers[i] ?? "",
                                expectedAnswer: result?.expected ?? q.answer,
                                explanation: result?.explanation || q.explanation,
                                points: result?.points,
                              })
                            : (result?.explanation || q.explanation || "").trim();
                        if (!explanationText) return null;
                        return (
                          <div
                            data-testid={`quiz-explanation-${i}`}
                            className={cn(
                              "mt-2.5 break-words rounded-xl border px-3 py-2 text-xs leading-relaxed",
                              status !== "correct"
                                ? "border-amber-500/35 bg-amber-500/10 text-foreground"
                                : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                            )}
                          >
                            <span className="font-semibold text-foreground">
                              {status !== "correct" ? "Mistake explanation: " : "Explanation: "}
                            </span>
                            {explanationText}
                          </div>
                        );
                      })()
                    : null}
                  {isReview && result ? (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs tabular-nums text-muted">
                        Points earned: {result.points} / 100
                      </p>
                      {status !== "correct" && quiz ? (
                        <Button asChild size="sm" variant="secondary" className="h-8 gap-1.5 px-2.5 text-xs">
                          <Link
                            prefetch={false}
                            href={buildQuestionReviewTutorHref({
                              quizTitle: quiz.title,
                              prompt: q.prompt,
                              userAnswer: answers[i] ?? "",
                              expectedAnswer: result.expected ?? q.answer,
                              workspaceId: quiz.workspaceId,
                            })}
                          >
                            <Bot className="h-3.5 w-3.5" />
                            Ask AI Tutor
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </GlassCard>
              );
            })}
          </div>
        </div>

        <footer className="shrink-0 border-t border-[var(--panel-divider)] bg-[var(--surface)]/85 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-xl">
          {isReview ? (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
              {missedItems.length > 0 || score < 70 ? (
                <Button
                  size="sm"
                  className="h-9 w-full sm:w-auto"
                  data-testid="quiz-retest-missed-button"
                  disabled={practicingDrill || retrying}
                  onClick={() => void startPracticeDrill()}
                >
                  {practicingDrill ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Building follow-up retest…
                    </>
                  ) : missedItems.length > 0 ? (
                    <>
                      <Target className="h-3.5 w-3.5" />
                      Retest Missed Questions ({missedItems.length})
                    </>
                  ) : (
                    <>
                      <Target className="h-3.5 w-3.5" />
                      Practice weak concepts
                    </>
                  )}
                </Button>
              ) : null}
              <Button
                size="sm"
                className="h-9 w-full sm:w-auto"
                variant={score < 70 ? "outline" : "default"}
                data-testid="quiz-retake-button"
                onClick={retakeSameQuiz}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retake quiz
              </Button>
              <Button
                size="sm"
                className="h-9 w-full sm:w-auto"
                variant="outline"
                onClick={() => setShowPerformanceOverlay(true)}
              >
                <Trophy className="h-3.5 w-3.5" />
                View performance
              </Button>
              <Button
                size="sm"
                className="h-9 w-full sm:w-auto"
                variant="outline"
                disabled={retrying || practicingDrill}
                onClick={() => void tryAgainWithNewQuestions()}
              >
                {retrying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    New questions…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    New questions
                  </>
                )}
              </Button>
              <Button
                size="sm"
                className="h-9 w-full sm:ml-auto sm:w-auto"
                variant="secondary"
                onClick={() => router.push("/quizzes")}
              >
                Back to quizzes
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              className="h-9 w-full"
              onClick={() => void submit()}
              disabled={submitting || !quiz}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Submitting…
                </>
              ) : (
                "Submit quiz"
              )}
            </Button>
          )}
        </footer>
      </div>

      {quiz && score !== null && results ? (
        <QuizPerformanceOverlay
          open={showPerformanceOverlay}
          quizTitle={quiz.title}
          score={score}
          results={results}
          onReviewAnswers={() => setShowPerformanceOverlay(false)}
          onRetake={retakeSameQuiz}
          onClose={() => setShowPerformanceOverlay(false)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete quiz?"
        description={
          quiz
            ? `Permanently delete "${quiz.title}" and all of its recorded attempts? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete quiz"
        destructive
        confirming={deleting}
        onConfirm={() => void handleDeleteQuiz()}
        onCancel={() => setDeleteOpen(false)}
      />
    </PageShell>
  );
}

export default function QuizAttemptPage() {
  return (
    <Suspense fallback={null}>
      <QuizAttemptContent />
    </Suspense>
  );
}
