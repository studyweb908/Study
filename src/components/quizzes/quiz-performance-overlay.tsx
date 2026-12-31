"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { QuizShareModal } from "@/components/quizzes/quiz-share-modal";
import {
  CircularMilestoneRing,
  FannedRecapEmblem,
} from "@/components/ui/circular-milestone-ring";
import { TapToUnlockMasteryGem } from "@/components/ui/mastery-gem";
import { StaggeredFlipCard } from "@/components/ui/staggered-flip-card";
import {
  evaluateQuizPerformance,
  type QuizResultEntry,
} from "@/lib/quiz-performance";

type QuizPerformanceOverlayProps = {
  open: boolean;
  quizTitle: string;
  score: number;
  results: QuizResultEntry[];
  bestStreak?: number;
  takenAt?: string | Date | null;
  onReviewAnswers: () => void;
  onRetake: () => void;
  onClose: () => void;
};

const CONFETTI_COLORS = [
  "#10b981",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#38bdf8",
  "#a855f7",
];

export function QuizPerformanceOverlay({
  open,
  quizTitle,
  score,
  results,
  bestStreak,
  takenAt,
  onReviewAnswers,
  onRetake,
  onClose,
}: QuizPerformanceOverlayProps) {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [displayScore, setDisplayScore] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  const summary = useMemo(
    () => evaluateQuizPerformance(score, results),
    [score, results]
  );

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, idx) => {
        const angle = (idx / 28) * Math.PI * 2;
        const distance = 120 + (idx % 5) * 48;
        return {
          id: idx,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 40,
          rotate: (idx % 2 === 0 ? 1 : -1) * (120 + (idx % 4) * 60),
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          delay: (idx % 7) * 0.04,
          size: idx % 3 === 0 ? 10 : 7,
        };
      }),
    []
  );

  useEffect(() => {
    if (!open) {
      setShareOpen(false);
      return;
    }

    if (prefersReduced) {
      setDisplayScore(summary.score);
      return;
    }

    let rafId = 0;
    const duration = 680;
    const start = performance.now();
    const target = summary.score;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayScore(Math.round(target * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, summary.score, prefersReduced]);

  useEffect(() => {
    if (!open || shareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, shareOpen, onClose]);

  if (typeof document === "undefined") return null;

  const recapStatItems = [
    {
      id: "correct",
      label: "Correct",
      value: summary.correctCount,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
      tint: "text-emerald-300",
      insight: "Locked into memory — solid recall on these items.",
    },
    {
      id: "partial",
      label: "Partial",
      value: summary.partialCount,
      icon: <Target className="h-4 w-4 text-amber-400" />,
      tint: "text-amber-300",
      insight: "Almost full credit — tighten one key phrase.",
    },
    {
      id: "review",
      label: "Needs review",
      value: summary.incorrectCount,
      icon: <XCircle className="h-4 w-4 text-rose-400" />,
      tint: "text-rose-300",
      insight: "Open Review Answers to inspect explanations.",
    },
    {
      id: "questions",
      label: "Questions",
      value: summary.totalQuestions,
      icon: <ClipboardCheck className="h-4 w-4 text-sky-400" />,
      tint: "text-sky-300",
      insight: "Full attempt recorded to your progress trend.",
    },
    {
      id: "streak",
      label: bestStreak && bestStreak >= 2 ? "Best streak" : "Accuracy",
      value:
        bestStreak && bestStreak >= 2 ? `${bestStreak}x` : `${summary.score}%`,
      icon:
        bestStreak && bestStreak >= 2 ? (
          <Zap className="h-4 w-4 text-amber-300" />
        ) : (
          <TrendingUp className="h-4 w-4 text-indigo-300" />
        ),
      tint: "text-indigo-200",
      insight:
        bestStreak && bestStreak >= 2
          ? "Consecutive right answers boost recall speed."
          : "Rolling percentage across all graded items.",
    },
    {
      id: "mastery",
      label: "Standing",
      value:
        summary.tier === "mastery"
          ? "Mastery"
          : summary.tier === "strong"
            ? "Strong"
            : summary.tier === "progressing"
              ? "Steady"
              : "Practice",
      icon: <Flame className="h-4 w-4 text-orange-300" />,
      tint: "text-slate-300",
      insight: "Crack the gem above to unlock this run's crystal.",
    },
  ];

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="quiz-performance-overlay"
          data-testid="quiz-performance-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Quiz performance summary"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-slate-950/50 p-0 backdrop-blur-xs md:items-center md:bg-slate-950/90 md:p-4 md:backdrop-blur-xl"
        >
          {/* Clean, non-AI-slop Mobile Result Sheet (< md) matching light/dark app surfaces */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="w-full rounded-t-3xl border-t border-[var(--panel-border)] bg-[var(--surface-solid)] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-foreground shadow-2xl md:hidden"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--panel-border)]" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    summary.score >= 70
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-[var(--primary-soft)] text-[var(--primary)]"
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">Quiz complete</p>
                  <p className="line-clamp-2 break-words text-sm font-bold text-foreground">
                    {quizTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="quiz-overlay-close-mobile"
                onClick={onClose}
                aria-label="Close performance summary"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5 text-center">
              <p
                data-testid="quiz-performance-score-mobile"
                className="font-mono text-5xl font-extrabold tracking-tight tabular-nums text-foreground"
              >
                {displayScore}%
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {summary.headline}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {summary.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-3 divide-x divide-[var(--panel-divider)] rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] py-3 text-center">
              <div>
                <p className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {summary.correctCount}/{summary.totalQuestions}
                </p>
                <p className="text-[11px] text-muted">Correct</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold tabular-nums text-foreground">
                  {summary.incorrectCount + summary.partialCount}
                </p>
                <p className="text-[11px] text-muted">To review</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold tabular-nums text-foreground">
                  {bestStreak && bestStreak >= 2 ? `${bestStreak}x` : "—"}
                </p>
                <p className="text-[11px] text-muted">Best combo</p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                data-testid="quiz-overlay-review-mobile"
                onClick={onReviewAnswers}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition active:scale-[0.99]"
              >
                <ClipboardCheck className="h-4 w-4" />
                Review answers
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRetake}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </div>
          </motion.div>

          {/* Desktop Celebration Experience (preserved cleanly >= md) */}
          <div className="hidden w-full items-center justify-center md:flex">
            {/* Ambient radial glow */}
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1.1, opacity: 0.4 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="pointer-events-none absolute h-[420px] w-[420px] rounded-full blur-[110px]"
              style={{ backgroundColor: summary.ringColor }}
            />

            {/* Celebration confetti burst for strong/mastery scores */}
            {summary.showConfetti && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                {confettiPieces.map((piece) => (
                  <motion.span
                    key={piece.id}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                    animate={{
                      x: piece.x,
                      y: piece.y + 160,
                      scale: [0, 1.2, 0.9],
                      opacity: [1, 1, 0],
                      rotate: piece.rotate,
                    }}
                    transition={{
                      duration: 1.4,
                      delay: piece.delay,
                      ease: "easeOut",
                    }}
                    className="absolute rounded-sm"
                    style={{
                      width: piece.size,
                      height: piece.size * 0.65,
                      backgroundColor: piece.color,
                    }}
                  />
                ))}
              </div>
            )}

            <motion.div
              ref={cardRef}
              initial={{ opacity: 0, y: 28, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="relative my-auto w-full max-w-2xl rounded-3xl border border-white/15 bg-slate-900/95 p-5 text-white shadow-2xl sm:p-8"
            >
              <button
                type="button"
                data-testid="quiz-overlay-close"
                onClick={onClose}
                aria-label="Close performance summary"
                className="absolute right-3.5 top-3.5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white sm:right-4 sm:top-4 sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex flex-col items-center text-center">
                <FannedRecapEmblem surface="dark" className="mb-1">
                  <motion.span
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold tracking-wide shadow-sm ${summary.accentBg} ${summary.accentText}`}
                  >
                    {summary.tier === "mastery" ? (
                      <Award className="h-3.5 w-3.5" />
                    ) : summary.tier === "strong" ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : summary.tier === "progressing" ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <Target className="h-3.5 w-3.5" />
                    )}
                    {summary.badge}
                  </motion.span>
                </FannedRecapEmblem>

                <p className="mt-2 max-w-md px-6 line-clamp-2 break-words text-xs font-medium text-slate-400">
                  {quizTitle}
                </p>

                {/* Ring + Tap-to-Unlock Mastery Gem showcase */}
                <div className="my-5 grid w-full max-w-lg grid-cols-1 items-center gap-5 sm:grid-cols-2 sm:gap-6">
                  <div className="flex justify-center">
                    <CircularMilestoneRing
                      value={summary.score}
                      displayValue={displayScore}
                      centerLabel={`${summary.correctCount} / ${summary.totalQuestions} correct`}
                      ringColor={summary.ringColor}
                      thresholds={[50, 75, 90]}
                      size="md"
                      surface="dark"
                      scoreTestId="quiz-performance-score"
                    />
                  </div>
                  <div className="flex justify-center border-t border-white/10 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                    <TapToUnlockMasteryGem
                      score={summary.score}
                      size="md"
                      surface="dark"
                      allowReplay={false}
                      testId="quiz-overlay-mastery-gem"
                    />
                  </div>
                </div>

                <motion.h2
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 }}
                  className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
                >
                  {summary.headline}
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-300"
                >
                  {summary.subtitle}
                </motion.p>

                {/* Staggered 3D Flip-Card Recap Grid */}
                <div className="mt-6 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                  {recapStatItems.map((item, idx) => (
                    <StaggeredFlipCard
                      key={item.id}
                      index={idx}
                      cascadeKey={open ? 1 : 0}
                      stepDelaySec={0.075}
                      baseDelaySec={0.14}
                      surface="dark"
                      testId={`quiz-recap-flip-${item.id}`}
                      ariaLabel={`${item.label}: ${item.value}`}
                      className="min-h-[96px]"
                      faceClassName="p-3"
                      front={
                        <div className="flex h-full flex-col items-center justify-center text-center">
                          <div>{item.icon}</div>
                          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
                            {item.value}
                          </p>
                          <p className={`text-[11px] font-medium leading-tight ${item.tint}`}>
                            {item.label}
                          </p>
                        </div>
                      }
                      back={
                        <div className="flex h-full flex-col items-center justify-center text-center">
                          <p className={`text-[11px] font-semibold ${item.tint}`}>
                            {item.label}
                          </p>
                          <p className="mt-1 text-[11px] leading-snug text-slate-200">
                            {item.insight}
                          </p>
                        </div>
                      }
                    />
                  ))}
                </div>

                <p className="mt-2.5 text-[11px] text-slate-400">
                  Tap any card to flip for quick context
                </p>

                {/* Actions */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.16, duration: 0.2 }}
                  className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:mt-6 sm:grid-cols-3 sm:gap-3"
                >
                  <button
                    type="button"
                    data-testid="quiz-overlay-review"
                    onClick={onReviewAnswers}
                    className="inline-flex min-h-12 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-white px-3 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100"
                  >
                    <ClipboardCheck className="h-4 w-4 shrink-0" />
                    Review Answers
                  </button>
                  <button
                    type="button"
                    data-testid="quiz-overlay-share"
                    onClick={() => setShareOpen(true)}
                    className="inline-flex min-h-12 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-sky-400/35 bg-sky-500/15 px-3 py-3 text-sm font-semibold text-sky-100 transition hover:bg-sky-500/25"
                  >
                    <Share2 className="h-4 w-4 shrink-0" />
                    Share Result
                  </button>
                  <button
                    type="button"
                    data-testid="quiz-overlay-retake"
                    onClick={onRetake}
                    className="inline-flex min-h-12 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-white/20 bg-white/10 px-3 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    Retake Quiz
                  </button>
                </motion.div>
              </div>
            </motion.div>
          </div>

          <QuizShareModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            quizTitle={quizTitle}
            score={summary.score}
            correctCount={summary.correctCount}
            totalQuestions={summary.totalQuestions}
            partialCount={summary.partialCount}
            badge={summary.badge}
            tier={summary.tier}
            takenAt={takenAt}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

