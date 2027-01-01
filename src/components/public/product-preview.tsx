"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardList,
  Layers,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";

type SandboxTab = "tutor" | "quiz" | "flashcard" | "plan";

const TABS: {
  id: SandboxTab;
  label: string;
  icon: typeof Sparkles;
  title: string;
  summary: string;
  route: string;
  accentClass: string;
}[] = [
  {
    id: "tutor",
    label: "AI Tutor",
    icon: Sparkles,
    title: "Ask questions grounded in your own lecture notes",
    summary:
      "Attach any uploaded PDF, slide deck, or chapter note so every explanation cites your exact course material.",
    route: "/assistant",
    accentClass: "text-sky-700 dark:text-sky-300",
  },
  {
    id: "quiz",
    label: "Practice Quiz",
    icon: ClipboardList,
    title: "Test recall before exam week with calm, instant feedback",
    summary:
      "Generate Easy, Medium, or Hard practice questions straight from your workspace materials and spot weak topics early.",
    route: "/quizzes",
    accentClass: "text-blue-700 dark:text-blue-300",
  },
  {
    id: "flashcard",
    label: "Flashcards",
    icon: Layers,
    title: "Flip through 3D active-recall decks anywhere",
    summary:
      "Turn dense readings into tactile question-and-answer decks with known and review ratings for spaced repetition.",
    route: "/flashcards",
    accentClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "plan",
    label: "Study Planner",
    icon: CalendarClock,
    title: "Keep daily study blocks visible and achievable",
    summary:
      "Break exam prep into scheduled blocks with simple status tracking that feeds straight into your dashboard.",
    route: "/planner",
    accentClass: "text-cyan-700 dark:text-cyan-300",
  },
];

const SAMPLE_FLASHCARDS = [
  {
    id: "fc-1",
    subject: "Chemistry Workspace · Equilibrium",
    prompt: "State Le Chatelier's Principle in your own words.",
    answer:
      "When a dynamic equilibrium is disturbed by changing concentration, pressure, or temperature, the system shifts to counteract the disturbance and restore balance.",
  },
  {
    id: "fc-2",
    subject: "Biology Workspace · Cellular Energy",
    prompt: "Why does oxidative phosphorylation generate the most ATP?",
    answer:
      "Electrons from NADH and FADH2 power proton pumps across the inner mitochondrial membrane, creating an electrochemical gradient that drives ATP synthase.",
  },
  {
    id: "fc-3",
    subject: "Calculus Workspace · Derivatives",
    prompt: "When do you apply the Chain Rule during differentiation?",
    answer:
      "Whenever you differentiate a composite function f(g(x)): multiply the derivative of the outer function evaluated at g(x) by the derivative of the inner function g'(x).",
  },
];

export function ProductPreviewSection() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<SandboxTab>("tutor");
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [planItems, setPlanItems] = useState([
    {
      id: "p1",
      label: "Upload Biology Ch. 4 slides",
      time: "4:00 PM",
      done: true,
    },
    {
      id: "p2",
      label: "Review 12 active recall flashcards",
      time: "5:30 PM",
      done: false,
    },
    {
      id: "p3",
      label: "Complete 5-question practice quiz",
      time: "7:00 PM",
      done: false,
    },
  ]);

  const current = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const currentCard = SAMPLE_FLASHCARDS[cardIndex] ?? SAMPLE_FLASHCARDS[0];
  const isCardMastered = masteredIds.includes(currentCard.id);

  function selectTab(next: SandboxTab) {
    const prevIdx = TABS.findIndex((t) => t.id === activeTab);
    const nextIdx = TABS.findIndex((t) => t.id === next);
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    setActiveTab(next);
  }

  function stepCard(delta: -1 | 1) {
    setCardFlipped(false);
    setCardIndex((idx) => (idx + delta + SAMPLE_FLASHCARDS.length) % SAMPLE_FLASHCARDS.length);
  }

  function markCardKnown() {
    setMasteredIds((prev) =>
      prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
    );
    stepCard(1);
  }

  const togglePlan = (id: string) =>
    setPlanItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, done: !p.done } : p))
    );

  return (
    <section
      id="live-preview"
      className="relative overflow-hidden border-y border-[var(--panel-divider)] px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      {/* Lightweight CSS ambient illumination behind the glass stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(520px 320px at 18% 22%, var(--orb-1), transparent 72%), radial-gradient(480px 300px at 84% 78%, var(--orb-3), transparent 70%), radial-gradient(420px 260px at 66% 18%, var(--orb-2), transparent 68%)",
        }}
      />

      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end md:gap-6">
          <div className="max-w-xl">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              Interactive Preview
            </p>
            <h2 className="type-display font-display mt-2 text-balance font-semibold text-foreground">
              Try how StudyWeb works before creating an account.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Interactive study tools preview"
            className="glass-panel grid grid-cols-2 gap-1.5 rounded-2xl p-1.5 sm:inline-flex"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`preview-tab-${tab.id}`}
                  onClick={() => selectTab(tab.id)}
                  className={cn(
                    "type-body relative inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 font-semibold transition-colors duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:px-3.5",
                    selected
                      ? "text-[var(--primary-fg)]"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {selected ? (
                    <motion.span
                      layoutId="preview-tab-pill"
                      transition={
                        prefersReduced
                          ? { duration: 0.14 }
                          : { type: "spring", stiffness: 460, damping: 34 }
                      }
                      className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-sm"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          className="mt-6 grid items-stretch gap-5 sm:gap-8 lg:grid-cols-12"
        >
          <div className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-5 sm:p-7 lg:col-span-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: tabDirection * 18 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: tabDirection * -14 }
                }
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <p
                  className={cn(
                    "type-caption font-mono font-semibold uppercase tracking-[0.12em]",
                    current.accentClass
                  )}
                >
                  {current.label}
                </p>
                <h3 className="type-title mt-2.5 font-semibold text-foreground">
                  {current.title}
                </h3>
                <p className="type-body mt-3 text-muted">
                  {current.summary}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 border-t border-[var(--panel-divider)] pt-5">
              <Link
                href={
                  user
                    ? current.route
                    : `/signup?next=${encodeURIComponent(current.route)}`
                }
                className="type-body inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-5 font-semibold text-[var(--primary-fg)] shadow-sm transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100"
              >
                {user
                  ? `Open ${current.label}`
                  : `Try ${current.label} free`}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div
              data-testid="interactive-preview-stage"
              className="glass-stage relative h-full overflow-hidden rounded-3xl p-4 sm:p-7"
            >
              <AnimatePresence mode="wait" initial={false}>
                {activeTab === "tutor" ? (
                  <motion.div
                    key="tutor"
                    initial={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 24 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -18 }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4"
                  >
                    <div className="glass-card rounded-2xl p-4">
                      <p className="type-caption font-mono font-medium uppercase tracking-wider text-muted">
                        Your question
                      </p>
                      <p className="type-body mt-1.5 font-semibold text-foreground">
                        How does the proton gradient drive ATP synthesis in
                        cellular respiration?
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl border-[var(--section-border)] p-4 sm:p-5">
                      <div className="type-caption flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          StudyWeb AI Tutor
                        </span>
                        <span className="font-mono text-muted">
                          Source: Biology Ch. 4 Slides
                        </span>
                      </div>
                      <p className="type-body mt-2.5 text-foreground">
                        Electrons moving along the electron transport chain pump
                        H+ ions into the intermembrane space. As protons flow back
                        through{" "}
                        <strong className="font-semibold text-[var(--primary)]">
                          ATP synthase
                        </strong>
                        , their electrochemical energy drives the enzyme to
                        phosphorylate ADP into ATP.
                      </p>
                    </div>
                  </motion.div>
                ) : null}

                {activeTab === "quiz" ? (
                  <motion.div
                    key="quiz"
                    initial={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 24 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -18 }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4"
                  >
                    <div className="type-caption flex items-center justify-between font-mono text-muted">
                      <span>Question 1 of 5</span>
                      <span className="text-blue-700 dark:text-blue-300">
                        Biology Practice
                      </span>
                    </div>
                    <p className="type-body font-semibold text-foreground">
                      Which stage of cellular respiration produces the largest
                      share of ATP?
                    </p>
                    <div className="grid gap-2.5">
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
                              "type-body flex min-h-12 items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left font-medium transition-all duration-150",
                              picked && correct
                                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                                : picked && !correct
                                  ? "border-amber-500/70 bg-amber-500/15 text-amber-900 dark:border-amber-400/60 dark:bg-amber-400/15 dark:text-amber-200"
                                  : "glass-card text-foreground hover:border-blue-500/50"
                            )}
                          >
                            <span>{opt}</span>
                            {picked ? (
                              <span className="type-caption shrink-0 font-mono font-semibold">
                                {correct ? "Correct" : "Review hint"}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                    {quizChoice !== null && quizChoice !== 2 ? (
                      <p className="type-caption rounded-xl border border-blue-500/20 bg-blue-500/8 px-3.5 py-2.5 text-foreground">
                        Hint: Glycolysis and the Krebs Cycle yield 2 ATP each — look for the final membrane-gradient stage that generates ~28–32 ATP.
                      </p>
                    ) : null}
                  </motion.div>
                ) : null}

                {activeTab === "flashcard" ? (
                  <motion.div
                    key="flashcard"
                    initial={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 24 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -18 }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4"
                  >
                    <div className="type-caption flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-medium text-emerald-700 dark:text-emerald-300">
                        Card {cardIndex + 1} of {SAMPLE_FLASHCARDS.length}
                      </span>
                      <span className="font-mono tabular-nums text-muted">
                        {masteredIds.length}/{SAMPLE_FLASHCARDS.length} mastered
                      </span>
                    </div>

                    {/* 3D Spring-Flip Glass Flashcard */}
                    <div className="perspective-1200">
                      <motion.button
                        type="button"
                        data-testid="preview-flashcard-3d"
                        aria-pressed={cardFlipped}
                        onClick={() => setCardFlipped((f) => !f)}
                        animate={
                          prefersReduced
                            ? undefined
                            : { rotateY: cardFlipped ? 180 : 0 }
                        }
                        transition={
                          prefersReduced
                            ? { duration: 0.14 }
                            : {
                                type: "spring",
                                stiffness: 260,
                                damping: 24,
                              }
                        }
                        className="preserve-3d relative block min-h-[220px] w-full cursor-pointer rounded-2xl text-left touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:min-h-[218px]"
                      >
                        {prefersReduced ? (
                          <div className="glass-card flex h-full min-h-[220px] flex-col justify-between rounded-2xl border-emerald-500/35 p-4 sm:p-6">
                            <div className="type-caption flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                {cardFlipped ? "Answer" : "Prompt"}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-muted">
                                <RotateCw className="h-3.5 w-3.5" />
                                {cardFlipped ? "Flip back" : "Tap to flip"}
                              </span>
                            </div>
                            <p className="type-title font-display my-2.5 font-medium text-foreground">
                              {cardFlipped
                                ? currentCard.answer
                                : currentCard.prompt}
                            </p>
                            <span className="type-caption truncate text-muted">
                              {currentCard.subject}
                            </span>
                          </div>
                        ) : (
                          <>
                            {/* Front Face */}
                            <div className="backface-hidden glass-card absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border-emerald-500/25 p-4 sm:p-6">
                              <div className="type-caption flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                  Prompt
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-muted">
                                  <RotateCw className="h-3.5 w-3.5" />
                                  Tap to flip
                                </span>
                              </div>
                              <p className="type-title font-display my-2.5 font-medium text-foreground">
                                {currentCard.prompt}
                              </p>
                              <div className="type-caption flex items-center justify-between gap-2 text-muted">
                                <span className="truncate">{currentCard.subject}</span>
                                {isCardMastered ? (
                                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                                    <Check className="h-3.5 w-3.5" />
                                    Known
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            {/* Back Face */}
                            <div className="backface-hidden rotate-y-180 glass-card absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border-emerald-500/45 bg-emerald-500/8 p-4 sm:p-6">
                              <div className="type-caption flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                  Answer
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-muted">
                                  <RotateCw className="h-3.5 w-3.5" />
                                  Flip back
                                </span>
                              </div>
                              <p className="type-body font-display my-2.5 font-medium text-foreground">
                                {currentCard.answer}
                              </p>
                              <span className="type-caption truncate text-muted">
                                {currentCard.subject}
                              </span>
                            </div>
                          </>
                        )}
                      </motion.button>
                    </div>

                    {/* Interactive Deck Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => stepCard(-1)}
                          aria-label="Previous sample flashcard"
                          className="glass-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-foreground transition-colors hover:border-emerald-500/40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepCard(1)}
                          aria-label="Next sample flashcard"
                          className="glass-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-foreground transition-colors hover:border-emerald-500/40"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stepCard(1)}
                          className="type-caption glass-card inline-flex min-h-11 items-center rounded-xl px-3.5 font-semibold text-muted transition-colors hover:text-foreground"
                        >
                          Review again
                        </button>
                        <button
                          type="button"
                          onClick={markCardKnown}
                          className="type-caption inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 font-semibold text-white transition-opacity hover:opacity-90"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Got it
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : null}

                {activeTab === "plan" ? (
                  <motion.div
                    key="plan"
                    initial={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 24 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -18 }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-3"
                  >
                    <div className="type-caption flex items-center justify-between">
                      <span className="font-medium text-muted">
                        Today&apos;s Focus Blocks
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-cyan-700 dark:text-cyan-300">
                        {planItems.filter((i) => i.done).length}/{planItems.length}{" "}
                        completed
                      </span>
                    </div>
                    {planItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => togglePlan(item.id)}
                        className="glass-card flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left transition-colors duration-150 hover:border-cyan-500/40"
                      >
                        <span className="type-body flex items-center gap-3 font-medium">
                          {item.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-muted" />
                          )}
                          <span
                            className={
                              item.done
                                ? "text-muted line-through"
                                : "text-foreground"
                            }
                          >
                            {item.label}
                          </span>
                        </span>
                        <span className="type-caption shrink-0 font-mono tabular-nums text-muted">
                          {item.time}
                        </span>
                      </button>
                    ))}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
