"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  Mic,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { useAuth } from "@/components/providers/auth-provider";
import {
  buildStackedActivityColumns,
  buildStudyModuleCards,
  DASHBOARD_CATEGORIES,
  filterStudyModules,
  type DashboardCategory,
  type PastelTone,
} from "@/lib/dashboard-modules";
import {
  plannerApi,
  progressApi,
  type PlannerTaskRecord,
  type ProgressPayload,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type ChartPeriod = "Week" | "Year";

const TONE_SURFACE: Record<PastelTone, string> = {
  rose: "border-black/8 bg-[linear-gradient(135deg,rgba(246,201,202,0.44),rgba(255,255,255,0.62))] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(243,193,194,0.14),rgba(28,28,33,0.72))]",
  peach:
    "border-black/8 bg-[linear-gradient(135deg,rgba(251,225,198,0.46),rgba(255,255,255,0.62))] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(246,216,185,0.14),rgba(28,28,33,0.72))]",
  lavender:
    "border-black/8 bg-[linear-gradient(135deg,rgba(220,211,252,0.46),rgba(255,255,255,0.62))] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(214,204,249,0.14),rgba(28,28,33,0.72))]",
  mint: "border-black/8 bg-[linear-gradient(135deg,rgba(198,243,225,0.46),rgba(255,255,255,0.62))] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(191,238,218,0.14),rgba(28,28,33,0.72))]",
};

const SEGMENT_TONES = [
  "bg-[var(--pastel-mint-deep)]",
  "bg-[var(--pastel-lavender-deep)]",
  "bg-[var(--pastel-peach-deep)]",
  "bg-[var(--pastel-rose-deep)]",
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [todayTasks, setTodayTasks] = useState<PlannerTaskRecord[]>([]);
  const [category, setCategory] = useState<DashboardCategory>("All");
  const [period, setPeriod] = useState<ChartPeriod>("Week");

  useEffect(() => {
    progressApi.get().then(setProgress).catch(() => {});
    plannerApi
      .listToday()
      .then(({ tasks }) => setTodayTasks(tasks))
      .catch(() => {});
  }, []);

  const stats = progress?.stats;
  const allModules = useMemo(() => buildStudyModuleCards(stats), [stats]);
  const visibleModules = useMemo(
    () => filterStudyModules(allModules, category),
    [allModules, category]
  );

  const columns = useMemo(
    () => buildStackedActivityColumns(progress?.trends.activity, period),
    [progress?.trends.activity, period]
  );

  const firstName = (user?.name || "Student").split(" ")[0];
  const pendingTasks = todayTasks.filter((t) => t.status !== "Done").slice(0, 4);
  const recentActivity = (progress?.recentActivity ?? []).slice(0, 4);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title={`Welcome back, ${firstName}`}
          subtitle="Your study overview, tools, and daily momentum"
        />
      }
    >
      <div className="space-y-5 pb-4 sm:pb-2">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <GlassCard interactive className="p-4">
            <div className="flex items-center justify-between gap-2 text-muted">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
                Study time
              </span>
              <Clock className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {stats?.studyHours ?? 0}h
            </p>
            <p className="mt-0.5 text-xs text-muted">Focused this week</p>
          </GlassCard>

          <GlassCard interactive className="p-4">
            <div className="flex items-center justify-between gap-2 text-muted">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
                Quiz average
              </span>
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {stats?.averageScore ?? 0}%
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats?.quizzesCompleted ?? 0} quizzes scored
            </p>
          </GlassCard>

          <GlassCard interactive className="p-4">
            <div className="flex items-center justify-between gap-2 text-muted">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
                Cards reviewed
              </span>
              <Layers className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {stats?.flashcardsStudied ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-muted">Active recall streak</p>
          </GlassCard>

          <GlassCard interactive className="p-4">
            <div className="flex items-center justify-between gap-2 text-muted">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
                Library
              </span>
              <BookOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
              {stats?.notesCount ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-muted">Connected study notes</p>
          </GlassCard>
        </div>

        <section className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Study modules</h2>
              <p className="text-xs text-muted">
                Jump into any tool or filter by workflow
              </p>
            </div>
            <SlidingTabs<DashboardCategory>
              layoutId="dashboard-category-tabs"
              value={category}
              onChange={setCategory}
              size="sm"
              ariaLabel="Filter study modules"
              items={DASHBOARD_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
            >
              {visibleModules.map((mod) => (
                <Link
                  key={mod.id}
                  href={mod.href}
                  prefetch={false}
                  className={cn(
                    "group glass-interactive flex min-h-[146px] flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl transition-all",
                    TONE_SURFACE[mod.tone]
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-lg border border-[var(--panel-border)] bg-white/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground dark:bg-black/30">
                        {mod.badge}
                      </span>
                      {mod.secondaryBadge ? (
                        <span className="rounded-lg border border-[var(--panel-border)] bg-white/50 px-2 py-0.5 text-[10px] font-medium text-muted dark:bg-black/25">
                          {mod.secondaryBadge}
                        </span>
                      ) : null}
                    </div>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-white/60 text-foreground/75 transition group-hover:bg-[var(--primary)] group-hover:text-[var(--primary-fg)] dark:bg-black/25">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-sm font-semibold leading-snug text-foreground">
                      {mod.title}
                    </p>
                    <p className="mt-1 text-xs text-muted">{mod.subtitle}</p>
                  </div>
                </Link>
              ))}
            </motion.div>
          </AnimatePresence>
        </section>

        <div className="grid gap-4 lg:grid-cols-12">
          <GlassCard className="p-5 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Learning cadence
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Notes, recall, quizzes, and AI sessions stacked over time
                </p>
              </div>
              <SlidingTabs<ChartPeriod>
                layoutId="dashboard-period-tabs"
                value={period}
                onChange={setPeriod}
                size="sm"
                ariaLabel="Activity timeframe"
                items={[
                  { value: "Week", label: "Week" },
                  { value: "Year", label: "Year" },
                ]}
              />
            </div>

            <div className="grid h-44 grid-cols-7 items-end gap-2.5 pt-4">
              {columns.map((col) => (
                <div
                  key={col.label}
                  className="flex h-full flex-col items-center justify-end gap-2"
                >
                  <div className="flex w-full max-w-[34px] flex-1 flex-col justify-end gap-0.5">
                    {col.segments.map((val, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ scaleY: 0.4, opacity: 0.6 }}
                        animate={{ scaleY: 1, opacity: 1 }}
                        transition={{ duration: 0.25, delay: idx * 0.03 }}
                        style={{ height: `${Math.max(6, Math.round(val * 0.9))}%`, originY: 1 }}
                        className={cn(
                          "w-full rounded-md border border-black/5 dark:border-white/10",
                          SEGMENT_TONES[idx % SEGMENT_TONES.length]
                        )}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[11px] text-muted">{col.label}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          <div className="grid gap-4 lg:col-span-5">
            <GlassCard className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-muted" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Today&apos;s plan
                  </h2>
                </div>
                <Link
                  href="/planner"
                  className="text-xs font-medium text-muted transition hover:text-foreground"
                >
                  Open planner
                </Link>
              </div>
              {pendingTasks.length === 0 ? (
                <p className="py-3 text-xs text-muted">
                  All scheduled tasks are complete. Add a new study session in Planner.
                </p>
              ) : (
                <ul className="space-y-2">
                  {pendingTasks.map((task) => (
                    <li
                      key={task._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="truncate">{task.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted">
                        {task.scheduledTime}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-muted" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Quick launch &amp; recent
                  </h2>
                </div>
                <Link
                  href="/activity"
                  className="text-xs font-medium text-muted transition hover:text-foreground"
                >
                  All activity
                </Link>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-2">
                <Link
                  href="/assistant"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Ask Assistant
                </Link>
                <Link
                  href="/voice-tutor"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
                >
                  <Mic className="h-3.5 w-3.5" />
                  Voice Tutor
                </Link>
              </div>
              {recentActivity.length > 0 ? (
                <ul className="space-y-1.5">
                  {recentActivity.map((item, i) => (
                    <li
                      key={item.id ?? `${item.action}-${i}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="min-w-0 truncate text-foreground/85">
                        {item.action}: <span className="text-muted">{item.subject}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">No recent sessions recorded yet.</p>
              )}
            </GlassCard>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
