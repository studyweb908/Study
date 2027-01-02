"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  CircleDot,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Textarea } from "@/components/ui/input";
import { DetailPanelSkeleton } from "@/components/ui/skeleton-handoff";
import { aiApi, groupsApi, quizzesApi, type QuizQuestion, type QuizRecord } from "@/lib/api";
import { buildMistakeExplanationSummary, extractMissedQuizItems } from "@/lib/quiz-retest";
import { gradeQuizAnswer } from "@/lib/study-validation";
import type { QuizQuestionType } from "@/lib/workspace-types";
import { buildQuestionReviewTutorHref } from "@/lib/weak-topics";
import {
  QUIZ_AUTO_ADVANCE_DELAY_MS,
  canAutoAdvanceFromIndex,
  evaluateQuizComboSequence,
  findFirstUnansweredQuestionIndex,
  formatQuestionTypeLabel,
  isQuizQuestionAnswered,
  shouldAutoAdvanceQuestionType,
} from "@/lib/quiz-player";
import { PageShell } from "@/components/layout/page-shell";
import {
  StudyMomentumMeter,
  SessionXpRecapStrip,
} from "@/components/study/study-momentum-meter";
import type { ExplainConceptInput } from "@/lib/study-engagement";
import { computeQuizSessionXp } from "@/lib/study-momentum";
import { cn } from "@/lib/utils";

const QuizPerformanceOverlay = dynamic(
  () =>
    import("@/components/quizzes/quiz-performance-overlay").then(
      (m) => m.QuizPerformanceOverlay
    ),
  { ssr: false }
);

const ExplainBottomSheet = dynamic(
  () =>
    import("@/components/study/explain-bottom-sheet").then(
      (m) => m.ExplainBottomSheet
    ),
  { ssr: false }
);

const MilestoneShareCard = dynamic(
  () =>
    import("@/components/study/milestone-share-card").then(
      (m) => m.MilestoneShareCard
    ),
  { ssr: false }
);

type QuestionResult = {
  index: number;
  correct: boolean;
  points: number;
  expected: string;
  explanation?: string;
};

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

function normalizeAnswer(value: string) {
  return value.trim().toLowerCase();
}

function resultStatus(result: QuestionResult | undefined) {
  if (!result) return "pending" as const;
  if (result.correct) return "correct" as const;
  if (result.points >= 45) return "partial" as const;
  return "incorrect" as const;
}

function SingleStageOptionGroup({
  options,
  value,
  onSelect,
  locked = false,
  checkedCorrect,
  correctValue,
}: {
  options: { label: string; value: string }[];
  value: string;
  onSelect: (value: string, el: HTMLElement) => void;
  locked?: boolean;
  checkedCorrect?: boolean;
  correctValue?: string;
}) {
  return (
    <ul className="mt-5 space-y-2.5">
      {options.map((opt, idx) => {
        const selected = value === opt.value;
        const isCorrectOpt =
          locked &&
          typeof correctValue === "string" &&
          normalizeAnswer(opt.value) === normalizeAnswer(correctValue);
        const isWrongPick = locked && selected && checkedCorrect === false;
        const keyBadge = OPTION_LETTERS[idx] || String(idx + 1);
        return (
          <li key={opt.value}>
            <button
              type="button"
              disabled={locked}
              data-testid={`quiz-option-${idx}`}
              data-selected-option={selected ? "true" : undefined}
              aria-pressed={selected}
              onClick={(e) => onSelect(opt.value, e.currentTarget)}
              className={cn(
                "flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm transition active:scale-[0.99] disabled:cursor-default sm:px-4 sm:py-3.5 sm:text-[15px]",
                locked
                  ? isCorrectOpt
                    ? "border-emerald-500/60 bg-emerald-500/15 text-foreground shadow-sm"
                    : isWrongPick
                      ? "border-amber-500/60 bg-amber-500/15 text-foreground"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 text-muted opacity-75"
                  : selected
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 text-foreground hover:border-[var(--primary)]/50 hover:bg-[var(--panel-hover)]"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold",
                  locked
                    ? isCorrectOpt
                      ? "bg-emerald-500 text-white"
                      : isWrongPick
                        ? "bg-amber-500 text-slate-950"
                        : "border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted"
                    : selected
                      ? "bg-white/20 text-[var(--primary-fg)]"
                      : "border border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted"
                )}
              >
                {locked ? (
                  isCorrectOpt ? (
                    <Check className="h-4 w-4" />
                  ) : isWrongPick ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    keyBadge
                  )
                ) : selected ? (
                  <Check className="h-4 w-4" />
                ) : (
                  keyBadge
                )}
              </span>
              <span className="min-w-0 flex-1 break-words font-medium leading-snug">
                {opt.label}
              </span>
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
          <p className="mt-0.5 text-xs leading-relaxed text-foreground sm:text-sm">
            {correctAnswer}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function QuestionStatusBadge({
  status,
}: {
  status: ReturnType<typeof resultStatus>;
}) {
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

function buildStrikePath(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number }
): string {
  const mid1x = (p1.x + p2.x) / 2 + 16;
  const mid1y = (p1.y + p2.y) / 2;
  const mid2x = (p2.x + p3.x) / 2 - 14;
  const mid2y = (p2.y + p3.y) / 2;
  return `M ${p1.x} ${p1.y} L ${mid1x} ${mid1y} L ${p2.x} ${p2.y} L ${mid2x} ${mid2y} L ${p3.x} ${p3.y}`;
}

function QuizAttemptContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const groupId = searchParams.get("group");
  const id = params.id as string;

  const cachedQuiz = quizzesApi.peekGet(id)?.quiz ?? null;
  const [quiz, setQuiz] = useState<QuizRecord | null>(cachedQuiz);
  const [answers, setAnswers] = useState<string[]>(() =>
    cachedQuiz ? cachedQuiz.questions.map(() => "") : []
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [score, setScore] = useState<number | null>(null);
  const [results, setResults] = useState<QuestionResult[] | null>(null);
  const [showPerformanceOverlay, setShowPerformanceOverlay] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [practicingDrill, setPracticingDrill] = useState(false);
  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});
  const [checkedResults, setCheckedResults] = useState<
    Record<number, QuestionResult>
  >({});
  const [checkedSequence, setCheckedSequence] = useState<boolean[]>([]);
  const [comboFlashKey, setComboFlashKey] = useState(0);
  const [sheetDismissedFor, setSheetDismissedFor] = useState<number | null>(null);
  const [strikePath, setStrikePath] = useState<{
    id: number;
    d: string;
  } | null>(null);
  const [explainConcept, setExplainConcept] =
    useState<ExplainConceptInput | null>(null);

  const comboBadgeRef = useRef<HTMLDivElement | null>(null);
  const questionCardRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearAutoAdvanceTimer() {
    if (autoAdvanceTimerRef.current !== null) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => clearAutoAdvanceTimer();
  }, []);

  useEffect(() => {
    quizzesApi
      .get(id)
      .then(({ quiz: data }) => {
        setQuiz(data);
        setAnswers((prev) =>
          prev.length === data.questions.length ? prev : data.questions.map(() => "")
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load quiz"));
  }, [id]);

  const total = quiz?.questions.length ?? 0;

  const answeredCount = useMemo(
    () => answers.filter((a) => isQuizQuestionAnswered(a)).length,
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

  const combo = useMemo(
    () => evaluateQuizComboSequence(checkedSequence),
    [checkedSequence]
  );

  function goToQuestion(nextIndex: number) {
    if (!quiz || nextIndex < 0 || nextIndex >= quiz.questions.length) return;
    clearAutoAdvanceTimer();
    setSlideDirection(nextIndex >= currentIndex ? 1 : -1);
    setCurrentIndex(nextIndex);
    setSheetDismissedFor(null);
    setError("");
  }

  function setAnswer(index: number, value: string) {
    if (checkedResults[index]) return;
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setError("");
  }

  function checkQuestionAnswer(
    q: QuizQuestion,
    index: number,
    rawValue: string,
    sourceEl?: HTMLElement | null
  ) {
    if (checkedResults[index] || !q.answer?.trim()) return;

    const graded = gradeQuizAnswer(
      {
        type: (q.type as QuizQuestionType) || "short",
        answer: q.answer,
        matchPairs: q.matchPairs,
      },
      rawValue
    );
    const explanation = graded.correct
      ? (q.explanation || "").trim()
      : buildMistakeExplanationSummary({
          prompt: q.prompt,
          userAnswer: rawValue,
          expectedAnswer: q.answer,
          explanation: q.explanation,
          points: graded.points,
        });

    const stepResult: QuestionResult = {
      index,
      correct: graded.correct,
      points: graded.points,
      expected: q.answer,
      explanation,
    };

    const nextSeq = [...checkedSequence, graded.correct];
    const nextCombo = evaluateQuizComboSequence(nextSeq);

    setCheckedResults((prev) => ({ ...prev, [index]: stepResult }));
    setCheckedSequence(nextSeq);
    setComboFlashKey((k) => k + 1);
    setSheetDismissedFor(null);

    if (nextCombo.isMilestone && !prefersReduced && typeof window !== "undefined") {
      // Measure anchor coordinates after the streak badge/sheet state settles
      window.requestAnimationFrame(() => {
        const badgeRect = comboBadgeRef.current?.getBoundingClientRect();
        const cardRect =
          sourceEl?.getBoundingClientRect() ||
          questionCardRef.current?.getBoundingClientRect();
        const footRect = footerRef.current?.getBoundingClientRect();
        if (cardRect && footRect) {
          const p1 = badgeRect
            ? {
                x: badgeRect.left + badgeRect.width / 2,
                y: badgeRect.bottom,
              }
            : {
                x: cardRect.left + cardRect.width / 2,
                y: Math.max(40, cardRect.top - 28),
              };
          const p2 = {
            x: cardRect.left + cardRect.width / 2,
            y: cardRect.top + cardRect.height / 2,
          };
          const p3 = {
            x: footRect.left + footRect.width / 2,
            y: footRect.top + 18,
          };
          setStrikePath({
            id: Date.now(),
            d: buildStrikePath(p1, p2, p3),
          });
        }
      });
    }
  }

  function handleOptionSelectAndMaybeSwipe(
    q: QuizQuestion,
    index: number,
    value: string,
    el?: HTMLElement | null
  ) {
    if (checkedResults[index]) return;
    setAnswer(index, value);
    clearAutoAdvanceTimer();

    if (q.answer?.trim()) {
      checkQuestionAnswer(q, index, value, el);
      return;
    }

    if (canAutoAdvanceFromIndex(index, total, q.type)) {
      autoAdvanceTimerRef.current = setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        setSlideDirection(1);
        setCurrentIndex((curr) =>
          curr === index && curr + 1 < total ? curr + 1 : curr
        );
      }, QUIZ_AUTO_ADVANCE_DELAY_MS);
    }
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

  function renderSingleQuestionInput(q: QuizQuestion, index: number) {
    const checked = checkedResults[index];
    if (q.type === "mcq" && q.options?.length) {
      return (
        <SingleStageOptionGroup
          options={q.options.map((o) => ({ label: o, value: o }))}
          value={answers[index] ?? ""}
          locked={Boolean(checked)}
          checkedCorrect={checked?.correct}
          correctValue={checked?.expected ?? q.answer}
          onSelect={(v, el) => handleOptionSelectAndMaybeSwipe(q, index, v, el)}
        />
      );
    }
    if (q.type === "true_false") {
      return (
        <SingleStageOptionGroup
          options={[
            { label: "True", value: "True" },
            { label: "False", value: "False" },
          ]}
          value={answers[index] ?? ""}
          locked={Boolean(checked)}
          checkedCorrect={checked?.correct}
          correctValue={checked?.expected ?? q.answer}
          onSelect={(v, el) => handleOptionSelectAndMaybeSwipe(q, index, v, el)}
        />
      );
    }
    if (q.type === "match" && q.matchPairs?.length) {
      const rightOptions = [...q.matchPairs.map((p) => p.right)].sort((a, b) =>
        a.localeCompare(b)
      );
      return (
        <div className="mt-5 space-y-2.5">
          {q.matchPairs.map((pair) => {
            const key = `${index}:${pair.left}`;
            return (
              <div
                key={pair.left}
                className="grid min-w-0 items-center gap-2 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3 sm:grid-cols-2"
              >
                <span className="min-w-0 break-words text-xs font-semibold text-foreground sm:text-sm">
                  {pair.left}
                </span>
                <select
                  aria-label={`Match for ${pair.left}`}
                  disabled={Boolean(checked)}
                  value={matchSelections[key] || ""}
                  onChange={(e) =>
                    handleMatchSelect(index, pair.left, e.target.value, q.matchPairs!)
                  }
                  className="h-11 w-full min-w-0 max-w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base font-medium text-foreground disabled:opacity-75 sm:h-10 sm:text-xs"
                >
                  <option value="">Choose match…</option>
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
        <div className="mt-5">
          <Input
            data-testid="quiz-fill-blank-input"
            disabled={Boolean(checked)}
            className="h-12 rounded-2xl px-4 text-base"
            placeholder="Type the missing word or phrase…"
            value={answers[index] ?? ""}
            onChange={(e) => setAnswer(index, e.target.value)}
          />
        </div>
      );
    }
    return (
      <div className="mt-5">
        <Textarea
          data-testid="quiz-written-textarea"
          disabled={Boolean(checked)}
          className="min-h-[120px] rounded-2xl p-3.5 text-base leading-relaxed"
          placeholder="Write your response clearly, then click Check answer…"
          value={answers[index] ?? ""}
          onChange={(e) => setAnswer(index, e.target.value)}
        />
      </div>
    );
  }

  function renderReview(
    q: QuizQuestion,
    index: number,
    result: QuestionResult | undefined
  ) {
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
      <AnswerReviewBlock
        userAnswer={userAnswer}
        correctAnswer={expected}
        status={status}
      />
    );
  }

  function retakeSameQuiz() {
    if (!quiz) return;
    clearAutoAdvanceTimer();
    setAnswers(quiz.questions.map(() => ""));
    setMatchSelections({});
    setCheckedResults({});
    setCheckedSequence([]);
    setComboFlashKey(0);
    setSheetDismissedFor(null);
    setStrikePath(null);
    setCurrentIndex(0);
    setSlideDirection(1);
    setScore(null);
    setResults(null);
    setShowPerformanceOverlay(false);
    setError("");
  }

  async function tryAgainWithNewQuestions() {
    if (!quiz) return;
    clearAutoAdvanceTimer();
    setRetrying(true);
    setError("");
    try {
      const { quiz: next } = await quizzesApi.regenerate(id);
      setQuiz(next);
      setAnswers(next.questions.map(() => ""));
      setMatchSelections({});
      setCheckedResults({});
      setCheckedSequence([]);
      setComboFlashKey(0);
      setSheetDismissedFor(null);
      setStrikePath(null);
      setCurrentIndex(0);
      setSlideDirection(1);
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
    clearAutoAdvanceTimer();
    const firstMissing = findFirstUnansweredQuestionIndex(answers);
    if (firstMissing !== -1) {
      const remaining = quiz.questions.length - answeredCount;
      setSlideDirection(firstMissing >= currentIndex ? 1 : -1);
      setCurrentIndex(firstMissing);
      setError(
        `Please answer Question ${firstMissing + 1} (${remaining} question${
          remaining === 1 ? "" : "s"
        } remaining).`
      );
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
        <DetailPanelSkeleton />
      </PageShell>
    );
  }

  const isReview = score !== null && results !== null;
  const activeQuestion = quiz?.questions[currentIndex] || null;
  const activeChecked = checkedResults[currentIndex] ?? null;
  const activeHasAnswer = isQuizQuestionAnswered(answers[currentIndex]);
  const isLastQuestion = total > 0 && currentIndex === total - 1;
  const allAnswered = total > 0 && answeredCount === total;
  const showAnswerSheet =
    !isReview && Boolean(activeChecked) && sheetDismissedFor !== currentIndex;

  return (
    <PageShell scrollBody={false} inset>
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-[var(--panel-divider)] pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                href="/quizzes"
                prefetch={false}
                className="mb-0.5 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-muted transition hover:text-foreground sm:mb-1 sm:min-h-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quizzes
              </Link>
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:whitespace-normal sm:text-xl">
                {quiz?.title || "Quiz"}
              </h1>
              <p className="mt-0.5 hidden font-mono text-xs tabular-nums text-muted md:block">
                {isReview
                  ? `Review · ${correctCount} of ${total} fully correct`
                  : `Question ${Math.min(currentIndex + 1, total)} of ${total} · ${answeredCount}/${total} answered`}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
              {!isReview && combo.currentStreak >= 2 ? (
                <div ref={comboBadgeRef}>
                  <AnimatePresence mode="popLayout">
                    <motion.div
                      key={`combo-${comboFlashKey}-${combo.currentStreak}`}
                      data-testid="quiz-combo-badge"
                      initial={
                        prefersReduced
                          ? { opacity: 1 }
                          : { opacity: 0, scale: 0.85, y: -4 }
                      }
                      animate={
                        prefersReduced
                          ? { opacity: 1, scale: 1, y: 0 }
                          : {
                              opacity: 1,
                              scale: combo.isMilestone
                                ? [0.88, 1.12, 1]
                                : [0.92, 1.05, 1],
                              y: 0,
                            }
                      }
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 22,
                      }}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wide tabular-nums sm:px-3 sm:text-xs",
                        combo.currentStreak >= 5
                          ? "border-amber-400/55 bg-amber-500/15 text-amber-700 dark:text-amber-300 md:shadow-[0_0_16px_rgba(245,158,11,0.22)]"
                          : "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      <Zap className="h-3 w-3 shrink-0 fill-current sm:h-3.5 sm:w-3.5" />
                      <span>{combo.label}</span>
                    </motion.div>
                  </AnimatePresence>
                </div>
              ) : null}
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
                  <div className="hidden text-left leading-tight sm:block">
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
                  aria-label="Delete quiz"
                  data-testid="delete-quiz-detail-button"
                  onClick={() => setDeleteOpen(true)}
                  className="min-h-11 px-3 text-red-600 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 sm:min-h-8 dark:text-red-400 dark:hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </Button>
              ) : null}
            </div>
          </div>

          {total > 0 && !isReview ? (
            <div className="mt-2.5 space-y-2">
              <StudyMomentumMeter
                testId="quiz-momentum-meter"
                current={answeredCount}
                total={total}
                streak={combo.currentStreak}
                hideComboBadge
                xpEarned={
                  Object.values(checkedResults).filter((r) => r.correct).length * 10 +
                  answeredCount * 5
                }
                trailingLabel={`${answeredCount}/${total} answered`}
              />
              <div
                aria-label="Jump between questions"
                className="scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {quiz?.questions.map((_, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isDone = isQuizQuestionAnswered(answers[idx]);
                  const checkedStep = checkedResults[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      aria-label={`Go to question ${idx + 1}`}
                      aria-current={isCurrent ? "step" : undefined}
                      className={cn(
                        "flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border px-2 font-mono text-xs font-semibold tabular-nums transition sm:h-8 sm:min-w-8 sm:rounded-lg",
                        isCurrent
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : checkedStep
                            ? checkedStep.correct
                              ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                            : isDone
                              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "border-[var(--panel-border)] bg-transparent text-muted hover:text-foreground"
                      )}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {isReview ? (
            <p className="mt-2 text-xs text-muted">
              Green marks the correct answer. Review every question below or inspect missed concepts with the AI Tutor.
            </p>
          ) : null}
        </header>

        {error ? (
          <div className="mt-2.5 shrink-0 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 sm:text-sm dark:text-amber-300">
            {error}
          </div>
        ) : null}

        {isReview ? (
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto py-3">
            <div className="space-y-3">
              {(() => {
                const quizXp = computeQuizSessionXp({
                  correctCount,
                  totalQuestions: total,
                  score,
                  bestStreak: combo.bestStreak,
                });
                return (
                  <div className="space-y-3">
                    <SessionXpRecapStrip
                      testId="quiz-xp-recap"
                      title={quizXp.tierLabel}
                      totalXp={quizXp.totalXp}
                      bestStreak={combo.bestStreak}
                      breakdown={[
                        { id: "base", label: "Questions", xp: quizXp.baseXp },
                        { id: "accuracy", label: "Accuracy", xp: quizXp.accuracyBonusXp },
                        { id: "streak", label: "Streak bonus", xp: quizXp.streakBonusXp },
                      ]}
                    />
                    <MilestoneShareCard
                      testId="quiz-milestone-share"
                      sessionTitle={quiz?.title || "Quiz Review"}
                      xpEarned={quizXp.totalXp}
                      bestCombo={combo.bestStreak}
                      accuracyPercent={score}
                      nextActionLabel={
                        missedItems.length > 0
                          ? `Retest ${missedItems.length} Missed`
                          : "Drill Flashcards Next"
                      }
                      onNextAction={
                        missedItems.length > 0 ? () => void startPracticeDrill() : undefined
                      }
                      nextActionHref={
                        missedItems.length > 0 ? undefined : "/flashcards?mode=due"
                      }
                      secondaryActionLabel={
                        missedItems.length > 0 ? "Flashcards Due" : "Try New Questions"
                      }
                      secondaryActionHref={
                        missedItems.length > 0 ? "/flashcards?mode=due" : "/quizzes"
                      }
                    />
                  </div>
                );
              })()}
              {quiz?.questions.map((q, i) => {
                const result = results?.find((r) => r.index === i);
                const status = resultStatus(result);
                const borderAccent =
                  status === "correct"
                    ? "ring-1 ring-emerald-500/30"
                    : status === "partial"
                      ? "ring-1 ring-amber-500/30"
                      : "ring-1 ring-amber-500/35";

                return (
                  <GlassCard key={`${q.prompt}-${i}`} className={borderAccent}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs font-medium text-muted md:font-mono md:text-[11px] md:uppercase md:tracking-[0.1em]">
                        Question {i + 1} · {formatQuestionTypeLabel(q.type)}
                      </p>
                      <QuestionStatusBadge status={status} />
                    </div>
                    <p className="mt-1.5 break-words text-sm font-medium leading-relaxed text-foreground sm:text-[15px]">
                      {q.prompt}
                    </p>
                    {renderReview(q, i, result)}
                    {(() => {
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
                    })()}
                    {result ? (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-xs tabular-nums text-muted">
                          Points earned: {result.points} / 100
                        </p>
                        {status !== "correct" && quiz ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              data-testid={`quiz-review-tell-me-more-${i}`}
                              onClick={() =>
                                setExplainConcept({
                                  mode: "quiz",
                                  prompt: q.prompt,
                                  userAnswer: answers[i] ?? "",
                                  expectedAnswer: result.expected ?? q.answer,
                                  explanation: result.explanation || q.explanation,
                                  sourceTitle: quiz.title,
                                })
                              }
                              className="h-9 gap-1.5 px-3 text-xs sm:h-8"
                            >
                              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                              Tell Me More
                            </Button>
                            <Button
                              asChild
                              size="sm"
                              variant="secondary"
                              className="h-9 gap-1.5 px-3 text-xs sm:h-8"
                            >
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
                                Full AI Tutor
                              </Link>
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </GlassCard>
                );
              })}
            </div>
          </div>
        ) : (
          <div
            data-testid="quiz-single-question-stage"
            className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto py-3 sm:py-4"
          >
            {activeQuestion ? (
              <div className="mx-auto my-auto w-full max-w-2xl">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    ref={questionCardRef}
                    key={`${currentIndex}-${activeQuestion.prompt}`}
                    initial={
                      prefersReduced
                        ? { opacity: 1 }
                        : { opacity: 0, x: slideDirection * 28 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 1 }
                        : { opacity: 0, x: slideDirection * -28 }
                    }
                    transition={{
                      duration: prefersReduced ? 0 : 0.2,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <GlassCard className="p-4 sm:p-7">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span className="font-mono font-semibold tabular-nums text-[var(--primary)]">
                          Question {currentIndex + 1} of {total}
                        </span>
                        <span>{formatQuestionTypeLabel(activeQuestion.type)}</span>
                      </div>

                      <h2 className="mt-2.5 break-words text-base font-semibold leading-relaxed text-foreground sm:mt-3 sm:text-xl">
                        {activeQuestion.prompt}
                      </h2>

                      {renderSingleQuestionInput(activeQuestion, currentIndex)}

                      <p className="mt-4 text-xs text-muted sm:mt-5">
                        {activeChecked
                          ? "Answer checked — review the feedback below and continue."
                          : shouldAutoAdvanceQuestionType(activeQuestion.type)
                            ? "Tap an option to check your answer immediately."
                            : "Complete your response, then click Check answer below."}
                      </p>
                    </GlassCard>
                  </motion.div>
                </AnimatePresence>
              </div>
            ) : null}
          </div>
        )}

        <footer
          ref={footerRef}
          className="relative shrink-0 border-t border-[var(--panel-divider)] bg-[var(--surface)]/90 pb-1.5 pt-2.5 backdrop-blur-xl sm:pb-[max(0.35rem,env(safe-area-inset-bottom))] sm:pt-3"
        >
          {isReview ? (
            <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              {missedItems.length > 0 || score < 70 ? (
                <Button
                  size="sm"
                  className="col-span-2 h-11 w-full sm:col-span-1 sm:h-9 sm:w-auto"
                  data-testid="quiz-retest-missed-button"
                  disabled={practicingDrill || retrying}
                  onClick={() => void startPracticeDrill()}
                >
                  {practicingDrill ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Building retest…
                    </>
                  ) : missedItems.length > 0 ? (
                    <>
                      <Target className="h-3.5 w-3.5" />
                      <span className="sm:hidden">
                        Retest missed ({missedItems.length})
                      </span>
                      <span className="hidden sm:inline">
                        Retest Missed Questions ({missedItems.length})
                      </span>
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
                className="h-11 w-full sm:h-9 sm:w-auto"
                variant={score < 70 ? "outline" : "default"}
                data-testid="quiz-retake-button"
                onClick={retakeSameQuiz}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="sm:hidden">Retake</span>
                <span className="hidden sm:inline">Retake quiz</span>
              </Button>
              <Button
                size="sm"
                className="inline-flex h-11 w-full sm:h-9 sm:w-auto"
                variant="outline"
                onClick={() => setShowPerformanceOverlay(true)}
              >
                <Trophy className="h-3.5 w-3.5" />
                View performance
              </Button>
              <Button
                size="sm"
                className="h-11 w-full sm:h-9 sm:w-auto"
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
                className="col-span-2 h-11 w-full sm:col-span-1 sm:ml-auto sm:h-9 sm:w-auto"
                variant="secondary"
                onClick={() => router.push("/quizzes")}
              >
                Back to quizzes
              </Button>
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {showAnswerSheet && activeChecked ? (
                <motion.div
                  key={`sheet-${currentIndex}`}
                  data-testid="quiz-answer-sheet"
                  aria-live="polite"
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 380, damping: 32 }
                  }
                  className={cn(
                    "mx-auto w-full max-w-2xl rounded-2xl border p-3.5 shadow-lg sm:p-4",
                    activeChecked.correct
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-amber-500/45 bg-amber-500/10"
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {activeChecked.correct ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            {combo.isMilestone
                              ? `${combo.milestoneCount} in a row · Milestone!`
                              : combo.currentStreak >= 2
                                ? `Correct · ${combo.currentStreak} in a row`
                                : "Correct answer"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-300">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {activeChecked.points >= 45
                              ? "Partial credit · Review note"
                              : "Review the correct answer"}
                          </span>
                        )}
                      </div>
                      {!activeChecked.correct ? (
                        <p className="break-words text-xs text-foreground">
                          <span className="font-semibold">Correct answer: </span>
                          {activeChecked.expected}
                        </p>
                      ) : null}
                      {activeChecked.explanation ? (
                        <p className="line-clamp-3 break-words text-xs leading-relaxed text-muted">
                          {activeChecked.explanation}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {!activeChecked.correct && activeQuestion ? (
                        <Button
                          type="button"
                          variant="outline"
                          data-testid="quiz-tell-me-more-button"
                          onClick={() => {
                            clearAutoAdvanceTimer();
                            setExplainConcept({
                              mode: "quiz",
                              prompt: activeQuestion.prompt,
                              userAnswer: answers[currentIndex] ?? "",
                              expectedAnswer:
                                activeChecked.expected ?? activeQuestion.answer,
                              explanation:
                                activeChecked.explanation || activeQuestion.explanation,
                              sourceTitle: quiz?.title,
                            });
                          }}
                          className="min-h-11 flex-1 rounded-xl border-amber-500/40 px-3.5 text-xs font-semibold sm:min-h-10 sm:flex-none"
                        >
                          <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                          Tell Me More
                        </Button>
                      ) : null}
                      {!isLastQuestion ? (
                        <Button
                          type="button"
                          data-testid="quiz-continue-button"
                          onClick={() => goToQuestion(currentIndex + 1)}
                          className={cn(
                            "min-h-11 rounded-xl px-5 text-sm font-semibold sm:min-h-10 sm:w-auto",
                            !activeChecked.correct ? "flex-1 sm:flex-none" : "w-full",
                            activeChecked.correct
                              ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                              : ""
                          )}
                        >
                          Continue
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      ) : allAnswered ? (
                        <Button
                          type="button"
                          data-testid="quiz-submit-button"
                          disabled={submitting || !quiz}
                          onClick={() => void submit()}
                          className={cn(
                            "min-h-11 rounded-xl px-5 text-sm font-semibold sm:min-h-10 sm:w-auto",
                            !activeChecked.correct ? "flex-1 sm:flex-none" : "w-full",
                            activeChecked.correct
                              ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                              : ""
                          )}
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Submitting…
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              Submit quiz
                            </>
                          )}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          data-testid="quiz-continue-button"
                          onClick={() => {
                            const missing = findFirstUnansweredQuestionIndex(answers);
                            if (missing !== -1) {
                              goToQuestion(missing);
                            } else {
                              setSheetDismissedFor(currentIndex);
                            }
                          }}
                          className="min-h-11 w-full rounded-xl px-5 text-sm font-semibold sm:min-h-10 sm:w-auto"
                        >
                          Finish unanswered
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div
                  key="footer-controls"
                  className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2.5"
                >
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="quiz-prev-button"
                    disabled={currentIndex === 0 || submitting}
                    onClick={() => goToQuestion(currentIndex - 1)}
                    className="min-h-12 shrink-0 rounded-2xl px-4 text-sm font-semibold sm:min-h-10"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  {activeQuestion &&
                  !activeChecked &&
                  activeHasAnswer &&
                  activeQuestion.answer?.trim() &&
                  !shouldAutoAdvanceQuestionType(activeQuestion.type) ? (
                    <Button
                      type="button"
                      data-testid="quiz-check-button"
                      onClick={(e) =>
                        checkQuestionAnswer(
                          activeQuestion,
                          currentIndex,
                          answers[currentIndex] ?? "",
                          e.currentTarget
                        )
                      }
                      className="min-h-12 flex-1 rounded-2xl px-5 text-sm font-semibold sm:min-h-10 sm:flex-none"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Check answer
                    </Button>
                  ) : !isLastQuestion ? (
                    <Button
                      type="button"
                      data-testid="quiz-next-button"
                      onClick={() => goToQuestion(currentIndex + 1)}
                      className="min-h-12 flex-1 rounded-2xl px-5 text-sm font-semibold sm:min-h-10 sm:flex-none"
                    >
                      Next question
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : null}

                  {isLastQuestion || allAnswered ? (
                    <Button
                      type="button"
                      data-testid="quiz-submit-button"
                      className={cn(
                        "min-h-12 rounded-2xl px-5 text-sm font-semibold sm:min-h-10",
                        isLastQuestion ? "flex-1 sm:flex-none" : "shrink-0"
                      )}
                      onClick={() => void submit()}
                      disabled={submitting || !quiz}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Submitting…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Submit quiz
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>
              )}
            </AnimatePresence>
          )}
        </footer>
      </div>

      {/* Refined 5-in-a-row strike-through energy path connecting badge -> answer -> footer */}
      <AnimatePresence>
        {strikePath && !prefersReduced ? (
          <motion.svg
            key={strikePath.id}
            aria-hidden="true"
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            onAnimationComplete={() => setStrikePath(null)}
            className="pointer-events-none fixed inset-0 z-[90] h-full w-full"
          >
            <motion.path
              d={strikePath.d}
              fill="none"
              stroke="rgba(245, 158, 11, 0.35)"
              strokeWidth={8}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.38, ease: "easeOut" }}
            />
            <motion.path
              d={strikePath.d}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.36, ease: "easeOut" }}
            />
          </motion.svg>
        ) : null}
      </AnimatePresence>

      {quiz && score !== null && results ? (
        <QuizPerformanceOverlay
          open={showPerformanceOverlay}
          quizTitle={quiz.title}
          score={score}
          results={results}
          bestStreak={combo.bestStreak}
          takenAt={quiz.attempts?.[quiz.attempts.length - 1]?.takenAt}
          onReviewAnswers={() => setShowPerformanceOverlay(false)}
          onRetake={retakeSameQuiz}
          onClose={() => setShowPerformanceOverlay(false)}
        />
      ) : null}

      <ExplainBottomSheet
        open={Boolean(explainConcept)}
        concept={explainConcept}
        workspaceId={quiz?.workspaceId}
        continueLabel={
          !isReview && !isLastQuestion ? "Got it — next question" : "Got it"
        }
        onContinue={() => {
          if (!isReview && !isLastQuestion) {
            goToQuestion(currentIndex + 1);
          }
        }}
        onClose={() => setExplainConcept(null)}
      />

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
