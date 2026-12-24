"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Download,
  Link2,
  Loader2,
  Lock,
  Share2,
} from "lucide-react";
import { QuizShareCardVisual } from "@/components/quizzes/quiz-share-card-visual";
import {
  buildQuizShareSummary,
  decodeQuizShareToken,
} from "@/lib/quiz-performance";
import {
  downloadShareCardPng,
  renderShareCardToBlob,
} from "@/lib/share-card-canvas";
import { cn } from "@/lib/utils";

function ShareCardContent() {
  const params = useSearchParams();
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const token = params.get("d") || "";
  const data = useMemo(
    () => (mounted && token ? decodeQuizShareToken(token) : null),
    [mounted, token]
  );

  const currentUrl =
    mounted && typeof window !== "undefined" ? window.location.href : "";
  const canNativeShare =
    mounted && typeof navigator !== "undefined" && typeof navigator.share === "function";

  const payload = useMemo(() => {
    if (!data) return null;
    return buildQuizShareSummary({
      quizTitle: data.quizTitle || "Quiz Challenge",
      score: data.score,
      correctCount: data.correctCount,
      totalQuestions: data.totalQuestions,
      badge: data.badge,
      shareUrl: currentUrl,
      userName: data.userName,
      dateLabel: data.dateLabel,
    });
  }, [data, currentUrl]);

  async function handleCopyLink() {
    if (!currentUrl) return;
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(currentUrl);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setStatusMsg("Share link copied!");
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleDownload() {
    if (!data || downloading) return;
    setDownloading(true);
    setStatusMsg("");
    try {
      const ok = await downloadShareCardPng(data);
      setStatusMsg(ok ? "Card image saved!" : "Could not save card image.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleNativeShare() {
    if (!data || !payload || !canNativeShare) return;
    try {
      const blob = await renderShareCardToBlob(data);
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
          return;
        }
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
    } catch {
      // User dismissed share sheet
    }
  }

  if (!mounted) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--app-bg)] p-6">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--app-bg)] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 text-center shadow-xl">
          <h1 className="text-xl font-bold text-foreground">
            Performance card not found
          </h1>
          <p className="mt-2 text-sm text-muted">
            This shared quiz link looks incomplete or expired. Ask your friend to generate a fresh share card from their StudyWeb quiz results.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4" />
            Go to StudyWeb
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--app-bg)] px-4 py-8 sm:py-12">
      <div className="w-full max-w-md space-y-5">
        <QuizShareCardVisual data={data} />

        <div className="flex items-center justify-center gap-1.5 text-center text-xs text-muted">
          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>Shared performance summary only — private notes stay hidden.</span>
        </div>

        <div
          className={cn(
            canNativeShare
              ? "grid grid-cols-2 gap-2.5 sm:grid-cols-3"
              : "grid grid-cols-2 gap-2.5"
          )}
        >
          {canNativeShare ? (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-xs transition hover:opacity-90 sm:col-span-1"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>
          ) : null}

          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-foreground transition hover:border-[var(--primary)]/50 disabled:opacity-60"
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
            onClick={() => void handleCopyLink()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-foreground transition hover:border-[var(--primary)]/50"
          >
            {copied ? (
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

        {statusMsg ? (
          <p className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </p>
        ) : null}

        <div className="pt-2 text-center">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 text-xs font-semibold text-muted transition hover:text-foreground"
          >
            Try quizzes on StudyWeb →
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--app-bg)] p-6">
          <Loader2 className="h-6 w-6 animate-spin text-muted" />
        </main>
      }
    >
      <ShareCardContent />
    </Suspense>
  );
}
