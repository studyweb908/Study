"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ClipboardList,
  FileText,
  Flame,
  FolderKanban,
  Layers,
  LayoutDashboard,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { ScrollParallax, ScrollReveal } from "@/components/public/scroll-reveal";
import { FeatureMiniDemo } from "@/components/public/feature-mini-demos";

type PreviewTab = {
  id: string;
  label: string;
  route: string;
  paletteName: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  icon: typeof LayoutDashboard;
  heading: string;
  description: string;
  capabilities: string[];
  workflowNote: string;
};

const PREVIEW_TABS: PreviewTab[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    paletteName: "Royal Indigo Aurora",
    accentBg: "bg-indigo-600 text-white",
    accentText: "text-indigo-700 dark:text-indigo-300",
    accentBorder: "border-indigo-500/30",
    icon: LayoutDashboard,
    heading: "One vibrant command center for your entire study week",
    description:
      "Review study streaks, scheduled blocks, learning calendar activity, quick-launch modules, and recent study actions the moment you sign in.",
    capabilities: [
      "Live stats aggregated from your real notes, quizzes, and tasks",
      "Color-coded Quick Launch tiles previewing every module",
      "Interactive learning calendar and weekly streak tracker",
    ],
    workflowNote: "Primary showpiece destination after login and sign up.",
  },
  {
    id: "ai-tutor",
    label: "AI Tutor",
    route: "/assistant",
    paletteName: "Electric Violet",
    accentBg: "bg-violet-600 text-white",
    accentText: "text-violet-700 dark:text-violet-300",
    accentBorder: "border-violet-500/30",
    icon: MessageSquare,
    heading: "Contextual tutoring grounded in your own materials",
    description:
      "Ask conceptual questions or attach any uploaded note so explanations stay aligned with your lecture slides and textbooks.",
    capabilities: [
      "Attach saved notes for source-grounded replies",
      "Inspect cited excerpts next to every tutor response",
      "Pair with Voice Tutor when you want hands-free revision",
    ],
    workflowNote: "Backed by StudyWeb's server-side AI endpoint.",
  },
  {
    id: "workspace",
    label: "Workspace",
    route: "/workspace",
    paletteName: "Ocean Sapphire",
    accentBg: "bg-sky-600 text-white",
    accentText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-sky-500/30",
    icon: FolderKanban,
    heading: "Dedicated spaces for each subject and exam",
    description:
      "Keep notes, uploaded files, URLs, summaries, quizzes, flashcards, mind maps, and planner tasks grouped cleanly by subject.",
    capabilities: [
      "Search, filter by subject, duplicate, or archive courses",
      "Pin and favorite high-priority study notes",
      "Export and import complete subject workspaces",
    ],
    workflowNote: "Organizes every study tool under one subject umbrella.",
  },
  {
    id: "notes",
    label: "Notes",
    route: "/notes",
    paletteName: "Warm Marigold",
    accentBg: "bg-amber-700 text-white",
    accentText: "text-amber-800 dark:text-amber-300",
    accentBorder: "border-amber-500/30",
    icon: FileText,
    heading: "Upload once, study across every tool",
    description:
      "Store PDFs, documents, presentations, and text files in your library with automatic text extraction ready for AI generation.",
    capabilities: [
      "Upload documents and filter by PDF, Slides, Docs, or Images",
      "Automatic text extraction for downstream summaries and quizzes",
      "Launch AI chat, flashcards, or mind maps from any note",
    ],
    workflowNote: "Feeds directly into AI Assistant, Quizzes, Flashcards, and Mind Maps.",
  },
  {
    id: "quizzes",
    label: "Quizzes",
    route: "/quizzes",
    paletteName: "Vibrant Rose",
    accentBg: "bg-rose-600 text-white",
    accentText: "text-rose-700 dark:text-rose-300",
    accentBorder: "border-rose-500/30",
    icon: ClipboardList,
    heading: "Active recall testing with automatic grading",
    description:
      "Turn lecture notes into practice tests at Easy, Medium, or Hard difficulty and review expected answers immediately.",
    capabilities: [
      "Multiple-choice, true/false, and short-answer questions",
      "Instant scoring with per-question feedback",
      "Attempt history feeds directly into weak-topic analytics",
    ],
    workflowNote: "Scores under 70% automatically surface for targeted revision.",
  },
  {
    id: "flashcards",
    label: "Flashcards",
    route: "/flashcards",
    paletteName: "Tangerine Sunset",
    accentBg: "bg-orange-600 text-white",
    accentText: "text-orange-800 dark:text-orange-300",
    accentBorder: "border-orange-500/30",
    icon: Layers,
    heading: "Rapid Q&A revision decks built from your notes",
    description:
      "Generate flippable flashcard sets from uploaded notes or build custom decks inside workspaces with known/difficult review ratings.",
    capabilities: [
      "Auto-generated question-and-answer revision cards",
      "Flip cards and mark items as known or difficult",
      "Edit cards and manage multiple decks per subject",
    ],
    workflowNote: "Designed for fast daily recall sessions on desktop or mobile.",
  },
];

export function ProductPreviewSection() {
  const [activeId, setActiveId] = useState<string>("dashboard");
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const current =
    PREVIEW_TABS.find((t) => t.id === activeId) ?? PREVIEW_TABS[0];
  const ActiveIcon = current.icon;

  return (
    <section
      id="product-preview"
      className="border-y border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-18 sm:px-6 md:py-22 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
              05 &middot; Interactive Product Preview
            </p>
            <h2 className="font-display mt-2.5 text-balance text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
              Every study section has its own purposeful identity.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Switch tabs below to preview how each module inside StudyWeb blends
              a unified outer frame with its own focused workflow.
            </p>
          </div>
        </ScrollReveal>

        <div
          role="tablist"
          aria-label="StudyWeb module previews"
          className="mt-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = tab.id === current.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(tab.id)}
                className={cn(
                  "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:justify-start sm:px-4",
                  selected
                    ? cn("border-transparent", tab.accentBg)
                    : "border-[var(--panel-border)] bg-[var(--background)] text-foreground hover:bg-[var(--panel-hover)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <ScrollReveal delay={0.08}>
          <div
            role="tabpanel"
            className="mt-8 grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8"
          >
            <div
              className={cn(
                "glass-panel flex flex-col justify-between rounded-2xl border p-6 sm:p-8 lg:col-span-5",
                current.accentBorder
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-xl",
                      current.accentBg
                    )}
                  >
                    <ActiveIcon className="h-5 w-5" />
                  </div>
                  <div className="text-right">
                    <p className={cn("text-xs font-bold", current.accentText)}>
                      {current.paletteName}
                    </p>
                    <span className="font-mono text-[11px] text-muted">
                      {current.route}
                    </span>
                  </div>
                </div>

                <h3 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
                  {current.heading}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                  {current.description}
                </p>

                <ul className="mt-6 space-y-3 border-t border-[var(--panel-divider)] pt-6 text-sm text-foreground">
                  {current.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-col gap-4 border-t border-[var(--panel-divider)] pt-5">
                <p className="text-xs text-muted">{current.workflowNote}</p>
                <Link
                  href={
                    user
                      ? current.route
                      : `/signup?next=${encodeURIComponent(current.route)}`
                  }
                  className={cn(
                    "inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold transition hover:opacity-92",
                    current.accentBg
                  )}
                >
                  {user
                    ? `Open ${current.label}`
                    : `Try ${current.label} in StudyWeb`}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <ScrollParallax offsetY={14} className="lg:col-span-7">
              <div className="glass-panel flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-3 text-xs text-muted">
                  <span className="font-semibold text-foreground">
                    Live Module Stage &middot; {current.label}
                  </span>
                  <span className={cn("font-mono font-semibold", current.accentText)}>
                    {current.paletteName}
                  </span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="my-auto"
                  >
                    {current.id === "dashboard" ? (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-5">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                                Good evening &middot; 7-day streak
                              </p>
                              <p className="font-display mt-1 text-xl font-semibold text-foreground">
                                Welcome back to StudyWeb
                              </p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                              <Flame className="h-5 w-5" />
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {[
                            { name: "AI Tutor", dot: "bg-violet-500" },
                            { name: "Workspaces", dot: "bg-sky-500" },
                            { name: "Smart Notes", dot: "bg-amber-500" },
                            { name: "Quizzes", dot: "bg-rose-500" },
                            { name: "Flashcards", dot: "bg-orange-500" },
                            { name: "Planner", dot: "bg-emerald-500" },
                          ].map((tile) => (
                            <div
                              key={tile.name}
                              className="flex items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--background)] p-3 text-xs font-semibold text-foreground"
                            >
                              <span
                                aria-hidden="true"
                                className={cn("h-2 w-2 rounded-full", tile.dot)}
                              />
                              {tile.name}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="py-4">
                        <FeatureMiniDemo featureId={current.id} />
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
                  <span>Interactive preview — click controls above to test</span>
                  <span className="font-mono">{current.route}</span>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
