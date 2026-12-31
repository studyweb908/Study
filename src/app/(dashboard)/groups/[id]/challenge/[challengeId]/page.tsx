"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import {
  groupsApi,
  type GroupChallengeQuestion,
  type GroupChallengeSubmission,
  type GroupQuizChallenge,
} from "@/lib/api";
import { rankChallengeSubmissions } from "@/lib/group-room";
import {
  findFirstUnansweredQuestionIndex,
  formatQuestionTypeLabel,
  isQuizQuestionAnswered,
} from "@/lib/quiz-player";
import { cn } from "@/lib/utils";

type ChallengeReviewResult = {
  index: number;
  correct: boolean;
  points: number;
  expected: string;
  explanation?: string;
};

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function GroupChallengeRunnerPage() {
  const params = useParams();
  const groupId = params.id as string;
  const challengeId = params.challengeId as string;
  const { user } = useAuth();

  const [groupName, setGroupName] = useState("Study Room");
  const [challenge, setChallenge] = useState<GroupQuizChallenge | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startedAtRef = useRef<number>(Date.now());

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [reviewData, setReviewData] = useState<{
    score: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    results: ChallengeReviewResult[];
    leaderboard: GroupChallengeSubmission[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    groupsApi
      .getChallenge(groupId, challengeId)
      .then((res) => {
        if (!active) return;
        setGroupName(res.groupName);
        setChallenge(res.challenge);
        setAnswers(res.challenge.questions.map(() => ""));
        startedAtRef.current = Date.now();
        setElapsedSeconds(0);
      })
      .catch((e) => {
        if (active) {
          setError(e instanceof Error ? e.message : "Could not load challenge");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    void groupsApi.heartbeatPresence(groupId, "in_quiz", "heartbeat").catch(() => {});

    return () => {
      active = false;
      void groupsApi.heartbeatPresence(groupId, "online", "heartbeat").catch(() => {});
    };
  }, [groupId, challengeId]);

  useEffect(() => {
    if (!challenge || reviewData) return;
    const id = window.setInterval(() => {
      setElapsedSeconds(
        Math.max(1, Math.floor((Date.now() - startedAtRef.current) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [challenge, reviewData]);

  const answeredCount = useMemo(
    () => answers.filter((a) => isQuizQuestionAnswered(a)).length,
    [answers]
  );

  function setAnswerAt(idx: number, val: string) {
    setAnswers((prev) => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
    setError("");
  }

  function handleMatchPick(
    qIdx: number,
    leftKey: string,
    rightVal: string,
    pairs: { left: string; right: string }[]
  ) {
    const next = { ...matchSelections, [`${qIdx}:${leftKey}`]: rightVal };
    setMatchSelections(next);
    const encoded = pairs
      .map((p) => {
        const picked = next[`${qIdx}:${p.left}`] || "";
        return picked ? `${p.left}=${picked}` : "";
      })
      .filter(Boolean)
      .join("; ");
    setAnswerAt(qIdx, encoded);
  }

  async function handleSubmit() {
    if (!challenge || submitting) return;
    const firstMissing = findFirstUnansweredQuestionIndex(answers);
    if (firstMissing !== -1) {
      setCurrentIndex(firstMissing);
      setError(`Please answer Question ${firstMissing + 1} before submitting.`);
      return;
    }

    setSubmitting(true);
    setError("");
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAtRef.current) / 1000)
    );
    try {
      const res = await groupsApi.submitChallenge(groupId, challengeId, {
        answers,
        durationSeconds,
      });
      setChallenge(res.challenge);
      setReviewData({
        score: res.score,
        correctCount: res.correctCount,
        totalQuestions: res.totalQuestions,
        durationSeconds: res.durationSeconds,
        results: res.results,
        leaderboard: rankChallengeSubmissions(res.leaderboard),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit challenge");
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetake() {
    if (!challenge) return;
    setAnswers(challenge.questions.map(() => ""));
    setMatchSelections({});
    setCurrentIndex(0);
    setReviewData(null);
    setError("");
    startedAtRef.current = Date.now();
    setElapsedSeconds(0);
  }

  function renderQuestionBody(q: GroupChallengeQuestion, idx: number) {
    if ((q.type === "mcq" || q.type === "true_false") && (q.options?.length || q.type === "true_false")) {
      const opts =
        q.type === "true_false"
          ? ["True", "False"]
          : q.options || [];
      return (
        <ul className="mt-4 space-y-2.5">
          {opts.map((opt, oIdx) => {
            const selected = answers[idx] === opt;
            const letter = String.fromCharCode(65 + oIdx);
            return (
              <li key={opt}>
                <button
                  type="button"
                  data-testid={`challenge-option-${oIdx}`}
                  aria-pressed={selected}
                  onClick={() => setAnswerAt(idx, opt)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition",
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 text-foreground hover:border-[var(--primary)]/50 hover:bg-[var(--panel-hover)]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold",
                      selected
                        ? "bg-white/20 text-[var(--primary-fg)]"
                        : "border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted"
                    )}
                  >
                    {selected ? <Check className="h-4 w-4" /> : letter}
                  </span>
                  <span className="min-w-0 flex-1 font-medium">{opt}</span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    if (q.type === "match" && q.matchPairs?.length) {
      const rightOptions = [...q.matchPairs.map((p) => p.right)].sort((a, b) =>
        a.localeCompare(b)
      );
      return (
        <div className="mt-4 space-y-2.5">
          {q.matchPairs.map((pair) => (
            <div
              key={pair.left}
              className="grid items-center gap-2 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/65 p-3 sm:grid-cols-2"
            >
              <span className="text-sm font-semibold text-foreground">{pair.left}</span>
              <select
                aria-label={`Match for ${pair.left}`}
                value={matchSelections[`${idx}:${pair.left}`] || ""}
                onChange={(e) =>
                  handleMatchPick(idx, pair.left, e.target.value, q.matchPairs!)
                }
                className="h-10 rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-sm text-foreground"
              >
                <option value="">Choose match…</option>
                {rightOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      );
    }

    if (q.type === "fill_blank") {
      return (
        <div className="mt-4">
          <Input
            data-testid="challenge-text-input"
            className="h-12"
            placeholder="Type the missing term…"
            value={answers[idx] ?? ""}
            onChange={(e) => setAnswerAt(idx, e.target.value)}
          />
        </div>
      );
    }

    return (
      <div className="mt-4">
        <Textarea
          data-testid="challenge-text-input"
          className="min-h-[110px]"
          placeholder="Write your concise response…"
          value={answers[idx] ?? ""}
          onChange={(e) => setAnswerAt(idx, e.target.value)}
        />
      </div>
    );
  }

  const total = challenge?.questions.length ?? 0;
  const activeQuestion = challenge?.questions[currentIndex] || null;
  const isLast = total > 0 && currentIndex === total - 1;

  return (
    <PageShell
      inset
      scrollBody
      header={
        <TopBar
          title={challenge?.title || "Cohort Quiz Challenge"}
          subtitle={`${groupName} · Shared Leaderboard Run`}
          action={
            <Link
              href={`/groups/${groupId}`}
              prefetch={false}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-xs font-medium text-muted transition hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="sm:hidden">Room</span>
              <span className="hidden sm:inline">Back to Study Room</span>
            </Link>
          }
        />
      }
    >
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
        {loading ? (
          <GlassCard className="p-8 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted" />
            <p className="mt-2 text-xs text-muted">Loading shared quiz challenge…</p>
          </GlassCard>
        ) : error && !challenge ? (
          <GlassCard className="p-6 text-center">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={`/groups/${groupId}`} prefetch={false}>
                  Return to Study Room
                </Link>
              </Button>
            </div>
          </GlassCard>
        ) : reviewData && challenge ? (
          <div data-testid="challenge-review-screen" className="space-y-4">
            <GlassCard className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
                      Verified Result
                    </p>
                    <p
                      data-testid="challenge-final-score"
                      className="font-mono text-3xl font-bold tabular-nums text-foreground"
                    >
                      {reviewData.score}%
                    </p>
                    <p className="text-xs text-muted">
                      {reviewData.correctCount} of {reviewData.totalQuestions} correct ·{" "}
                      <span className="font-mono tabular-nums">
                        {reviewData.durationSeconds}s
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleRetake}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake
                  </Button>
                  <Button asChild size="sm">
                    <Link
                      href={`/groups/${groupId}`}
                      prefetch={false}
                      data-testid="back-to-room-after-challenge"
                    >
                      Back to Study Room
                    </Link>
                  </Button>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <p className="text-sm font-semibold text-foreground">
                Live Cohort Leaderboard
              </p>
              <p className="text-xs text-muted">
                Ranked by highest score, then fastest completion time.
              </p>
              <ul
                data-testid="challenge-leaderboard"
                className="mt-3 divide-y divide-[var(--panel-divider)]"
              >
                {reviewData.leaderboard.map((entry, idx) => {
                  const isMe = entry.userId === user?.id;
                  return (
                    <li
                      key={entry.userId}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 font-mono font-bold tabular-nums text-muted">
                          #{idx + 1}
                        </span>
                        <span className="font-medium text-foreground">
                          {isMe ? `${entry.userName} (You)` : entry.userName}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 font-mono tabular-nums">
                        <span className="text-xs text-muted">
                          {entry.durationSeconds}s
                        </span>
                        <span className="font-bold text-foreground">
                          {entry.score}%
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </GlassCard>

            <div className="space-y-3">
              {challenge.questions.map((q, idx) => {
                const res = reviewData.results[idx];
                const correct = Boolean(res?.correct);
                return (
                  <GlassCard key={q.id || idx} className="p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted">
                        Question {idx + 1}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-xs font-semibold",
                          correct
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-amber-700 dark:text-amber-300"
                        )}
                      >
                        {correct ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5" />
                        )}
                        {correct ? "Correct" : "Needs review"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-foreground">
                      {q.prompt}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      Your answer:{" "}
                      <span className="font-medium text-foreground">
                        {answers[idx] || "—"}
                      </span>
                      {!correct && res?.expected ? (
                        <>
                          {" "}
                          · Expected:{" "}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {res.expected}
                          </span>
                        </>
                      ) : null}
                    </p>
                    {res?.explanation ? (
                      <p className="mt-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2 text-xs text-muted">
                        {res.explanation}
                      </p>
                    ) : null}
                  </GlassCard>
                );
              })}
            </div>
          </div>
        ) : challenge && activeQuestion ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/65 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono tabular-nums text-foreground">
                <span>
                  Question {currentIndex + 1} of {total}
                </span>
                <span className="text-muted">·</span>
                <span className="text-muted">
                  {answeredCount}/{total} answered
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono font-semibold tabular-nums text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted" />
                {formatElapsed(elapsedSeconds)}
              </div>
            </div>

            {error ? (
              <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
                {error}
              </p>
            ) : null}

            <GlassCard className="p-5 sm:p-7">
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span className="font-mono font-semibold tabular-nums text-[var(--primary)]">
                  Question {currentIndex + 1}
                </span>
                <span>{formatQuestionTypeLabel(activeQuestion.type)}</span>
              </div>
              <h2 className="mt-2.5 text-base font-semibold leading-relaxed text-foreground sm:text-xl">
                {activeQuestion.prompt}
              </h2>

              {renderQuestionBody(activeQuestion, currentIndex)}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--panel-divider)] pt-4">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>

                <div className="flex items-center gap-1.5">
                  {challenge.questions.map((q, idx) => (
                    <button
                      key={q.id || idx}
                      type="button"
                      aria-label={`Jump to question ${idx + 1}`}
                      onClick={() => setCurrentIndex(idx)}
                      className={cn(
                        "h-8 min-w-8 rounded-lg border px-2 font-mono text-xs font-semibold tabular-nums transition",
                        idx === currentIndex
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : isQuizQuestionAnswered(answers[idx])
                            ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "border-[var(--panel-border)] text-muted"
                      )}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>

                {!isLast ? (
                  <Button
                    type="button"
                    size="sm"
                    data-testid="challenge-next-btn"
                    onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
                  >
                    Next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    data-testid="challenge-submit-btn"
                    disabled={submitting}
                    onClick={() => void handleSubmit()}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Grading…
                      </>
                    ) : (
                      "Submit Challenge"
                    )}
                  </Button>
                )}
              </div>
            </GlassCard>
          </div>
        ) : null}
      </div>
    </PageShell>
  );
}
