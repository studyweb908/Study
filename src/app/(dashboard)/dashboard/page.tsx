"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { WelcomeHero } from "@/components/dashboard/welcome-hero";
import { LearningCalendarStreak } from "@/components/dashboard/learning-calendar-streak";
import { TodaysPlanSection } from "@/components/dashboard/todays-plan-section";
import { QuickLaunchReset } from "@/components/dashboard/quick-launch-reset";
import {
  buildDayActivityMap,
  computeStreakSummary,
  toLocalDateKey,
} from "@/lib/dashboard-calendar";
import {
  plannerApi,
  progressApi,
  type PlannerTaskRecord,
  type ProgressPayload,
} from "@/lib/api";

export default function DashboardPage() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [todayTasks, setTodayTasks] = useState<PlannerTaskRecord[]>([]);
  const [weekTasks, setWeekTasks] = useState<PlannerTaskRecord[]>([]);

  const now = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(() => now.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(
    () => toLocalDateKey(now) ?? ""
  );

  const loadDashboardData = useCallback(async () => {
    const [progressRes, todayRes, weekRes] = await Promise.allSettled([
      progressApi.get(),
      plannerApi.listToday(),
      plannerApi.listWeek(),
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
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [progressRes, todayRes, weekRes] = await Promise.allSettled([
        progressApi.get(),
        plannerApi.listToday(),
        plannerApi.listWeek(),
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
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const activityMap = useMemo(
    () =>
      buildDayActivityMap({
        activities: progress?.recentActivity,
        activityDates: progress?.activityDates,
        tasks: weekTasks.length > 0 ? weekTasks : todayTasks,
      }),
    [progress?.recentActivity, progress?.activityDates, weekTasks, todayTasks]
  );

  const streak = useMemo(
    () => computeStreakSummary(activityMap, new Date()),
    [activityMap]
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
    const current = new Date();
    setViewYear(current.getFullYear());
    setViewMonth(current.getMonth());
    setSelectedDateKey(toLocalDateKey(current) ?? "");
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
      <div className="mx-auto max-w-7xl space-y-6 pb-8">
        <WelcomeHero
          firstName={firstName}
          currentStreak={streak.currentStreak}
          activeToday={streak.activeToday}
          pendingCount={pendingTasks.length}
          doneCount={doneCount}
          totalTasksCount={todayTasks.length}
          nextTaskTitle={pendingTasks[0]?.title}
        />

        <LearningCalendarStreak
          viewYear={viewYear}
          viewMonth={viewMonth}
          selectedDateKey={selectedDateKey}
          onChangeMonth={(year, month) => {
            setViewYear(year);
            setViewMonth(month);
          }}
          onSelectDate={setSelectedDateKey}
          onResetToToday={handleResetCalendarToToday}
          activityMap={activityMap}
          streak={streak}
        />

        <TodaysPlanSection
          tasks={todayTasks}
          onCycleStatus={handleCycleTaskStatus}
          onAddTask={handleAddTodayTask}
        />

        <QuickLaunchReset
          recentActivity={progress?.recentActivity ?? []}
          onResetRecent={handleResetRecent}
          onResetView={handleResetCalendarToToday}
        />
      </div>
    </PageShell>
  );
}
