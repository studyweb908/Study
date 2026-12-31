"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  GitBranch,
  HelpCircle,
  Layers,
  Sparkles,
} from "lucide-react";
import { ProgressRing, WeeklyActivityChart } from "@/components/charts/lazy-charts";
import { SafeChartBox } from "@/components/charts/study-charts";
import { GlassCard } from "@/components/ui/glass-card";
import type { WorkspaceProgressMetrics } from "@/lib/workspace-types";

export function WorkspaceProgressSection({
  workspaceName,
  progress,
}: {
  workspaceName: string;
  progress: WorkspaceProgressMetrics;
}) {
  const { overallProgress, masteryBreakdown, activityCounts, dailyActivity, quizScoreHistory } =
    progress;

  const weeklyData = dailyActivity.map((d) => ({ day: d.day, value: d.count }));

  const masteryCards = [
    {
      label: "Quiz Performance",
      weight: "45% weight",
      value: masteryBreakdown.quizPerformance,
      detail:
        activityCounts.quizAttemptsCount > 0
          ? `Across ${activityCounts.quizAttemptsCount} graded attempt${activityCounts.quizAttemptsCount === 1 ? "" : "s"}`
          : "Take a quiz in this workspace to measure score mastery",
      icon: HelpCircle,
    },
    {
      label: "Planner Completion",
      weight: "30% weight",
      value: masteryBreakdown.taskCompletion,
      detail:
        activityCounts.plannerTasksTotal > 0
          ? `${activityCounts.plannerTasksCompleted} of ${activityCounts.plannerTasksTotal} tasks completed`
          : "Add and complete workspace tasks to track execution",
      icon: CheckCircle2,
    },
    {
      label: "Flashcard Mastery",
      weight: "25% weight",
      value: masteryBreakdown.flashcardMastery,
      detail:
        activityCounts.flashcardsTotal > 0
          ? `${activityCounts.flashcardsKnown} known · ${activityCounts.flashcardsDifficult} needs review`
          : "Create and review flashcards to track retention",
      icon: Layers,
    },
  ];

  const activityCards = [
    { label: "Study Sessions", value: activityCounts.studySessionsCount, icon: Activity },
    { label: "Rich Notes", value: activityCounts.notesCount, icon: BookOpen },
    { label: "Uploaded Materials", value: activityCounts.materialsCount, icon: BookOpen },
    { label: "Summaries", value: activityCounts.summariesCount, icon: Sparkles },
    { label: "Quizzes Created", value: activityCounts.quizzesCount, icon: HelpCircle },
    { label: "Flashcard Reviews", value: activityCounts.flashcardReviewsCount, icon: Layers },
    { label: "Mind Maps", value: activityCounts.mindMapsCount, icon: GitBranch },
    { label: "Quiz Attempts", value: activityCounts.quizAttemptsCount, icon: Award },
  ];

  return (
    <div className="space-y-4">
      {/* Learning Mastery Header */}
      <GlassCard>
        <div className="grid items-center gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div className="flex flex-col items-center justify-center">
            <ProgressRing value={overallProgress} />
            <p className="mt-2 text-center text-xs font-medium text-muted">
              Verified Learning Mastery
            </p>
          </div>

          <div className="min-w-0 space-y-4">
            <div>
              <h2 className="break-words text-base font-bold text-foreground">
                Progress &amp; Mastery — {workspaceName}
              </h2>
              <p className="mt-1 text-xs text-muted">
                Mastery only advances when you demonstrate learning through graded quiz scores,
                completed planner tasks, and mastered flashcards. Merely opening this workspace
                never inflates your score.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {masteryCards.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <Icon className="h-3.5 w-3.5" />
                        {item.label}
                      </span>
                      <span className="text-[10px]">{item.weight}</span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                      {item.value === null ? "—" : `${item.value}%`}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--panel-border)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all"
                        style={{ width: `${item.value ?? 0}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-muted">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="min-w-0">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-foreground">7-Day Study Activity</h3>
            <p className="text-xs text-muted">
              Real learning actions logged inside this workspace over the last 7 days.
            </p>
          </div>
          <WeeklyActivityChart data={weeklyData} />
        </GlassCard>

        <GlassCard className="min-w-0">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-foreground">Quiz Score History</h3>
            <p className="text-xs text-muted">
              Scores from your most recent graded quiz attempts in this workspace.
            </p>
          </div>
          {quizScoreHistory.length === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] px-4 text-center">
              <Award className="h-7 w-7 text-muted" />
              <p className="mt-2 text-xs font-medium text-foreground">No quiz attempts yet</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Complete a quiz to visualize score progression over time.
              </p>
            </div>
          ) : (
            <SafeChartBox className="h-[220px] w-full min-w-0">
              <ResponsiveContainer width="100%" minWidth={0} height="100%">
                <BarChart data={quizScoreHistory} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="var(--panel-divider)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted)" fontSize={11} tickLine={false} />
                  <YAxis
                    domain={[0, 100]}
                    width={36}
                    stroke="var(--muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="score" fill="var(--chart-bar)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </SafeChartBox>
          )}
        </GlassCard>
      </div>

      {/* Study Activity Volume (distinct from Mastery) */}
      <GlassCard>
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-foreground">Workspace Activity Breakdown</h3>
          <p className="text-xs text-muted">
            Cumulative study artifacts and engagement counts (tracked separately from mastery).
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 min-[340px]:grid-cols-2 sm:grid-cols-4">
          {activityCards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-muted">{item.label}</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-foreground">
                    {item.value}
                  </p>
                </div>
                <Icon className="h-4 w-4 shrink-0 text-muted" />
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
