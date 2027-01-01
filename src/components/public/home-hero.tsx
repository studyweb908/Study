"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutDashboard,
  Maximize2,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { SharedPhotoModal } from "@/components/ui/shared-photo-modal";
import {
  SlidingTabContent,
  SlidingTabs,
  useSlidingTabState,
  type SlidingTabItem,
} from "@/components/ui/sliding-tabs";
import { VelocityTiltPhoto } from "@/components/ui/velocity-tilt-photo";
import heroDeskImg from "@/assets/images/studyweb_hero_desk_1797299542206.jpg";
import {
  HERO_TRANSFORM_PRESETS,
  getHeroTransformPreset,
  type HeroOutputMode,
  type HeroSubjectId,
} from "@/lib/home-landing-data";
import { cn } from "@/lib/utils";

const SUBJECT_ORDER: readonly HeroSubjectId[] = ["bio", "cs", "jee", "law"];
const OUTPUT_ORDER: readonly HeroOutputMode[] = ["summary", "quiz", "flashcard"];

const SUBJECT_TABS: SlidingTabItem<HeroSubjectId>[] =
  HERO_TRANSFORM_PRESETS.map((preset) => ({
    value: preset.id,
    label: preset.tabLabel,
    testId: `hero-subject-${preset.id}`,
  }));

const OUTPUT_TABS: SlidingTabItem<HeroOutputMode>[] = [
  {
    value: "summary",
    label: "Summary",
    icon: BookOpenCheck,
    testId: "hero-output-summary",
  },
  {
    value: "quiz",
    label: "Quiz",
    icon: ClipboardCheck,
    testId: "hero-output-quiz",
  },
  {
    value: "flashcard",
    label: "3D Card",
    icon: Layers,
    testId: "hero-output-flashcard",
  },
];

export function HomeHero() {
  const { user, loading } = useAuth();
  const prefersReduced = useReducedMotion();
  const [photoExpanded, setPhotoExpanded] = useState(false);

  const [subjectId, subjectDir, setSubjectId] =
    useSlidingTabState<HeroSubjectId>("bio", SUBJECT_ORDER);
  const [outputMode, outputDir, setOutputMode] =
    useSlidingTabState<HeroOutputMode>("summary", OUTPUT_ORDER);

  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(
    null
  );
  const [heroCardFlipped, setHeroCardFlipped] = useState(false);

  const preset = getHeroTransformPreset(subjectId);

  function handleSelectSubject(next: HeroSubjectId) {
    setSubjectId(next);
    setSelectedQuizOption(null);
    setHeroCardFlipped(false);
  }

  return (
    <section className="px-4 pb-10 pt-8 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left column: Value prop + Primary CTA */}
          <div className="flex min-w-0 flex-col justify-center lg:col-span-5">
            <p className="type-caption font-mono font-semibold uppercase tracking-[0.12em] text-[var(--primary)]">
              StudyWeb · Exam Workspace
            </p>

            <h1 className="type-display font-display mt-3 max-w-xl font-semibold tracking-[-0.025em] text-foreground">
              Turn messy lecture notes into exam-ready mastery.
            </h1>

            <p className="type-body mt-4 max-w-lg text-muted">
              Drop in slides, PDFs, or rough class notes — get a source-cited AI
              Tutor, practice quizzes, 3D flashcards, and a persistent study
              planner in one calm workspace.
            </p>

            <div
              id="hero-primary-cta"
              className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:gap-4"
            >
              {!loading && user ? (
                <Link
                  href="/dashboard"
                  className="type-body inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 font-semibold text-[var(--primary-fg)] shadow-[0_8px_24px_-6px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.24)] transition-transform duration-150 hover:opacity-92 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/signup"
                  className="type-body inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 font-semibold text-[var(--primary-fg)] shadow-[0_8px_24px_-6px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.24)] transition-transform duration-150 hover:opacity-92 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
                >
                  Start Learning Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <Link
                href="#live-preview"
                className="type-body glass-layer-2 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 font-semibold text-foreground transition-colors duration-150 hover:bg-[var(--panel-hover)] active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:w-auto"
              >
                Try interactive sandbox
              </Link>
            </div>

            <div className="type-caption mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--panel-divider)] pt-4 text-muted">
              <span className="font-semibold text-foreground">$0 Free forever tier</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">
                &middot;
              </span>
              <span>Exact slide citations</span>
              <span aria-hidden="true" className="hidden min-[440px]:inline">
                &middot;
              </span>
              <span>Flags &lt;70% weak spots</span>
            </div>
          </div>

          {/* Right column: 1-Tap Before -> After Subject Transformation Showcase */}
          <div className="relative min-w-0 lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-3xl opacity-50 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle at 65% 35%, var(--orb-1), var(--orb-2), transparent 72%)",
              }}
            />

            <div
              data-testid="hero-transform-card"
              className="glass-layer-3 relative min-w-0 overflow-hidden rounded-3xl p-4 sm:p-6"
            >
              {/* Header + Subject Presets */}
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                    <span className="type-caption font-mono font-semibold uppercase tracking-[0.1em] text-[var(--primary)]">
                      1-Tap Transformation
                    </span>
                  </div>
                  <p className="type-body mt-1 truncate font-semibold text-foreground">
                    {preset.workspaceTitle}
                  </p>
                </div>

                <SlidingTabs
                  items={SUBJECT_TABS}
                  value={subjectId}
                  onChange={handleSelectSubject}
                  layoutId="hero-subject-pill"
                  ariaLabel="Select study subject preset"
                  size="sm"
                  className="w-full sm:w-auto"
                />
              </div>

              {/* Before -> After Live Preview Stage */}
              <div className="mt-4 min-w-0 space-y-3">
                {/* BEFORE: Raw messy note */}
                <SlidingTabContent activeKey={`before-${preset.id}`} direction={subjectDir}>
                  <div className="glass-layer-1 rounded-2xl p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-caption inline-flex items-center gap-1.5 font-mono font-semibold uppercase tracking-[0.08em] text-muted">
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        Before · Raw Class Notes
                      </span>
                      <span className="type-caption shrink-0 font-mono font-medium text-muted">
                        {preset.sourceRef}
                      </span>
                    </div>
                    <p className="type-body mt-2 break-words font-mono text-muted">
                      &ldquo;{preset.rawNote}&rdquo;
                    </p>
                  </div>
                </SlidingTabContent>

                {/* AFTER: Structured AI Study Modes */}
                <div className="glass-layer-2 min-w-0 rounded-2xl p-3.5 sm:p-4">
                  <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <span className="type-caption font-mono font-semibold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">
                      After · Exam-Ready Output
                    </span>
                    <SlidingTabs
                      items={OUTPUT_TABS}
                      value={outputMode}
                      onChange={setOutputMode}
                      layoutId="hero-output-pill"
                      ariaLabel="Choose transformed output view"
                      size="sm"
                      className="w-full sm:w-auto"
                    />
                  </div>

                  <SlidingTabContent
                    activeKey={`${preset.id}-${outputMode}`}
                    direction={outputDir}
                    className="mt-3"
                  >
                    {outputMode === "summary" ? (
                      <div className="space-y-2.5">
                        <p className="type-body font-semibold text-foreground">
                          {preset.summaryTitle}
                        </p>
                        <ul className="space-y-2">
                          {preset.summaryPoints.map((point) => (
                            <li
                              key={point}
                              className="type-body flex items-start gap-2 text-muted"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {outputMode === "quiz" ? (
                      <div className="space-y-2.5">
                        <p className="type-body font-semibold text-foreground">
                          {preset.quizQuestion}
                        </p>
                        <div className="grid gap-2">
                          {preset.quizOptions.map((option, idx) => {
                            const picked = selectedQuizOption === idx;
                            const isRight = idx === preset.correctIndex;
                            const showState = selectedQuizOption !== null;
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() => setSelectedQuizOption(idx)}
                                className={cn(
                                  "type-body flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left font-medium transition-colors duration-150 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                                  !showState &&
                                    "glass-layer-1 text-foreground hover:bg-[var(--panel-hover)]",
                                  showState &&
                                    isRight &&
                                    "border border-emerald-500/45 bg-emerald-500/14 text-emerald-800 dark:text-emerald-200",
                                  showState &&
                                    picked &&
                                    !isRight &&
                                    "border border-rose-500/45 bg-rose-500/12 text-rose-800 dark:text-rose-200",
                                  showState &&
                                    !picked &&
                                    !isRight &&
                                    "glass-layer-1 text-muted opacity-75"
                                )}
                              >
                                <span>{option}</span>
                                {showState && isRight ? (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                        {selectedQuizOption !== null ? (
                          <p className="type-caption font-medium text-emerald-700 dark:text-emerald-300">
                            {preset.quizExplanation}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {outputMode === "flashcard" ? (
                      <button
                        type="button"
                        onClick={() => setHeroCardFlipped((prev) => !prev)}
                        aria-pressed={heroCardFlipped}
                        className="glass-layer-1 flex min-h-[124px] w-full flex-col justify-between rounded-xl p-4 text-left transition-colors duration-150 hover:bg-[var(--panel-hover)] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="type-caption font-mono font-semibold uppercase tracking-[0.08em] text-[var(--primary)]">
                            {heroCardFlipped
                              ? "Answer · Active Recall"
                              : "Prompt · Tap to flip"}
                          </span>
                          <RotateCw className="h-3.5 w-3.5 text-muted" />
                        </div>
                        <p className="type-body mt-2 font-semibold text-foreground">
                          {heroCardFlipped
                            ? preset.flashcardBack
                            : preset.flashcardFront}
                        </p>
                      </button>
                    ) : null}
                  </SlidingTabContent>
                </div>
              </div>

              {/* Preserved Tiltable Study Desk Photo Trigger */}
              <div className="mt-3 border-t border-[var(--panel-divider)] pt-3">
                <VelocityTiltPhoto maxDeg={8}>
                  <motion.button
                    type="button"
                    layoutId={prefersReduced ? undefined : "hero-study-photo"}
                    onClick={() => setPhotoExpanded(true)}
                    data-testid="hero-photo-trigger"
                    aria-label="Inspect study workspace photo"
                    className="glass-layer-1 group flex min-h-12 w-full cursor-zoom-in items-center justify-between gap-3 rounded-2xl p-2 pr-3 text-left outline-none transition-colors duration-150 hover:bg-[var(--panel-hover)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-xl border border-[var(--panel-border)]">
                        <Image
                          src={heroDeskImg}
                          alt="Student organizing course notes and study schedule at a sunlit university desk"
                          fill
                          priority
                          referrerPolicy="no-referrer"
                          sizes="96px"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="type-body truncate font-semibold text-foreground">
                          Unified Study Desk
                        </p>
                        <p className="type-caption truncate text-muted">
                          Notes, AI Tutor, Quizzes &amp; Planner by subject
                        </p>
                      </div>
                    </div>
                    <span className="type-caption inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--panel-border)] px-3 py-1.5 font-semibold text-foreground">
                      <Maximize2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                      Inspect
                    </span>
                  </motion.button>
                </VelocityTiltPhoto>
              </div>
            </div>
          </div>
        </div>
      </div>

      <SharedPhotoModal
        open={photoExpanded}
        onClose={() => setPhotoExpanded(false)}
        layoutId="hero-study-photo"
        src={heroDeskImg}
        alt="Student organizing course notes and study schedule at a sunlit university desk"
        title="Unified Study Desk"
        subtitle="Notes, AI Tutor, Quizzes, and Weekly Planner synchronized by subject"
      />
    </section>
  );
}

