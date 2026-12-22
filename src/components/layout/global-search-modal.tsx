"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  FileText,
  FolderKanban,
  HelpCircle,
  Highlighter,
  Layers,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { workspacesApi, type GlobalSearchHit, type GlobalSearchHitKind } from "@/lib/api";
import { cn } from "@/lib/utils";

const KIND_META: Record<
  GlobalSearchHitKind,
  { label: string; icon: typeof FileText; badge: string }
> = {
  workspace: {
    label: "Workspace",
    icon: FolderKanban,
    badge: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  },
  material: {
    label: "File / Note",
    icon: FileText,
    badge: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  },
  highlight: {
    label: "Highlight",
    icon: Highlighter,
    badge: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  flashcard: {
    label: "Flashcard",
    icon: Layers,
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  summary: {
    label: "Summary",
    icon: BookOpen,
    badge: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  },
  quiz: {
    label: "Quiz",
    icon: HelpCircle,
    badge: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
};

const FILTER_TABS: { id: "all" | GlobalSearchHitKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "material", label: "Files" },
  { id: "flashcard", label: "Flashcards" },
  { id: "highlight", label: "Highlights" },
  { id: "summary", label: "Summaries" },
  { id: "quiz", label: "Quizzes" },
];

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | GlobalSearchHitKind>("all");
  const [results, setResults] = useState<GlobalSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSelectedIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setError("");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(async () => {
      try {
        const res = await workspacesApi.search(trimmed);
        if (cancelled) return;
        setResults(res.results || []);
        setSelectedIndex(0);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Search failed. Please retry.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  const filteredResults = useMemo(() => {
    if (kindFilter === "all") return results;
    return results.filter((r) => r.kind === kindFilter);
  }, [results, kindFilter]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown" && filteredResults.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredResults.length - 1));
      } else if (e.key === "ArrowUp" && filteredResults.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter" && filteredResults[selectedIndex]) {
        e.preventDefault();
        const hit = filteredResults[selectedIndex];
        onClose();
        router.push(hit.href);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filteredResults, selectedIndex, onClose, router]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-3 pt-4 backdrop-blur-xs sm:p-6 sm:pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global cross-workspace search"
      data-testid="global-search-modal"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl sm:max-h-[78dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3.5">
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--primary)]" />
          ) : (
            <Search className="h-4 w-4 shrink-0 text-muted" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files, highlights, flashcards, summaries..."
            aria-label="Search across all workspaces"
            data-testid="global-search-input"
            className="min-h-10 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Close global search"
            onClick={onClose}
            className="flex h-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] px-2.5 font-mono text-[11px] text-muted hover:text-foreground"
          >
            <span className="hidden sm:inline">ESC</span>
            <X className="h-4 w-4 sm:hidden" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="scrollbar-none flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)]/70 px-3.5 py-2 sm:flex-wrap sm:px-4">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setKindFilter(tab.id);
                setSelectedIndex(0);
              }}
              className={cn(
                "min-h-9 shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-7 sm:text-[11px]",
                kindFilter === tab.id
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                  : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="scrollbar-thin min-h-[200px] flex-1 overflow-y-auto p-3">
          {error ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
              {error}
            </div>
          ) : query.trim().length < 2 ? (
            <div className="py-10 text-center">
              <Search className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                Jump straight to any file, note, or flashcard
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
                Type at least 2 characters to search across every workspace&apos;s uploaded materials,
                highlights, flashcards, summaries, and quizzes.
              </p>
            </div>
          ) : !loading && filteredResults.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-foreground">No matching items found</p>
              <p className="mt-1 text-xs text-muted">
                Try another keyword or switch filters above.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredResults.map((hit, idx) => {
                const meta = KIND_META[hit.kind];
                const Icon = meta.icon;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={hit.id}
                    type="button"
                    data-testid={`global-search-hit-${hit.id}`}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      onClose();
                      router.push(hit.href);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition",
                      active
                        ? "border-[var(--primary)]/45 bg-[var(--accent-soft)]/50"
                        : "border-transparent bg-[var(--panel-subtle)]/55 hover:border-[var(--panel-border)]"
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                        meta.badge
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-foreground">{hit.title}</p>
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                            meta.badge
                          )}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] font-medium text-muted">
                        {hit.subtitle}
                      </p>
                      {hit.snippet ? (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                          {hit.snippet}
                        </p>
                      ) : null}
                    </div>
                    <ArrowRight className="mt-2 h-3.5 w-3.5 shrink-0 text-muted" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between border-t border-[var(--panel-divider)] px-4 py-2 text-[11px] text-muted">
          <span>↑ / ↓ to navigate · Enter to open</span>
          <span className="font-mono">
            {filteredResults.length} {filteredResults.length === 1 ? "result" : "results"}
          </span>
        </footer>
      </div>
    </div>
  );
}
