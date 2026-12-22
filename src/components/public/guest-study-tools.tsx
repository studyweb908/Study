"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ClipboardList,
  Layers,
  Loader2,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ToolMode = "summarise" | "quiz" | "flashcards";

type GuestSummaryResult = {
  mode: "summarise";
  title: string;
  overview: string;
  keyPoints: string[];
  examTip: string;
};

type GuestQuizResult = {
  mode: "quiz";
  questions: { prompt: string; answer: string }[];
};

type GuestFlashcardsResult = {
  mode: "flashcards";
  cards: { question: string; answer: string }[];
};

type GuestResult = GuestSummaryResult | GuestQuizResult | GuestFlashcardsResult;

const STORAGE_KEY = "studyweb_guest_tool_uses";
const MAX_GUEST_USES = 3;

const SAMPLE_NOTES =
  "Cellular respiration converts glucose and oxygen into ATP, carbon dioxide, and water across three main stages. Glycolysis occurs in the cytosol and produces 2 net ATP along with pyruvate. The citric acid cycle takes place in the mitochondrial matrix and generates NADH and FADH2. Oxidative phosphorylation occurs along the inner mitochondrial membrane, where ATP synthase uses the proton gradient to generate the majority of cellular ATP.";

export function GuestStudyTools() {
  const [mode, setMode] = useState<ToolMode>("summarise");
  const [text, setText] = useState(SAMPLE_NOTES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GuestResult | null>(null);
  const [uses, setUses] = useState(0);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});

  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(STORAGE_KEY) || "0");
      if (!Number.isNaN(saved) && saved >= 0) {
        setUses(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const remaining = Math.max(0, MAX_GUEST_USES - uses);

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (remaining <= 0) {
      setError(
        "You have reached the guest preview limit. Create a free StudyWeb account to continue and save your materials."
      );
      return;
    }

    const cleaned = text.trim();
    if (cleaned.length < 40) {
      setError("Please enter at least 40 characters of study notes to try the tool.");
      return;
    }

    setLoading(true);
    setFlippedCards({});
    setRevealedAnswers({});

    try {
      const res = await fetch("/api/public/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Unable to process study text right now.");
      }
      setResult(data.result as GuestResult);
      const nextUses = uses + 1;
      setUses(nextUses);
      try {
        sessionStorage.setItem(STORAGE_KEY, String(nextUses));
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while running the preview tool."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="try-tools"
      className="px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      aria-labelledby="guest-tools-heading"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
              Live Tool Trial &middot; {remaining} of {MAX_GUEST_USES} guest
              tries left
            </p>
            <h2
              id="guest-tools-heading"
              className="font-display mt-2.5 text-balance text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl"
            >
              Try StudyWeb tools on your own notes.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Paste a short paragraph from your notes to preview how StudyWeb
              generates summaries, practice questions, and flashcards. Sign up
              to save your work into full Subject Workspaces.
            </p>
          </div>
          <Link
            href="/signup"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-10 sm:w-auto"
          >
            Save full decks in StudyWeb
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleRun}
            className="glass-panel flex flex-col rounded-2xl p-4 sm:p-6 lg:col-span-6"
          >
            <div className="grid grid-cols-1 gap-2 min-[420px]:flex min-[420px]:flex-wrap">
              {(
                [
                  { id: "summarise", label: "Text Summariser", icon: Sparkles },
                  { id: "quiz", label: "Quiz Generator", icon: ClipboardList },
                  { id: "flashcards", label: "Flashcard Generator", icon: Layers },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMode(item.id);
                      setError(null);
                    }}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors sm:min-h-10",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground hover:bg-[var(--panel-hover)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <label
              htmlFor="guest-tool-text"
              className="mt-5 block text-sm font-semibold text-foreground"
            >
              Study material excerpt
            </label>
            <textarea
              id="guest-tool-text"
              rows={7}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a paragraph of lecture notes or reading material..."
              className="mt-2 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="tabular-nums">{text.length} / 2,000 characters</span>
              <button
                type="button"
                onClick={() => setText(SAMPLE_NOTES)}
                className="inline-flex min-h-9 items-center font-medium text-foreground hover:underline"
              >
                Load sample biology notes
              </button>
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={loading || remaining <= 0}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating preview...
                  </>
                ) : (
                  <>
                    Generate Preview
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
              <span className="text-center text-xs text-muted sm:text-left">
                Processed securely server-side
              </span>
            </div>
          </form>

          <div className="glass-panel flex flex-col justify-between rounded-2xl p-4 sm:p-6 lg:col-span-6">
            {!result ? (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  Your live preview will appear here
                </h3>
                <p className="mt-2 max-w-sm text-sm text-muted">
                  Choose Summariser, Quiz Generator, or Flashcard Generator and
                  run a quick test on your notes.
                </p>
              </div>
            ) : result.mode === "summarise" ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted">
                    Summary Preview
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-foreground">
                    {result.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {result.overview}
                  </p>
                </div>
                <div className="border-t border-[var(--panel-divider)] pt-4">
                  <h4 className="text-sm font-semibold text-foreground">
                    Key Points
                  </h4>
                  <ul className="mt-2 space-y-2 text-sm text-foreground">
                    {result.keyPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-3 text-xs text-muted">
                  <strong className="text-foreground">Exam Tip:</strong>{" "}
                  {result.examTip}
                </p>
              </div>
            ) : result.mode === "quiz" ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-muted">
                  Practice Quiz Preview &middot; {result.questions.length}{" "}
                  questions
                </p>
                {result.questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-4"
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {idx + 1}. {q.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedAnswers((prev) => ({
                          ...prev,
                          [idx]: !prev[idx],
                        }))
                      }
                      className="mt-2 inline-flex min-h-10 items-center text-xs font-semibold text-foreground underline underline-offset-4"
                    >
                      {revealedAnswers[idx] ? "Hide answer" : "Show answer"}
                    </button>
                    {revealedAnswers[idx] ? (
                      <p className="mt-2 text-sm text-muted">{q.answer}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-medium text-muted">
                  Flashcards Preview &middot; Click any card to flip
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.cards.map((card, idx) => {
                    const flipped = Boolean(flippedCards[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setFlippedCards((prev) => ({
                            ...prev,
                            [idx]: !prev[idx],
                          }))
                        }
                        className="flex min-h-[128px] flex-col justify-between rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] p-4 text-left transition hover:border-[var(--primary)]/40"
                      >
                        <span className="flex w-full items-center justify-between text-xs text-muted">
                          <span>{flipped ? "Answer" : `Card ${idx + 1}`}</span>
                          <RotateCw className="h-3.5 w-3.5" />
                        </span>
                        <p className="mt-2 text-sm font-medium leading-snug text-foreground">
                          {flipped ? card.answer : card.question}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--panel-divider)] pt-4">
              <p className="text-xs text-muted">
                Want to save results, upload PDFs, and track scores?
              </p>
              <Link
                href="/signup"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
              >
                Create Free Account
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
