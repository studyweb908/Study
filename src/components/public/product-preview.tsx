"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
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
}[] = [
  {
    id: "tutor",
    label: "AI Tutor",
    icon: Sparkles,
    title: "Ask questions grounded in your own lecture notes",
    summary:
      "Attach any uploaded PDF, slide deck, or chapter note so every explanation cites your exact course material.",
    route: "/assistant",
  },
  {
    id: "quiz",
    label: "Practice Quiz",
    icon: ClipboardList,
    title: "Test recall before exam week with instant feedback",
    summary:
      "Generate Easy, Medium, or Hard practice questions straight from your workspace materials and spot weak topics early.",
    route: "/quizzes",
  },
  {
    id: "flashcard",
    label: "Flashcards",
    icon: Layers,
    title: "Flip through focused active-recall decks anywhere",
    summary:
      "Turn dense readings into clean question-and-answer decks with known and difficult ratings for spaced review.",
    route: "/flashcards",
  },
  {
    id: "plan",
    label: "Study Planner",
    icon: CalendarClock,
    title: "Keep daily study blocks visible and achievable",
    summary:
      "Break exam prep into scheduled blocks with simple status tracking that feeds straight into your dashboard.",
    route: "/planner",
  },
];

export function ProductPreviewSection() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<SandboxTab>("tutor");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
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

  const togglePlan = (id: string) =>
    setPlanItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, done: !p.done } : p))
    );

  return (
    <section
      id="live-preview"
      className="border-y border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-16 sm:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[var(--primary)]">
              Interactive Preview
            </p>
            <h2 className="font-display mt-2 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
              Try how StudyWeb works before creating an account.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Interactive study tools preview"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--background)] p-1.5 sm:inline-flex"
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
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:text-sm",
                    selected
                      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          className="mt-8 grid items-stretch gap-8 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight text-foreground">
                {current.title}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-muted">
                {current.summary}
              </p>
            </div>

            <div className="mt-8 border-t border-[var(--panel-divider)] pt-6">
              <Link
                href={
                  user
                    ? current.route
                    : `/signup?next=${encodeURIComponent(current.route)}`
                }
                className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition-opacity duration-150 hover:opacity-90"
              >
                {user
                  ? `Open ${current.label}`
                  : `Try ${current.label} free`}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full rounded-2xl border border-[var(--panel-border)] bg-[var(--background)] p-5 sm:p-6">
              {activeTab === "tutor" ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--panel-divider)] bg-[var(--surface)] p-4">
                    <p className="text-xs font-medium text-muted">
                      Your question
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-foreground sm:text-base">
                      How does the proton gradient drive ATP synthesis in
                      cellular respiration?
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--section-border)] bg-[var(--surface)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--primary)]">
                        StudyWeb AI Tutor
                      </span>
                      <span className="text-muted">Source: Biology Ch. 4 Slides</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-foreground">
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
                </div>
              ) : null}

              {activeTab === "quiz" ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Question 1 of 5</span>
                    <span>Biology Practice</span>
                  </div>
                  <p className="text-base font-semibold text-foreground">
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
                            "flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors duration-150",
                            picked && correct
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : picked && !correct
                                ? "border-rose-600 bg-rose-600 text-white"
                                : "border-[var(--panel-border)] bg-[var(--surface)] text-foreground hover:border-[var(--section-border)]"
                          )}
                        >
                          <span>{opt}</span>
                          {picked ? (
                            <span className="shrink-0 text-xs font-semibold">
                              {correct ? "Correct" : "Try again"}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {activeTab === "flashcard" ? (
                <button
                  type="button"
                  onClick={() => setCardFlipped((f) => !f)}
                  className="flex min-h-[220px] w-full flex-col justify-between rounded-xl border border-[var(--panel-border)] bg-[var(--surface)] p-5 text-left transition-colors duration-150 hover:border-[var(--section-border)]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--primary)]">
                      {cardFlipped ? "Answer" : "Prompt · Card 1 of 12"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <RotateCw className="h-3.5 w-3.5" />
                      Tap to flip
                    </span>
                  </div>
                  <p className="font-display my-4 text-lg font-medium leading-relaxed text-foreground sm:text-xl">
                    {cardFlipped
                      ? "Le Chatelier's Principle states that when a dynamic equilibrium is disturbed by changing conditions, the system shifts to counteract the change."
                      : "State Le Chatelier's Principle in your own words."}
                  </p>
                  <p className="text-xs text-muted">
                    Chemistry Workspace &middot; Active Recall Deck
                  </p>
                </button>
              ) : null}

              {activeTab === "plan" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted">
                      Today&apos;s Focus Blocks
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--primary)]">
                      {planItems.filter((i) => i.done).length}/{planItems.length}{" "}
                      completed
                    </span>
                  </div>
                  {planItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => togglePlan(item.id)}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--panel-hover)]"
                    >
                      <span className="flex items-center gap-3 text-sm font-medium">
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
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
                        {item.time}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
