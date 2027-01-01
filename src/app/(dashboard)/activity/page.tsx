"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity as ActivityIcon,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QuizRowSkeletonList, SkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { SlidingTabContent, SlidingTabs, useSlidingTabState } from "@/components/ui/sliding-tabs";
import { progressApi } from "@/lib/api";

const PAGE_SIZE = 10;
const ACTIVITY_TAB_ORDER = ["all", "notes", "quizzes", "flashcards", "planner"] as const;

type ActivityCategory = "all" | "notes" | "quizzes" | "flashcards" | "planner";

type ActivityItem = {
  id?: string;
  action: string;
  subject: string;
  time: string;
};

function classifyActivity(item: ActivityItem): Exclude<ActivityCategory, "all"> | "other" {
  const action = (item.action || "").toLowerCase();
  const haystack = `${action} ${item.subject || ""}`.toLowerCase();

  if (action.includes("task") || action.includes("plan") || action.includes("schedule")) {
    return "planner";
  }
  if (action.includes("quiz") || action.includes("score") || action.includes("drill")) {
    return "quizzes";
  }
  if (action.includes("flashcard") || action.includes("deck")) {
    return "flashcards";
  }
  if (action.includes("note") || action.includes("upload") || action.includes("summar")) {
    return "notes";
  }

  if (haystack.includes("quiz") || haystack.includes("score") || haystack.includes("drill")) {
    return "quizzes";
  }
  if (haystack.includes("flashcard") || haystack.includes("deck")) return "flashcards";
  if (haystack.includes("task") || haystack.includes("plan") || haystack.includes("schedule")) {
    return "planner";
  }
  if (haystack.includes("note") || haystack.includes("upload") || haystack.includes("summar")) {
    return "notes";
  }
  return "other";
}

function resolveActivityDestination(item: ActivityItem): { href: string; label: string } {
  const cat = classifyActivity(item);
  switch (cat) {
    case "quizzes":
      return { href: "/quizzes", label: "Quizzes" };
    case "flashcards":
      return { href: "/flashcards", label: "Flashcards" };
    case "planner":
      return { href: "/planner", label: "Planner" };
    case "notes":
      return { href: "/workspace", label: "Workspaces" };
    default:
      return { href: "/dashboard", label: "Dashboard" };
  }
}

function exportActivitiesCsv(rows: ActivityItem[]): void {
  if (typeof window === "undefined" || rows.length === 0) return;
  const escape = (val: string) => `"${(val || "").replace(/"/g, '""')}"`;
  const lines = [
    ["Category", "Action", "Subject", "Timestamp"].join(","),
    ...rows.map((item) =>
      [
        escape(classifyActivity(item)),
        escape(item.action),
        escape(item.subject),
        escape(item.time),
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `studyweb-activity-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ActivityCategoryIcon({ item }: { item: ActivityItem }) {
  const kind = classifyActivity(item);
  if (kind === "quizzes") return <ClipboardCheck className="h-4 w-4" />;
  if (kind === "flashcards") return <Layers className="h-4 w-4" />;
  if (kind === "planner") return <CalendarDays className="h-4 w-4" />;
  if (kind === "notes") return <FileText className="h-4 w-4" />;
  return <Sparkles className="h-4 w-4" />;
}

function timeAgo(iso: string) {
  if (typeof window === "undefined") return "";
  const diff = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function ActivityPage() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, categoryDir, setCategory] = useSlidingTabState<ActivityCategory>(
    "all",
    ACTIVITY_TAB_ORDER
  );
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await progressApi.get();
      setItems(data.recentActivity || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, category]);

  async function clearAll() {
    setClearing(true);
    setError("");
    try {
      await progressApi.clearActivities();
      setItems([]);
      setPage(1);
      setConfirmClear(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not clear activity");
    } finally {
      setClearing(false);
    }
  }

  const counts = useMemo(() => {
    const map = { notes: 0, quizzes: 0, flashcards: 0, planner: 0 };
    for (const item of items) {
      const kind = classifyActivity(item);
      if (kind !== "other") map[kind] += 1;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && classifyActivity(item) !== category) return false;
      if (!q) return true;
      return (
        item.action.toLowerCase().includes(q) || item.subject.toLowerCase().includes(q)
      );
    });
  }, [items, search, category]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));

  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Recent Activity"
          subtitle="Chronological log of your notes, quizzes, decks, and tasks"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-3 sm:space-y-4">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <GlassCard className="p-3.5 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 border-b border-[var(--panel-divider)] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0 max-w-full">
                <SlidingTabs<ActivityCategory>
                  layoutId="activity-category-pill"
                  value={category}
                  onChange={setCategory}
                  size="sm"
                  ariaLabel="Filter activity by category"
                  items={[
                    { value: "all", label: "All", count: items.length },
                    { value: "notes", label: "Notes", count: counts.notes },
                    { value: "quizzes", label: "Quizzes", count: counts.quizzes },
                    { value: "flashcards", label: "Decks", count: counts.flashcards },
                    { value: "planner", label: "Planner", count: counts.planner },
                  ]}
                />
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:w-52">
                  <Search className="pointer-events-none absolute left-3 z-10 h-4 w-4 -translate-y-1/2 top-1/2 text-muted sm:h-3.5 sm:w-3.5" />
                  <input
                    type="search"
                    placeholder="Search events…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-3 text-base text-foreground backdrop-blur-md outline-none placeholder:text-muted focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-9 sm:pl-8 sm:text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="activity-export-csv"
                    className="h-11 w-full gap-1.5 sm:h-8 sm:w-auto"
                    disabled={filteredItems.length === 0}
                    onClick={() => exportActivitiesCsv(filteredItems)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-testid="activity-clear-btn"
                    className="h-11 w-full sm:h-8 sm:w-auto"
                    disabled={clearing || items.length === 0}
                    onClick={() => setConfirmClear(true)}
                  >
                    Clear all
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <SlidingTabContent activeKey={category} direction={categoryDir}>
            <SkeletonHandoff
              loading={loading}
              skeleton={<QuizRowSkeletonList count={5} />}
            >
            {filteredItems.length === 0 ? (
              <div className="py-10 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                  <ActivityIcon className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {items.length === 0 ? "No activity yet" : "No matching activity"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {items.length === 0
                    ? "Events appear automatically as you upload notes, take quizzes, and finish tasks."
                    : "Try clearing your search or switching category filters."}
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-[var(--panel-divider)]">
                  {pageItems.map((item) => {
                    const dest = resolveActivityDestination(item);
                    return (
                      <li
                        key={item.id || `${item.action}-${item.time}`}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground">
                            <ActivityCategoryIcon item={item} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 break-words text-sm font-medium text-foreground sm:truncate">
                              {item.action}
                            </p>
                            <p className="line-clamp-2 break-words text-xs text-muted sm:truncate">
                              {item.subject}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="font-mono text-xs tabular-nums text-muted">
                            {timeAgo(item.time)}
                          </span>
                          <Link
                            href={dest.href}
                            prefetch={false}
                            title={`Open ${dest.label}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
                          >
                            <span className="hidden sm:inline">{dest.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {filteredItems.length > PAGE_SIZE ? (
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--panel-divider)] pt-3.5">
                    <span className="mr-1 font-mono text-xs tabular-nums text-muted">
                      Page {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
            </SkeletonHandoff>
          </SlidingTabContent>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all study activity?"
        description="This removes every entry from your recent study history timeline across quizzes, flashcards, notes, and planner tasks."
        confirmLabel={clearing ? "Clearing…" : "Clear history"}
        cancelLabel="Cancel"
        destructive
        confirming={clearing}
        onConfirm={() => void clearAll()}
        onCancel={() => {
          if (!clearing) setConfirmClear(false);
        }}
      />
    </PageShell>
  );
}
