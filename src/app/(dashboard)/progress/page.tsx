"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCw } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { ActivitySubNav } from "@/components/activity/activity-subnav";
import { GlassCard } from "@/components/ui/glass-card";
import {
  ProgressRing,
  WeeklyActivityChart,
  WeeklyStudyBar,
} from "@/components/charts/lazy-charts";
import { progressApi } from "@/lib/api";
import { computeMasteryGemTier } from "@/lib/phase2-motion";

const TapToUnlockMasteryGem = dynamic(
  () => import("@/components/ui/mastery-gem").then((m) => m.TapToUnlockMasteryGem),
  { ssr: false }
);
const StaggeredFlipCard = dynamic(
  () => import("@/components/ui/staggered-flip-card").then((m) => m.StaggeredFlipCard),
  { ssr: false }
);

const GEM_MILESTONES = [
  { label: "Quartz", score: 0 },
  { label: "Sapphire", score: 30 },
  { label: "Amethyst", score: 58 },
  { label: "Emerald", score: 78 },
  { label: "Diamond", score: 92 },
] as const;

function topicBarColor(score: number) {
  if (score >= 70) return "bg-emerald-600/80 dark:bg-emerald-400/80";
  if (score >= 50) return "bg-amber-600/80 dark:bg-amber-400/80";
  return "bg-red-600/80 dark:bg-red-400/80";
}

export default function ProgressPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof progressApi.get>> | null>(
    () => progressApi.peek() ?? null
  );
  const [cascadeKey, setCascadeKey] = useState(0);

  useEffect(() => {
    const cached = progressApi.peek();
    if (cached) setData(cached);
    progressApi.get().then(setData).catch(() => {});
  }, []);

  const s = data?.stats;
  const weakTopics = data?.weakTopicDetails ?? [];
  const weakPreview = weakTopics.slice(0, 5);

  const overall = s?.overallProgress || 0;
  const avgQuiz = s?.averageScore || 0;
  const cardsStudied = s?.flashcardsStudied || 0;
  const notesCount = s?.notesCount || 0;
  const quizzesTaken = s?.quizzesCompleted || 0;
  const studyHours = s?.studyHours || 0;

  // Derive real mastery score from actual learning signals
  const masteryScore = useMemo(() => {
    const weighted = overall * 0.55 + avgQuiz * 0.45;
    return Math.round(Math.max(0, Math.min(100, weighted || overall || avgQuiz)));
  }, [overall, avgQuiz]);

  const currentTier = useMemo(() => computeMasteryGemTier(masteryScore), [masteryScore]);
  const nextMilestone = GEM_MILESTONES.find((m) => m.score > masteryScore) ?? null;

  const metrics = [
    {
      id: "overall",
      label: "Overall progress",
      ringLabel: "Overall",
      value: overall,
      statLine: `${studyHours}h logged total`,
      detail:
        overall >= 75
          ? "You are ahead of schedule across active modules. Keep maintaining your daily cadence."
          : "Complete one more quiz or flashcard block today to accelerate overall growth.",
      target: overall >= 100 ? "Peak reached" : `${Math.min(100, overall + 15)}% next milestone`,
    },
    {
      id: "quizzes",
      label: "Quiz mastery",
      ringLabel: "Average",
      value: avgQuiz,
      statLine: `${quizzesTaken} ${quizzesTaken === 1 ? "quiz" : "quizzes"} completed`,
      detail:
        avgQuiz >= 80
          ? "Strong recall under timed pressure. Revisit edge-case questions to lock in 100%."
          : "Retest weak topics from the analysis list below to raise your rolling average.",
      target: avgQuiz >= 92 ? "Diamond tier precision" : `${nextMilestone?.score ?? 92}% target band`,
    },
    {
      id: "cards",
      label: "Flashcard retention",
      ringLabel: "Cards",
      value: Math.min(100, cardsStudied * 2),
      statLine: `${cardsStudied} cards reviewed`,
      detail:
        cardsStudied >= 25
          ? "Active recall sessions are reinforcing long-term memory curves steadily."
          : "Swipe through 10 quick cards daily to build durable spaced-repetition streaks.",
      target: `${Math.max(0, 50 - cardsStudied)} cards to full ring`,
    },
    {
      id: "notes",
      label: "Library coverage",
      ringLabel: "Notes",
      value: Math.min(100, notesCount * 15),
      statLine: `${notesCount} ${notesCount === 1 ? "note" : "notes"} indexed`,
      detail:
        notesCount >= 5
          ? "Rich note coverage keeps your Summariser briefs and Voice Tutor deeply grounded."
          : "Upload slides or lecture notes to unlock tighter briefs and grounded Q&A.",
      target: `${Math.max(0, 7 - notesCount)} notes to 100%`,
    },
  ];

  return (
    <PageShell
      header={<TopBar title="Progress" subtitle="Analytics, trends, and mastery insights" />}
      inset
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-4 pb-3 sm:pb-2">
        <ActivitySubNav />

        {/* Mastery Vault Hero with Tap-to-Unlock Gem */}
        <GlassCard className="p-5 sm:p-6">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted">
                  Mastery vault · {currentTier.label}
                </p>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl [text-wrap:balance]">
                  Your study momentum, cast in crystal
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-muted">
                  Tap your Mastery Gem to crack the seal and reveal your earned tier, or tap any stat card below to flip for a closer breakdown.
                </p>
              </div>

              {/* Clean tier progress track */}
              <div className="max-w-xl space-y-2">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-medium text-foreground">
                    Tier progression
                  </span>
                  <span className="font-mono tabular-nums">
                    {nextMilestone
                      ? `${nextMilestone.score - masteryScore}% to ${nextMilestone.label}`
                      : "Highest tier unlocked"}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.max(4, masteryScore)}%`,
                      background: `linear-gradient(90deg, ${currentTier.palette.facetDeep}, ${currentTier.palette.facetMid}, ${currentTier.palette.rim})`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  {GEM_MILESTONES.map((m) => (
                    <span
                      key={m.label}
                      className={
                        masteryScore >= m.score
                          ? "font-semibold text-foreground"
                          : "opacity-65"
                      }
                    >
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted">
                <span className="font-mono tabular-nums">{quizzesTaken} quizzes</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{cardsStudied} cards</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{studyHours}h study time</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setCascadeKey((k) => k + 1)}
                  className="inline-flex min-h-11 items-center gap-1.5 font-medium text-[var(--primary)] transition hover:underline sm:min-h-0"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Replay card cascade
                </button>
              </div>
            </div>

            <div className="flex justify-center lg:min-w-[248px] lg:border-l lg:border-[var(--panel-divider)] lg:pl-8">
              <TapToUnlockMasteryGem
                score={masteryScore}
                size="lg"
                surface="adaptive"
                testId="progress-mastery-gem"
              />
            </div>
          </div>
        </GlassCard>

        {/* Staggered 3D Flip-Card KPI Grid */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((item, idx) => (
            <StaggeredFlipCard
              key={item.id}
              index={idx}
              cascadeKey={cascadeKey}
              testId={`progress-flip-card-${item.id}`}
              ariaLabel={`${item.label} ${item.value} percent`}
              className="min-h-[228px]"
              front={
                <div className="flex h-full flex-col items-center justify-between py-1">
                  <p className="text-xs font-medium text-muted">
                    {item.label}
                  </p>
                  <ProgressRing value={item.value} label={item.ringLabel} />
                  <p className="font-mono text-[11px] tabular-nums text-muted">
                    {item.statLine}
                  </p>
                </div>
              }
              back={
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-[var(--primary)]">
                      {item.label}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                      {item.value}%
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                        style={{ width: `${Math.max(item.value > 0 ? 6 : 0, Math.min(100, item.value))}%` }}
                      />
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-muted">
                      {item.detail}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--panel-divider)] pt-2.5 text-[11px]">
                    <span className="font-mono tabular-nums text-foreground">
                      {item.target}
                    </span>
                    <span className="text-muted">Tap to flip back</span>
                  </div>
                </div>
              }
            />
          ))}
        </div>

        <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-2">
          <GlassCard className="min-w-0 p-3.5 sm:p-5 lg:h-full">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-foreground">Activity trend</h2>
              <p className="mt-0.5 text-xs text-muted">Daily study events across the last week</p>
            </div>
            <WeeklyActivityChart data={data?.trends.activity} />
          </GlassCard>
          <GlassCard className="min-w-0 p-3.5 sm:p-5 lg:h-full">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-foreground">Study time</h2>
              <p className="mt-0.5 text-xs text-muted">Focused minutes logged per day</p>
            </div>
            <WeeklyStudyBar data={data?.trends.studyTime} />
          </GlassCard>
        </div>

        <GlassCard className="p-3.5 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Weak topic analysis</h2>
              <p className="mt-0.5 text-xs text-muted">
                Lowest-scoring quiz topics prioritised for review
              </p>
            </div>
            <Link
              href="/progress/weak-topics"
              prefetch={false}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
              aria-label="View all weak topics"
              title="View all weak topics"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <ul className="space-y-3.5">
            {weakPreview.length === 0 ? (
              <li className="py-4 text-sm text-muted">
                Complete quizzes to surface topics that need extra practice.
              </li>
            ) : (
              weakPreview.map((t) => (
                <li key={t.quizId}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <Link
                      href={`/quizzes/${t.quizId}`}
                      prefetch={false}
                      className="min-w-0 flex-1 truncate font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      {t.topic}
                    </Link>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <Link
                        href="/progress/weak-topics"
                        prefetch={false}
                        className="inline-flex min-h-11 items-center px-1.5 text-xs font-medium text-[var(--primary)] hover:underline sm:min-h-0 sm:px-0"
                      >
                        Practice
                      </Link>
                      <span className="font-mono text-xs tabular-nums text-muted">
                        {t.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${topicBarColor(t.score)}`}
                      style={{ width: `${t.score}%` }}
                    />
                  </div>
                </li>
              ))
            )}
          </ul>
        </GlassCard>
      </div>
    </PageShell>
  );
}
