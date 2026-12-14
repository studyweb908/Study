"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
import { ScrollParallax } from "@/components/public/scroll-reveal";
import { cn } from "@/lib/utils";

type SandboxTab = "tutor" | "quiz" | "flashcard" | "plan";

const SANDBOX_TABS = [
  { id: "tutor" as const, label: "AI Tutor", icon: Sparkles },
  { id: "quiz" as const, label: "Quick Quiz", icon: ClipboardList },
  { id: "flashcard" as const, label: "Flashcard", icon: Layers },
  { id: "plan" as const, label: "Study Plan", icon: CalendarClock },
];

export function HomeHero() {
  const { user, loading } = useAuth();
  const prefersReduced = useReducedMotion();
  const [tab, setTab] = useState<SandboxTab>("tutor");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [planItems, setPlanItems] = useState([
    {
      id: "p1",
      label: "Upload Biology Ch. 4 slides",
      time: "04:00 PM",
      done: true,
    },
    {
      id: "p2",
      label: "Practice 10 Active Recall Flashcards",
      time: "05:30 PM",
      done: false,
    },
    {
      id: "p3",
      label: "Take Medium-difficulty Quiz",
      time: "07:00 PM",
      done: false,
    },
  ]);

  const togglePlan = (id: string) =>
    setPlanItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, done: !p.done } : p))
    );

  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-10 sm:px-6 md:pb-24 md:pt-16 lg:px-8">
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center lg:col-span-6"
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
            StudyWeb &middot; Student Learning Workspace
          </p>

          <h1 className="font-display mt-4 max-w-2xl text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-5xl lg:text-[3.55rem]">
            Your entire learning journey,{" "}
            <em className="italic text-[var(--primary)]">powered by AI.</em>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Organize lecture notes by course, ask source-cited questions with
            your AI Tutor, and turn readings into quizzes, flashcards, mind
            maps, and daily focus blocks — all in one calm workspace.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
              >
                <LayoutDashboard className="h-4 w-4" />
                Open Your StudyWeb Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/signup"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
              >
                Start Learning Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            <Link
              href="/pricing"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] px-5 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
            >
              <Compass className="h-4 w-4 text-[var(--primary)]" />
              View Pricing &amp; Plans
            </Link>
          </div>

          <dl className="mt-9 grid grid-cols-3 gap-3 border-t border-[var(--panel-divider)] pt-6 sm:gap-4">
            <div>
              <dt className="text-[11px] text-muted sm:text-xs">Study Modules</dt>
              <dd className="mt-0.5 whitespace-nowrap font-mono text-base font-bold tabular-nums text-foreground sm:text-lg">
                14 Tools
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted sm:text-xs">AI Grounding</dt>
              <dd className="mt-0.5 whitespace-nowrap font-mono text-base font-bold text-foreground sm:text-lg">
                Cited Notes
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted sm:text-xs">Student Tier</dt>
              <dd className="mt-0.5 whitespace-nowrap font-mono text-base font-bold tabular-nums text-foreground sm:text-lg">
                $0 Free
              </dd>
            </div>
          </dl>
        </motion.div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col lg:col-span-6"
        >
          <ScrollParallax offsetY={16}>
            <div className="glass-panel relative flex flex-col overflow-hidden rounded-2xl p-4 sm:p-6">
              <div className="flex flex-col gap-3 border-b border-[var(--panel-divider)] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                      Live Interactive Sandbox
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Test StudyWeb&apos;s tools directly — no account required
                    </p>
                  </div>
                  <span className="hidden font-mono text-[11px] text-muted sm:inline">
                    interactive.preview
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Hero sandbox tools"
                  className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-4"
                >
                  {SANDBOX_TABS.map((item) => {
                    const Icon = item.icon;
                    const isActive = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setTab(item.id)}
                        className={cn(
                          "inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                          isActive
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                            : "border-[var(--panel-border)] bg-[var(--background)] text-muted hover:text-foreground"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 min-h-[228px]">
                <AnimatePresence mode="wait" initial={false}>
                  {tab === "tutor" ? (
                    <motion.div
                      key="tutor"
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-3 rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-4"
                    >
                      <div className="rounded-lg border border-[var(--panel-divider)] bg-[var(--surface-solid)] p-3 text-sm">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                          Student Question
                        </p>
                        <p className="mt-1 font-medium text-foreground">
                          How does the proton gradient drive ATP synthesis in
                          cellular respiration?
                        </p>
                      </div>
                      <div className="rounded-lg border border-[var(--section-border)] bg-[var(--surface-elevated)] p-3.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
                            <Sparkles className="h-3.5 w-3.5" />
                            StudyWeb AI Tutor
                          </span>
                          <span className="font-mono text-[11px] text-muted">
                            Cited: Bio_Ch4.pdf
                          </span>
                        </div>
                        <p className="mt-2 leading-relaxed text-foreground">
                          Electrons moving down the electron transport chain pump
                          H+ ions into the intermembrane space. As protons flow
                          back through{" "}
                          <strong className="font-semibold text-[var(--primary)]">
                            ATP synthase
                          </strong>
                          , their electrochemical energy rotates the rotor to
                          combine ADP + Pi into ATP.
                        </p>
                      </div>
                    </motion.div>
                  ) : null}

                  {tab === "quiz" ? (
                    <motion.div
                      key="quiz"
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-3 rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-4"
                    >
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Question 1 of 5 &middot; Biology Practice
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        Which stage of cellular respiration produces the largest
                        share of ATP?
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
                                "flex min-h-10 items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-left text-sm font-medium transition-colors duration-150",
                                picked && correct
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : picked && !correct
                                    ? "border-rose-600 bg-rose-600 text-white"
                                    : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)]"
                              )}
                            >
                              <span>{opt}</span>
                              {picked ? (
                                <span className="shrink-0 font-mono text-xs font-semibold">
                                  {correct ? "Correct" : "Try again"}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  ) : null}

                  {tab === "flashcard" ? (
                    <motion.div
                      key="flashcard"
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <button
                        type="button"
                        onClick={() => setCardFlipped((f) => !f)}
                        className="flex min-h-[224px] w-full flex-col justify-between rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-5 text-left transition-colors duration-150 hover:border-[var(--section-border)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                            {cardFlipped
                              ? "Answer Revealed"
                              : "Active Recall · 01 / 12"}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                            <RotateCw className="h-3.5 w-3.5" />
                            Tap to flip
                          </span>
                        </div>
                        <p className="my-4 font-display text-lg font-medium leading-relaxed text-foreground">
                          {cardFlipped
                            ? "Le Chatelier's Principle states that if a dynamic equilibrium is disturbed by changing conditions, the position of equilibrium shifts to counteract the change."
                            : "State Le Chatelier's Principle in your own words."}
                        </p>
                        <p className="text-xs text-muted">
                          Chemistry Workspace &middot; Spaced Repetition Deck
                        </p>
                      </button>
                    </motion.div>
                  ) : null}

                  {tab === "plan" ? (
                    <motion.div
                      key="plan"
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Today&apos;s Focus Blocks
                        </p>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--primary)]">
                          {planItems.filter((i) => i.done).length}/
                          {planItems.length} done
                        </span>
                      </div>
                      {planItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => togglePlan(item.id)}
                          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-[var(--panel-divider)] bg-[var(--surface-solid)] px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--panel-hover)]"
                        >
                          <span className="flex items-center gap-2.5 text-sm font-medium">
                            {item.done ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-muted" />
                            )}
                            <span
                              className={cn(
                                item.done
                                  ? "text-muted line-through"
                                  : "text-foreground"
                              )}
                            >
                              {item.label}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
                            {item.time}
                          </span>
                        </button>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-3.5 text-xs text-muted">
                <span>14 connected study modules inside your account</span>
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
          </ScrollParallax>
        </motion.div>
      </div>
    </section>
  );
}
