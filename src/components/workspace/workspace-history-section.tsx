"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  FileText,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { formatRelativeTime, formatShortDate } from "@/components/workspace/workspace-theme";
import type {
  WorkspaceHistoryEntry,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";

const RESOURCE_ICON: Record<WorkspaceResourceSection, typeof FileText> = {
  overview: History,
  "study-desk": BookOpen,
  notes: FileText,
  summaries: Sparkles,
  quizzes: HelpCircle,
  flashcards: Layers,
  planner: CalendarClock,
  "mind-maps": GitBranch,
  progress: History,
  history: History,
};

const FILTER_OPTIONS: { value: "all" | WorkspaceResourceSection; label: string }[] = [
  { value: "all", label: "All Activity" },
  { value: "study-desk", label: "Study Desk" },
  { value: "notes", label: "Notes & Materials" },
  { value: "summaries", label: "Summaries" },
  { value: "quizzes", label: "Quizzes" },
  { value: "flashcards", label: "Flashcards" },
  { value: "planner", label: "Planner" },
  { value: "mind-maps", label: "Mind Maps" },
];

export function WorkspaceHistorySection({
  history,
  onOpenResource,
}: {
  history: WorkspaceHistoryEntry[];
  onOpenResource: (section: WorkspaceResourceSection, resourceId?: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [resourceFilter, setResourceFilter] = useState<"all" | WorkspaceResourceSection>("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (resourceFilter !== "all" && item.resourceType !== resourceFilter) return false;
      if (q) {
        const hay = `${item.action} ${item.title} ${item.activityType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, search, resourceFilter]);

  return (
    <GlassCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Workspace Recent History</h2>
          <p className="text-xs text-muted">
            Chronological log of all notes, summaries, quiz attempts, flashcard reviews, tasks, and mind maps.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted sm:h-3.5 sm:w-3.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter history..."
            className="h-11 pl-9 text-base sm:h-9 sm:pl-8 sm:text-xs"
          />
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setResourceFilter(opt.value)}
            className={`min-h-9 shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              resourceFilter === opt.value
                ? "bg-foreground text-background"
                : "bg-[var(--panel-subtle)] text-muted hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
          <History className="h-8 w-8 text-muted" />
          <p className="mt-3 text-sm font-semibold text-foreground">No activity matches</p>
          <p className="mt-1 text-xs text-muted">
            Actions you perform inside this workspace are logged automatically with direct links back.
          </p>
        </div>
      ) : (
        <ol className="space-y-2">
          {filtered.map((entry) => {
            const Icon = RESOURCE_ICON[entry.resourceType] || History;
            const canJump = entry.resourceType !== "history" && entry.resourceType !== "overview";
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-solid)] text-foreground shadow-xs">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">{entry.action}</p>
                    <p className="line-clamp-2 break-words [overflow-wrap:anywhere] text-sm text-foreground/90">{entry.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {formatRelativeTime(entry.createdAt)} · {formatShortDate(entry.createdAt)}
                    </p>
                  </div>
                </div>

                {canJump ? (
                  <button
                    type="button"
                    onClick={() => onOpenResource(entry.resourceType, entry.resourceId)}
                    className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)] sm:min-h-0 sm:w-auto"
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </GlassCard>
  );
}
