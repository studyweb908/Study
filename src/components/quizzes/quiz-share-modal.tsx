"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { QuizShareCardVisual } from "@/components/quizzes/quiz-share-card-visual";
import {
  buildQuizSharePageUrl,
  buildQuizShareSummary,
  buildScopedQuizShareData,
  type QuizPerformanceTier,
  type QuizShareOptions,
} from "@/lib/quiz-performance";
import {
  downloadShareCardPng,
  renderShareCardToBlob,
} from "@/lib/share-card-canvas";
import { cn } from "@/lib/utils";

export type QuizShareModalProps = {
  open: boolean;
  onClose: () => void;
  quizTitle: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  partialCount?: number;
  badge?: string;
  tier?: QuizPerformanceTier;
  takenAt?: string | Date | null;
};

export function QuizShareModal({
  open,
  onClose,
  quizTitle,
  score,
  correctCount,
  totalQuestions,
  partialCount,
  badge,
  tier,
  takenAt,
}: QuizShareModalProps) {
  const { user } = useAuth();
  const [options, setOptions] = useState<QuizShareOptions>({
    includeName: true,
    includeQuizTitle: true,
    includeDate: true,
  });
  const [copiedState, setCopiedState] = useState<"link" | "summary" | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [origin, setOrigin] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setCopiedState(null);
      setStatusMessage("");
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const scopedData = useMemo(
    () =>
      buildScopedQuizShareData(
        {
          score,
          correctCount,
          totalQuestions,
          partialCount,
          badge,
          tier,
          quizTitle,
          userName: user?.name || "StudyWeb Learner",
          takenAt,
        },
        options
      ),
    [score, correctCount, totalQuestions, partialCount, badge, tier, quizTitle, user?.name, takenAt, options]
  );

  const sharePageUrl = useMemo(
    () => buildQuizSharePageUrl(origin, scopedData),
    [origin, scopedData]
  );
  const sharePathOnly = useMemo(() => buildQuizSharePageUrl("", scopedData), [scopedData]);

  const payload = useMemo(
    () =>
      buildQuizShareSummary({
        quizTitle: scopedData.quizTitle || "Quiz Challenge",
        score: scopedData.score,
        correctCount: scopedData.correctCount,
        totalQuestions: scopedData.totalQuestions,
        badge: scopedData.badge,
        shareUrl: sharePageUrl,
        userName: scopedData.userName,
        dateLabel: scopedData.dateLabel,
      }),
    [scopedData, sharePageUrl]
  );

  const canNativeShare =
    mounted && typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function handleNativeShare() {
    if (!canNativeShare || sharingNative) return;
    setSharingNative(true);
    setStatusMessage("");
    try {
      const blob = await renderShareCardToBlob(scopedData);
      if (blob && typeof File !== "undefined") {
        const file = new File([blob], "studyweb-quiz-result.png", {
          type: "image/png",
        });
        if (
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.url,
            files: [file],
          });
          setStatusMessage("Shared card via your device share sheet!");
          return;
        }
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      setStatusMessage("Shared via your device share sheet!");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setStatusMessage("Could not open device share sheet — try Copy Link or Save PNG.");
    } finally {
      setSharingNative(false);
    }
  }

  async function handleDownloadPng() {
    if (downloading) return;
    setDownloading(true);
    setStatusMessage("");
    try {
      const ok = await downloadShareCardPng(scopedData);
      setStatusMessage(
        ok ? "Saved performance card image!" : "Could not generate image on this device."
      );
    } finally {
      setDownloading(false);
    }
  }

  async function copyText(text: string, kind: "link" | "summary") {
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
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.focus();
        el.select();
        copied = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedState(kind);
      setStatusMessage(
        kind === "link"
          ? "Share page link copied!"
          : "Performance summary copied!"
      );
      window.setTimeout(() => {
        setCopiedState((prev) => (prev === kind ? null : prev));
      }, 2200);
    } else {
      setStatusMessage("Copy failed — use one of the buttons below.");
    }
  }

  if (!mounted || !open || typeof document === "undefined") return null;

  return createPortal(
    <div
      data-testid="quiz-share-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Share quiz performance card"
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="scrollbar-thin max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Share your achievement
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Only your quiz performance is shared — never notes, files, or study materials.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <QuizShareCardVisual data={scopedData} compact />
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Choose what appears on your card
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(
              [
                { key: "includeName", label: "Show my name" },
                { key: "includeQuizTitle", label: "Show quiz title" },
                { key: "includeDate", label: "Show date" },
              ] as const
            ).map((item) => {
              const active = options[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setOptions((prev) => ({
                      ...prev,
                      [item.key]: !prev[item.key],
                    }))
                  }
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition",
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                  )}
                >
                  {active ? <Check className="h-3.5 w-3.5" /> : null}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={cn(
            "mt-4 grid gap-2.5",
            canNativeShare ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"
          )}
        >
          {canNativeShare ? (
            <button
              type="button"
              data-testid="quiz-share-modal-native"
              disabled={sharingNative}
              onClick={() => void handleNativeShare()}
              className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-xs transition hover:opacity-90 disabled:opacity-60 sm:col-span-1"
            >
              {sharingNative ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
              Share Device
            </button>
          ) : null}

          <button
            type="button"
            data-testid="quiz-share-modal-download"
            disabled={downloading}
            onClick={() => void handleDownloadPng()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 text-sm font-semibold text-foreground transition hover:border-[var(--primary)]/50 disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Save PNG
          </button>

          <button
            type="button"
            data-testid="quiz-share-modal-copy-link"
            onClick={() => void copyText(sharePageUrl, "link")}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 text-sm font-semibold text-foreground transition hover:border-[var(--primary)]/50"
          >
            {copiedState === "link" ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Copied!
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                Copy Link
              </>
            )}
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => void copyText(payload.clipboardText, "summary")}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            {copiedState === "summary" ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Score
              </>
            )}
          </button>

          <Link
            href={sharePathOnly}
            prefetch={false}
            onClick={onClose}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Card Page
          </Link>

          <a
            href={payload.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>

          <a
            href={payload.xHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            Share on X
          </a>

          <a
            href={payload.linkedinHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            LinkedIn
          </a>

          <a
            href={payload.mailtoHref}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
          >
            <Mail className="h-3.5 w-3.5" />
            Email
          </a>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-3 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            {statusMessage}
          </p>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
