"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { useAuth } from "@/components/providers/auth-provider";
import { useStudyTime } from "@/components/providers/study-time-provider";
import { WelcomeHero } from "@/components/dashboard/welcome-hero";
import { LearningCalendarStreak } from "@/components/dashboard/learning-calendar-streak";
import { TodaysPlanSection } from "@/components/dashboard/todays-plan-section";
import { QuickLaunchReset } from "@/components/dashboard/quick-launch-reset";
import { WeakTopicsPractice } from "@/components/dashboard/weak-topics-practice";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import {
  buildDayActivityMap,
  computeStreakSummary,
  toLocalDateKey,
  type StreakSummary,
} from "@/lib/dashboard-calendar";
import {
  plannerApi,
  progressApi,
  STUDYWEB_STREAK_EXTENDED_EVENT,
  studyQueueApi,
  workspacesApi,
  type PlannerTaskRecord,
  type ProgressPayload,
  type UnifiedStudyQueue,
} from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { Flame, FolderKanban, LayoutDashboard, ClipboardList } from "lucide-react";

const EMPTY_STREAK: StreakSummary = {
  currentStreak: 0,
  longestStreak: 0,
  activeDaysThisMonth: 0,
  totalActiveDays: 0,
  activeToday: false,
  weekDays: [],
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { todaySeconds, goalMinutes } = useStudyTime();
  const prefersReduced = useReducedMotion();
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [todayTasks, setTodayTasks] = useState<PlannerTaskRecord[]>([]);
  const [weekTasks, setWeekTasks] = useState<PlannerTaskRecord[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [studyQueue, setStudyQueue] = useState<UnifiedStudyQueue | null>(null);

  const [monthOverride, setMonthOverride] = useState<{
    year: number;
    month: number;
  } | null>(null);
  const [selectedDateOverride, setSelectedDateOverride] = useState<string | null>(
    null
  );

  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());
  }, []);

  const viewYear = monthOverride?.year ?? (today ? today.getFullYear() : null);
  const viewMonth = monthOverride?.month ?? (today ? today.getMonth() : null);
  const todayKey = today ? toLocalDateKey(today) : null;
  const selectedDateKey = selectedDateOverride ?? todayKey ?? "";

  const loadDashboardData = useCallback(async () => {
    const [progressRes, todayRes, weekRes, wsRes, queueRes] = await Promise.allSettled([
      progressApi.get(),
      plannerApi.listToday(),
      plannerApi.listWeek(),
      workspacesApi.list({ archived: "active" }),
      studyQueueApi.get(),
    ]);
    if (progressRes.status === "fulfilled") {
      setProgress(progressRes.value);
    }
    if (todayRes.status === "fulfilled") {
      setTodayTasks(todayRes.value.tasks);
    }
    if (weekRes.status === "fulfilled") {
      setWeekTasks(weekRes.value.tasks);
    }
    if (wsRes.status === "fulfilled") {
      setWorkspaces(wsRes.value.workspaces);
    }
    if (queueRes.status === "fulfilled") {
      setStudyQueue(queueRes.value);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [progressRes, todayRes, weekRes, wsRes, queueRes] = await Promise.allSettled([
        progressApi.get(),
        plannerApi.listToday(),
        plannerApi.listWeek(),
        workspacesApi.list({ archived: "active" }),
        studyQueueApi.get(),
      ]);
      if (cancelled) return;
      if (progressRes.status === "fulfilled") {
        setProgress(progressRes.value);
      }
      if (todayRes.status === "fulfilled") {
        setTodayTasks(todayRes.value.tasks);
      }
      if (weekRes.status === "fulfilled") {
        setWeekTasks(weekRes.value.tasks);
      }
      if (wsRes.status === "fulfilled") {
        setWorkspaces(wsRes.value.workspaces);
      }
      if (queueRes.status === "fulfilled") {
        setStudyQueue(queueRes.value);
      }
    }
    void init();
    const onStreakUpdated = () => {
      void loadDashboardData();
    };
    window.addEventListener(STUDYWEB_STREAK_EXTENDED_EVENT, onStreakUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(STUDYWEB_STREAK_EXTENDED_EVENT, onStreakUpdated);
    };
  }, [loadDashboardData]);

  const activityMap = useMemo(() => {
    const mergedStudyTimeByDate = {
      ...(user?.preferences?.studyTimeByDate || {}),
      ...(todayKey
        ? {
            [todayKey]: Math.max(
              user?.preferences?.studyTimeByDate?.[todayKey] ?? 0,
              todaySeconds
            ),
          }
        : {}),
    };
    return buildDayActivityMap({
      activities: progress?.recentActivity,
      activityDates: progress?.activityDates,
      tasks: weekTasks.length > 0 ? weekTasks : todayTasks,
      studyTimeByDate: mergedStudyTimeByDate,
      streakCompletedDates: user?.preferences?.streakCompletedDates,
      dailyGoalMinutes: goalMinutes,
      todayKey,
      strictDailyGoalForToday: true,
    });
  }, [
    progress?.recentActivity,
    progress?.activityDates,
    weekTasks,
    todayTasks,
    user?.preferences?.studyTimeByDate,
    user?.preferences?.streakCompletedDates,
    goalMinutes,
    todayKey,
    todaySeconds,
  ]);

  const streak = useMemo(
    () => (today ? computeStreakSummary(activityMap, today) : EMPTY_STREAK),
    [activityMap, today]
  );

  const preferredWorkspace = useMemo(
    () =>
      workspaces.find((w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0) ??
      workspaces[0] ??
      null,
    [workspaces]
  );

  const firstName = (user?.name || "Student").split(" ")[0];
  const pendingTasks = todayTasks.filter((t) => t.status !== "Done");
  const doneCount = todayTasks.length - pendingTasks.length;

  async function handleCycleTaskStatus(task: PlannerTaskRecord) {
    const order = ["Pending", "In Progress", "Done"] as const;
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    await plannerApi.update(task._id, { status: next });
    await loadDashboardData();
  }

  async function handleAddTodayTask(title: string, scheduledTime: string) {
    await plannerApi.create({
      title,
      scheduledTime,
      dueDate: new Date().toISOString(),
    });
    await loadDashboardData();
  }

  async function handleResetRecent() {
    await progressApi.clearActivities();
    await loadDashboardData();
  }

  function handleResetCalendarToToday() {
    setMonthOverride(null);
    setSelectedDateOverride(null);
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Dashboard"
          subtitle="Your daily study overview, calendar, streak, and plan"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
        {/* Dashboard Studio Header Stats — fills the width like Settings bento rail */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Study streak
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {streak.currentStreak}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {streak.currentStreak === 1 ? "day" : "days"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-500/25 bg-orange-500/12 text-orange-600">
                <Flame className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {streak.activeToday ? "You're on a streak today" : "Start a study session to extend it"}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Daily study goal
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {goalMinutes}m
                  </span>
                  <span className="text-sm font-medium text-muted">target today</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--primary)]/20 bg-[var(--primary)]/10 text-[var(--primary)]">
                <LayoutDashboard className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {todaySeconds >= goalMinutes * 60
                ? "Goal completed for today"
                : `${Math.max(0, goalMinutes * 60 - todaySeconds)}s remaining`}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Tasks today
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {todayTasks.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {doneCount} done · {pendingTasks.length} pending
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <ClipboardList className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {pendingTasks.length === 0
                ? "All caught up for today"
                : `${pendingTasks.length} task${pendingTasks.length === 1 ? "" : "s"} remaining`}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Active workspaces
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {workspaces.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {workspaces.length === 1 ? "workspace" : "workspaces"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-500/25 bg-purple-500/12 text-purple-600">
                <FolderKanban className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {preferredWorkspace ? preferredWorkspace.name : "Create your first workspace"}
            </p>
          </GlassCard>
        </div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0.85, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <WelcomeHero
            firstName={firstName}
            today={today}
            currentStreak={streak.currentStreak}
            activeToday={streak.activeToday}
            pendingCount={pendingTasks.length}
            doneCount={doneCount}
            totalTasksCount={todayTasks.length}
            nextTaskTitle={pendingTasks[0]?.title}
          />
        </motion.div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <LearningCalendarStreak
              today={today}
              viewYear={viewYear}
              viewMonth={viewMonth}
              selectedDateKey={selectedDateKey}
              onChangeMonth={(year, month) => {
                setMonthOverride({ year, month });
              }}
              onSelectDate={(dateKey) => setSelectedDateOverride(dateKey)}
              onResetToToday={handleResetCalendarToToday}
              activityMap={activityMap}
              streak={streak}
            />
          </div>

          <div className="lg:col-span-5">
            <FeatureErrorBoundary
              title="Practice panel unavailable"
              description="Your other dashboard tools continue working normally."
              resetLabel="Reload practice panel"
            >
              <WeakTopicsPractice
                weakTopics={progress?.weakTopicDetails ?? []}
                preferredWorkspace={preferredWorkspace}
                quizzesCompleted={progress?.stats.quizzesCompleted ?? 0}
                dueFlashcardCount={studyQueue?.dueCount ?? 0}
              />
            </FeatureErrorBoundary>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <TodaysPlanSection
              tasks={todayTasks}
              onCycleStatus={handleCycleTaskStatus}
              onAddTask={handleAddTodayTask}
            />
          </div>

          <div className="lg:col-span-5">
            <QuickLaunchReset
              recentActivity={progress?.recentActivity ?? []}
              onResetRecent={handleResetRecent}
              onResetView={handleResetCalendarToToday}
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
