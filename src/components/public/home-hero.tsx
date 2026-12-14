"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardList,
  Compass,
  Layers,
  LayoutDashboard,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

type SandboxTab = "tutor" | "quiz" | "flashcard" | "plan";

export function HomeHero() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<SandboxTab>("tutor");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [planItems, setPlanItems] = useState([
    { id: "p1", label: "Upload Biology Ch. 4 slides", time: "04:00 PM", done: true },
    { id: "p2", label: "Practice 10 Active Recall Flashcards", time: "05:30 PM", done: false },
    { id: "p3", label: "Take Medium-difficulty Quiz", time: "07:00 PM", done: false },
  ]);

  const togglePlan = (id: string) =>
    setPlanItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, done: !p.done } : p))
    );

  return (
    <section className="relative overflow-hidden px-4 pb-20 pt-12 sm:px-6 md:pb-24 md:pt-18 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-45 blur-3xl dark:opacity-25"
        style={{
          background:
            "radial-gradient(circle, rgba(79,70,229,0.34) 0%, rgba(14,165,233,0.22) 55%, transparent 75%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-10 h-96 w-96 rounded-full opacity-40 blur-3xl dark:opacity-20"
        style={{
          background:
            "radial-gradient(circle, rgba(16,185,129,0.25) 0%, rgba(244,63,94,0.2) 55%, transparent 75%)",
        }}
      />

      <div className="relative mx-auto grid max-w-7xl items-stretch gap-10 lg:grid-cols-12 lg:gap-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-center lg:col-span-6"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            StudyWeb · AI-Powered Student Learning Ecosystem
          </p>

          <h1 className="mt-4 max-w-2xl text-balance text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
            Your Entire Learning Journey,{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-sky-400">
              Powered by AI.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Study smarter with your personal AI tutor, color-coded workspaces,
            smart notes, interactive quizzes, flashcards, mind maps, and study
            planner — all in one unified workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] shadow-md shadow-indigo-500/20 transition hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <LayoutDashboard className="h-4 w-4" />
                Open Your StudyWeb Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] shadow-md shadow-indigo-500/20 transition hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            <Link
              href="/pricing"
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-indigo-500/25 bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition hover:border-indigo-500/45 hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              View Pricing &amp; Plans
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--panel-divider)] pt-6 text-xs font-medium text-muted sm:text-sm">
            <span className="text-violet-700 dark:text-violet-300">AI Tutor</span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-700 dark:text-sky-300">Workspaces</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 dark:text-amber-300">Smart Notes</span>
            <span aria-hidden="true">·</span>
            <span className="text-rose-700 dark:text-rose-300">Quizzes</span>
            <span aria-hidden="true">·</span>
            <span className="text-orange-700 dark:text-orange-300">Flashcards</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 dark:text-emerald-300">Study Planner</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:col-span-6"
        >
          <div className="glass-panel relative flex h-full flex-col overflow-hidden rounded-2xl border-indigo-500/25 p-4 shadow-xl shadow-indigo-500/10 sm:p-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Live Interactive Sandbox
                </p>
                <p className="text-xs text-muted">
                  Try StudyWeb&apos;s tools right here — no account needed
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: "tutor", label: "AI Tutor", icon: Sparkles, active: "bg-violet-600 text-white" },
                    { id: "quiz", label: "Quick Quiz", icon: ClipboardList, active: "bg-rose-600 text-white" },
                    { id: "flashcard", label: "Flashcard", icon: Layers, active: "bg-orange-600 text-white" },
                    { id: "plan", label: "Study Plan", icon: CalendarClock, active: "bg-emerald-600 text-white" },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                        isActive
                          ? item.active
                          : "bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex-1">
              {tab === "tutor" ? (
                <div className="space-y-3 rounded-xl border border-violet-500/20 bg-violet-500/[0.06] p-4">
                  <div className="rounded-xl bg-[var(--surface-solid)] p-3 text-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Student Question
                    </p>
                    <p className="mt-1 font-medium text-foreground">
                      How does the proton gradient drive ATP synthesis in cellular respiration?
                    </p>
                  </div>
                  <div className="rounded-xl border border-violet-500/25 bg-[var(--surface-elevated)] p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        StudyWeb AI Tutor
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        Cited: Bio_Ch4.pdf
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed text-foreground">
                      Electrons moving down the electron transport chain pump H+ ions into
                      the intermembrane space. As protons flow back through{" "}
                      <strong className="text-violet-700 dark:text-violet-300">
                        ATP synthase
                      </strong>
                      , their electrochemical energy rotates the rotor to combine ADP + Pi into ATP.
                    </p>
                  </div>
                </div>
              ) : null}

              {tab === "quiz" ? (
                <div className="space-y-3 rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                    Question 1 of 5 · Biology Practice
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    Which stage of cellular respiration produces the largest share of ATP?
                  </p>
                  <div className="grid gap-2">
                    {[
                      "Glycolysis in the cytosol",
                      "Citric Acid (Krebs) Cycle",
                      "Oxidative phosphorylation (ETC + Chemiosmosis)",
                    ].map((opt, idx) => {
                      const picked = quizChoice === idx;
                      const correct = idx === 2;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setQuizChoice(idx)}
                          className={cn(
                            "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition",
                            picked && correct
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : picked && !correct
                                ? "border-rose-600 bg-rose-600 text-white"
                                : "border-rose-500/20 bg-[var(--surface-solid)] text-foreground hover:border-rose-500/45"
                          )}
                        >
                          <span>{opt}</span>
                          {picked ? (
                            <span className="text-xs font-semibold">
                              {correct ? "Correct!" : "Try again"}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {tab === "flashcard" ? (
                <button
                  type="button"
                  onClick={() => setCardFlipped((f) => !f)}
                  className="flex min-h-[210px] w-full flex-col justify-between rounded-xl border border-orange-500/25 bg-orange-500/[0.07] p-5 text-left transition hover:border-orange-500/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                      {cardFlipped ? "Answer Revealed" : "Active Recall Card · 1/12"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 dark:text-orange-300">
                      <RotateCw className="h-3.5 w-3.5" />
                      Click to flip
                    </span>
                  </div>
                  <p className="my-4 text-base font-semibold leading-relaxed text-foreground">
                    {cardFlipped
                      ? "Le Chatelier's Principle states that if a dynamic equilibrium is disturbed by changing conditions, the position of equilibrium shifts to counteract the change."
                      : "State Le Chatelier's Principle in your own words."}
                  </p>
                  <p className="text-xs text-muted">
                    Chemistry Workspace · Spaced Repetition Deck
                  </p>
                </button>
              ) : null}

              {tab === "plan" ? (
                <div className="space-y-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      Today&apos;s Focus Blocks
                    </p>
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {planItems.filter((i) => i.done).length}/{planItems.length} done
                    </span>
                  </div>
                  {planItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => togglePlan(item.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl bg-[var(--surface-solid)] px-3.5 py-2.5 text-left transition hover:bg-[var(--panel-hover)]"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium">
                        {item.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-muted" />
                        )}
                        <span
                          className={cn(
                            item.done ? "text-muted line-through" : "text-foreground"
                          )}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="font-mono text-xs text-muted">{item.time}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
              <span>14 color-coded study spaces inside your account</span>
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="font-semibold text-[var(--primary)] hover:underline"
                >
                  Continue session &rarr;
                </Link>
              ) : (
                <Link
                  href="/signup"
                  className="font-semibold text-[var(--primary)] hover:underline"
                >
                  Create free account &rarr;
                </Link>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
