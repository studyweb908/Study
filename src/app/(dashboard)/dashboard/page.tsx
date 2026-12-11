"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutGrid,
  MessageSquare,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Star,
  Sun,
  Users,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { notesApi, progressApi, type NoteRecord } from "@/lib/api";
import {
  buildStackedActivityColumns,
  buildStudyModuleCards,
  DASHBOARD_CATEGORIES,
  filterStudyModules,
  type DashboardCategory,
  type PastelTone,
} from "@/lib/dashboard-modules";
import { cn } from "@/lib/utils";

const categoryIcons: Record<DashboardCategory, React.ComponentType<{ className?: string }>> = {
  All: LayoutGrid,
  Notes: FileText,
  "AI & Voice": MessageSquare,
  Practice: ClipboardCheck,
  Planning: CalendarDays,
  Groups: Users,
};

const moduleIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  assistant: MessageSquare,
  quizzes: ClipboardCheck,
  flashcards: Layers,
  notes: BookOpen,
  summariser: Sparkles,
  "mind-maps": LayoutGrid,
  "voice-tutor": Mic,
  planner: CalendarDays,
  progress: Star,
  groups: Users,
};

const pastelSurface: Record<PastelTone, string> = {
  rose: "bg-[var(--pastel-rose)]",
  peach: "bg-[var(--pastel-peach)]",
  lavender: "bg-[var(--pastel-lavender)]",
  mint: "bg-[var(--pastel-mint)]",
};

const pastelSplit: Record<PastelTone, { base: string; fill: string }> = {
  rose: { base: "var(--pastel-rose)", fill: "var(--pastel-rose-deep)" },
  peach: { base: "var(--pastel-peach)", fill: "var(--pastel-peach-deep)" },
  lavender: { base: "var(--pastel-lavender)", fill: "var(--pastel-lavender-deep)" },
  mint: { base: "var(--pastel-mint)", fill: "var(--pastel-mint-deep)" },
};

const segmentColors = [
  "#b8ebda",
  "#d5ccfb",
  "#fce1c2",
  "#f4c4c6",
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    notifications,
    unreadCount,
    dismissNotification,
    markAllAsRead,
    refreshFromProgress,
  } = useNotifications();

  const [data, setData] = useState<Awaited<ReturnType<typeof progressApi.get>> | null>(null);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [activeCategory, setActiveCategory] = useState<DashboardCategory>("All");
  const [activityMode, setActivityMode] = useState<"Week" | "Year">("Week");
  const [selectedBarIndex, setSelectedBarIndex] = useState<number>(6);

  useEffect(() => {
    progressApi.get().then(setData).catch(() => {});
    notesApi
      .list()
      .then((res) => setNotes(res.notes ?? []))
      .catch(() => {});
  }, []);

  const stats = data?.stats;
  const recentActivity = data?.recentActivity ?? [];
  const recentPreview = recentActivity.slice(0, 4);

  const allModules = useMemo(() => buildStudyModuleCards(stats), [stats]);
  const visibleModules = useMemo(
    () => filterStudyModules(allModules, activeCategory),
    [allModules, activeCategory]
  );

  const activityColumns = useMemo(
    () => buildStackedActivityColumns(data?.trends?.activity, activityMode),
    [data?.trends?.activity, activityMode]
  );

  const studyStreak = Math.max(1, Math.min(7, stats?.notesCount || 2));

  const myStudyCards = useMemo(() => {
    const tones: PastelTone[] = ["rose", "peach", "lavender"];
    if (notes.length > 0) {
      return notes.slice(0, 3).map((note, idx) => ({
        id: note._id,
        category: note.fileType || "Study Note",
        title: note.title,
        subtitle: `${note.pageCount || 1} page${note.pageCount === 1 ? "" : "s"} · Ready for AI`,
        metric: idx === 0 ? `${stats?.averageScore ?? 85}%` : "Active",
        progress: idx === 0 ? Math.max(48, stats?.overallProgress ?? 62) : 44 + idx * 14,
        href: "/notes",
        tone: tones[idx % tones.length],
      }));
    }
    return [
      {
        id: "starter-bio",
        category: "Notes & Quiz",
        title: "Cell Biology & ATP Synthesis",
        subtitle: "12 pages · Ready for AI",
        metric: `${stats?.averageScore ?? 85}%`,
        progress: Math.max(48, stats?.overallProgress ?? 56),
        href: "/notes",
        tone: "rose" as PastelTone,
      },
      {
        id: "starter-algo",
        category: "Flashcards",
        title: "Algorithms & Big-O Complexity",
        subtitle: "8 pages · Active recall deck",
        metric: "Live",
        progress: 42,
        href: "/flashcards",
        tone: "peach" as PastelTone,
      },
    ];
  }, [notes, stats]);

  return (
    <PageShell>
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 px-4 py-4 sm:px-6 sm:py-5 xl:grid-cols-[minmax(0,1fr)_344px] xl:gap-7 xl:px-8 xl:py-6">
        {/* Center Editorial Stage */}
        <div className="min-w-0 space-y-6">
          <div className="space-y-4">
            <h1 className="max-w-lg text-3xl font-semibold leading-[1.08] tracking-tight text-foreground text-balance sm:text-[2.5rem] xl:text-[2.75rem]">
              Invest in your
              <br />
              learning
            </h1>

            {/* Interactive Category Filter Row */}
            <div
              role="tablist"
              aria-label="Study tool categories"
              className="scrollbar-none -mx-1 flex items-center gap-2.5 overflow-x-auto px-1 py-1"
            >
              {DASHBOARD_CATEGORIES.map((category) => {
                const Icon = categoryIcons[category];
                const active = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(category)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-xs font-medium whitespace-nowrap transition-all duration-150",
                      active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                        : "bg-[var(--rail-bg)] text-foreground hover:bg-[var(--panel-hover)]"
                    )}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#141414] shadow-xs">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span>{category}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Most Popular Pastel Grid */}
          <section aria-labelledby="popular-heading" className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="popular-heading" className="text-sm font-semibold text-foreground">
                {activeCategory === "All" ? "Most popular" : activeCategory}
              </h2>
              <Link
                href="/progress"
                className="text-xs font-medium text-muted transition hover:text-foreground"
              >
                View progress
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {visibleModules.map((mod) => {
                const Icon = moduleIcons[mod.id] ?? Sparkles;
                return (
                  <Link
                    key={mod.id}
                    href={mod.href}
                    className={cn(
                      "group relative flex min-h-[178px] flex-col justify-between rounded-[26px] p-5 text-[#141414] transition-transform duration-150 hover:-translate-y-0.5",
                      pastelSurface[mod.tone]
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#141414] shadow-xs">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="truncate text-xs font-medium text-[#141414]/80">
                          {mod.category}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#141414] shadow-xs">
                          <Star className="h-3 w-3 fill-[#f59e0b] text-[#f59e0b]" />
                          {mod.badge}
                        </span>
                        {mod.secondaryBadge ? (
                          <span className="hidden rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#141414] shadow-xs sm:inline-flex">
                            {mod.secondaryBadge}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="my-3.5">
                      <h3 className="text-[1.0625rem] font-semibold leading-snug tracking-tight text-[#141414]">
                        {mod.title}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-[#141414]/70">
                        {mod.subtitle}
                      </p>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/85 text-[#141414] transition-transform group-hover:translate-x-0.5">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Featured Tools & Recent Activity */}
          <section aria-labelledby="featured-heading" className="space-y-3.5 pb-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="featured-heading" className="text-sm font-semibold text-foreground">
                Featured tools &amp; recent activity
              </h2>
              <Link
                href="/activity"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted transition hover:text-foreground"
              >
                All activity
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <div className="rounded-[24px] border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 lg:col-span-3">
                {recentPreview.length === 0 ? (
                  <p className="py-4 text-sm text-muted">
                    Start uploading notes, chatting, or taking a quiz to track your learning feed.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--panel-divider)]">
                    {recentPreview.map((item) => (
                      <li
                        key={`${item.subject}-${item.time}`}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.action}
                          </p>
                          <p className="truncate text-xs text-muted">{item.subject}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                          {timeAgo(item.time)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col justify-between gap-2.5 rounded-[24px] bg-[var(--rail-bg)] p-4 lg:col-span-2">
                <div>
                  <p className="text-xs font-medium text-muted">Quick launch</p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    Continue studying
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/summariser"
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-solid)] px-3 py-2 text-xs font-medium text-foreground shadow-xs transition hover:opacity-85"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Summariser
                  </Link>
                  <Link
                    href="/mind-maps"
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-solid)] px-3 py-2 text-xs font-medium text-foreground shadow-xs transition hover:opacity-85"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Mind Maps
                  </Link>
                  <Link
                    href="/planner"
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-solid)] px-3 py-2 text-xs font-medium text-foreground shadow-xs transition hover:opacity-85"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Planner
                  </Link>
                  <Link
                    href="/voice-tutor"
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-2 text-xs font-medium text-[var(--primary-fg)] shadow-xs transition hover:opacity-90"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Voice
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Profile & Activity Panel (Reference-Matched) */}
        <aside
          aria-label="Profile and study activity"
          className="flex min-w-0 flex-col gap-4 rounded-[28px] border border-[var(--panel-border)] bg-[var(--rail-bg)] p-5"
        >
          {/* Top utility icons (desktop) */}
          <div className="hidden items-center justify-between md:flex">
            <DropdownMenu.Root
              modal={false}
              onOpenChange={(open) => {
                if (open) void refreshFromProgress();
              }}
            >
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-solid)] text-foreground shadow-xs transition hover:scale-105"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#141414] px-1 text-[10px] font-bold text-white dark:bg-[#f6f3ef] dark:text-[#141414]">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="dropdown-panel w-[min(90vw,21rem)]"
                  align="start"
                  sideOffset={8}
                >
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <p className="text-xs font-semibold text-muted">Notifications</p>
                    {notifications.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => markAllAsRead()}
                        className="text-[11px] font-medium text-foreground hover:underline"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-3 pb-3 text-xs text-muted">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <DropdownMenu.Item
                        key={n.id}
                        asChild
                        onSelect={() => dismissNotification(n.id)}
                      >
                        <Link href={n.href || "/activity"} className="dropdown-item block px-3 py-2">
                          <p className="text-xs font-semibold text-foreground">{n.action}</p>
                          <p className="line-clamp-1 text-[11px] text-muted">{n.subject}</p>
                        </Link>
                      </DropdownMenu.Item>
                    ))
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Light mode" : "Dark mode"}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-solid)] text-foreground shadow-xs transition hover:scale-105"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                href="/settings"
                aria-label="Workspace settings"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-solid)] text-foreground shadow-xs transition hover:scale-105"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Centered User Avatar & Name */}
          <div className="flex flex-col items-center text-center">
            <UserAvatar name={user?.name} avatar={user?.avatar} size="lg" />
            <p className="mt-2.5 text-base font-semibold text-foreground">
              {user?.name || "Demo Student"}
            </p>
            <p className="text-xs text-muted">
              {stats?.overallProgress ?? 26}% overall mastery
            </p>
          </div>

          {/* Friends / Study Groups Pill Bar */}
          <Link
            href="/groups"
            className="flex items-center justify-between gap-2 rounded-full bg-[var(--surface-solid)] px-3.5 py-2.5 shadow-xs transition hover:opacity-90"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] text-foreground">
                <Users className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-xs font-semibold tabular-nums text-foreground">
                {studyStreak} day streak · Groups
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex -space-x-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--pastel-rose)] text-[10px] font-semibold text-[#141414] ring-2 ring-[var(--surface-solid)]">
                  A
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--pastel-mint)] text-[10px] font-semibold text-[#141414] ring-2 ring-[var(--surface-solid)]">
                  K
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--pastel-peach)] text-[10px] font-semibold text-[#141414] ring-2 ring-[var(--surface-solid)]">
                  M
                </span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-muted" />
            </div>
          </Link>

          {/* White Activity Card with Pastel Stacked Bars */}
          <div className="rounded-[24px] bg-[var(--surface-solid)] p-4 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted">Activity</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-xl font-bold tabular-nums text-foreground">
                    {stats?.studyHours ?? 5}h
                  </span>
                  <span className="rounded-lg bg-[var(--pastel-peach)] px-2 py-0.5 text-[11px] font-medium text-[#141414]">
                    Great result!
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActivityMode((m) => (m === "Week" ? "Year" : "Week"))}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--rail-bg)] px-3 py-1 text-xs font-medium text-foreground transition hover:opacity-85"
              >
                {activityMode}
              </button>
            </div>

            {/* 7-column Pastel Stacked Bar Chart */}
            <div className="mt-4 grid grid-cols-7 items-end gap-1.5">
              {activityColumns.map((col, idx) => {
                const selected = idx === selectedBarIndex;
                return (
                  <button
                    key={`${activityMode}-${col.label}-${idx}`}
                    type="button"
                    onClick={() => setSelectedBarIndex(idx)}
                    aria-label={`${col.label}: ${col.total} activities`}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl px-0.5 py-1 transition-all",
                      selected
                        ? "border-[1.5px] border-foreground bg-[var(--rail-bg)]/50"
                        : "border border-transparent hover:bg-[var(--panel-hover)]"
                    )}
                  >
                    <div className="flex h-[92px] w-full items-end justify-center px-0.5">
                      <div className="flex w-full max-w-[26px] flex-col-reverse overflow-hidden rounded-xl">
                        {col.segments.map((seg, segIdx) => (
                          <span
                            key={segIdx}
                            style={{
                              height: `${Math.max(8, Math.round(seg * 0.86))}px`,
                              backgroundColor: segmentColors[segIdx],
                            }}
                            className="block w-full"
                          />
                        ))}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                        selected
                          ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "text-muted"
                      )}
                    >
                      {col.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* My Study Materials (My courses slot) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">My study materials</h2>
              <Link href="/notes" className="text-xs font-medium text-muted hover:text-foreground">
                See all
              </Link>
            </div>

            <div className="space-y-2.5">
              {myStudyCards.slice(0, 2).map((card) => {
                const split = pastelSplit[card.tone];
                return (
                  <Link
                    key={card.id}
                    href={card.href}
                    style={{
                      background: `linear-gradient(90deg, ${split.fill} 0%, ${split.fill} ${card.progress}%, ${split.base} ${card.progress}%, ${split.base} 100%)`,
                    }}
                    className="block rounded-[22px] p-4 text-[#141414] transition-transform hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#141414] shadow-xs">
                          <BookOpen className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-[11px] font-medium text-[#141414]/80">
                          {card.category}
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#141414]">
                        <Star className="h-3 w-3 fill-[#f59e0b] text-[#f59e0b]" />
                        {card.metric}
                      </span>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-[#141414]">
                      {card.title}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-[#141414]/70">
                      {card.subtitle}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
