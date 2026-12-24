"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Link2,
  Mail,
  MessageCircle,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import {
  buildQuizShareSummary,
  evaluateQuizPerformance,
  type QuizResultEntry,
} from "@/lib/quiz-performance";

type QuizPerformanceOverlayProps = {
  open: boolean;
  quizTitle: string;
  score: number;
  results: QuizResultEntry[];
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

const RING_RADIUS = 72;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function QuizPerformanceOverlay({
  open,
  quizTitle,
  score,
  results,
  onReviewAnswers,
  onRetake,
  onClose,
}: QuizPerformanceOverlayProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [displayScore, setDisplayScore] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<"summary" | "link" | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const [shareUrl, setShareUrl] = useState("");

  const summary = useMemo(
    () => evaluateQuizPerformance(score, results),
    [score, results]
  );

  const sharePayload = useMemo(
    () =>
      buildQuizShareSummary({
        quizTitle,
        score: summary.score,
        correctCount: summary.correctCount,
        totalQuestions: summary.totalQuestions,
        badge: summary.badge,
        shareUrl,
      }),
    [quizTitle, summary.score, summary.correctCount, summary.totalQuestions, summary.badge, shareUrl]
  );

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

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
      setCopiedState(null);
      setShareStatus("");
      return;
    }
    if (typeof window !== "undefined") {
      setShareUrl(window.location.href);
    }

    let rafId = 0;
    const duration = 450;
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
  }, [open, summary.score]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  async function triggerNativeShare() {
    if (!canNativeShare) return false;
    try {
      await navigator.share({
        title: sharePayload.title,
        text: sharePayload.text,
        ...(sharePayload.url ? { url: sharePayload.url } : {}),
      });
      setShareStatus("Shared via your device share sheet.");
      return true;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return false;
      }
      return false;
    }
  }

  async function handleShareButtonClick() {
    if (shareOpen) {
      setShareOpen(false);
      return;
    }
    setShareOpen(true);
    setShareStatus("");
    if (canNativeShare) {
      await triggerNativeShare();
    }
  }

  async function copyText(text: string, kind: "summary" | "link") {
    let copied = false;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = text;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.top = "0";
        el.style.left = "0";
        el.style.opacity = "0";
        const host = cardRef.current ?? document.body;
        host.appendChild(el);
        el.focus();
        el.select();
        el.setSelectionRange(0, text.length);
        copied = document.execCommand("copy");
        host.removeChild(el);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedState(kind);
      setShareStatus(
        kind === "link"
          ? "Quiz link copied to clipboard."
          : "Performance summary copied to clipboard."
      );
      window.setTimeout(() => {
        setCopiedState((prev) => (prev === kind ? null : prev));
      }, 2200);
    } else {
      setShareStatus("Copy failed — use one of the share apps below.");
    }
  }

  if (typeof document === "undefined") return null;

  const strokeOffset =
    RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * summary.score) / 100;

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
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/90 p-3 backdrop-blur-xl sm:items-center sm:p-4"
        >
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
            className="relative my-auto w-full max-w-xl rounded-3xl border border-white/15 bg-slate-900/95 p-5 text-white shadow-2xl sm:p-8"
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
              <motion.span
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold uppercase tracking-wider ${summary.accentBg} ${summary.accentText}`}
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

              <p className="mt-2 max-w-md truncate text-xs font-medium text-slate-400">
                {quizTitle}
              </p>

              {/* Animated SVG circular gauge */}
              <div className="relative my-5 flex h-44 w-44 items-center justify-center">
                <svg className="h-44 w-44 -rotate-90" viewBox="0 0 180 180">
                  <circle
                    cx="90"
                    cy="90"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="90"
                    cy="90"
                    r={RING_RADIUS}
                    fill="none"
                    stroke={summary.ringColor}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
                    animate={{ strokeDashoffset: strokeOffset }}
                    transition={{ duration: 0.95, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    data-testid="quiz-performance-score"
                    className="text-4xl font-extrabold tracking-tight text-white"
                  >
                    {displayScore}%
                  </span>
                  <span className="mt-0.5 text-xs font-medium text-slate-400">
                    {summary.correctCount} / {summary.totalQuestions} correct
                  </span>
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
                className="mt-2 max-w-md text-sm leading-relaxed text-slate-300"
              >
                {summary.subtitle}
              </motion.p>

              {/* Breakdown metrics */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.2 }}
                className="mt-6 grid w-full grid-cols-3 gap-2 sm:gap-3"
              >
                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-2.5 text-center sm:p-3">
                  <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                  <p className="mt-1 text-lg font-bold text-white sm:text-xl">{summary.correctCount}</p>
                  <p className="text-[11px] font-medium leading-tight text-emerald-300">Correct</p>
                </div>
                <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-2.5 text-center sm:p-3">
                  <Target className="mx-auto h-4 w-4 text-amber-400" />
                  <p className="mt-1 text-lg font-bold text-white sm:text-xl">{summary.partialCount}</p>
                  <p className="text-[11px] font-medium leading-tight text-amber-300">Partial</p>
                </div>
                <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-2.5 text-center sm:p-3">
                  <XCircle className="mx-auto h-4 w-4 text-rose-400" />
                  <p className="mt-1 text-lg font-bold text-white sm:text-xl">{summary.incorrectCount}</p>
                  <p className="text-[11px] font-medium leading-tight text-rose-300">Needs Review</p>
                </div>
              </motion.div>

              {/* Actions */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16, duration: 0.2 }}
                className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:mt-7 sm:grid-cols-3 sm:gap-3"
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
                  aria-expanded={shareOpen}
                  onClick={() => void handleShareButtonClick()}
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

              {/* Share Options Tray (Mobile & Desktop) */}
              {shareOpen ? (
                <div
                  data-testid="quiz-share-options"
                  className="mt-3 w-full rounded-2xl border border-white/15 bg-white/5 p-3.5 text-left"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-200">
                      Share your performance
                    </p>
                    {canNativeShare ? (
                      <button
                        type="button"
                        data-testid="quiz-share-native"
                        onClick={() => void triggerNativeShare()}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Device Share Sheet
                      </button>
                    ) : null}
                  </div>

                  <p className="mt-1.5 rounded-xl bg-black/25 px-3 py-2 text-xs leading-relaxed text-slate-300">
                    {sharePayload.text}
                  </p>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <button
                      type="button"
                      data-testid="quiz-share-copy-summary"
                      onClick={() => void copyText(sharePayload.clipboardText, "summary")}
                      className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      {copiedState === "summary" ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 shrink-0" />
                          Copy Score
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid="quiz-share-copy-link"
                      onClick={() =>
                        void copyText(sharePayload.url || sharePayload.text, "link")
                      }
                      className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      {copiedState === "link" ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          Link Copied
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          Copy Link
                        </>
                      )}
                    </button>

                    <a
                      href={sharePayload.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="quiz-share-whatsapp"
                      className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-400/25 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                      WhatsApp
                    </a>

                    <a
                      href={sharePayload.mailtoHref}
                      data-testid="quiz-share-email"
                      className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      Email
                    </a>
                  </div>

                  {shareStatus ? (
                    <p
                      data-testid="quiz-share-status"
                      className="mt-2 text-xs font-medium text-emerald-300"
                    >
                      {shareStatus}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

