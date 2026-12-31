"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  History,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import {
  SummaryOutput,
  type StudySummary,
} from "@/components/summariser/summary-output";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import {
  ApiError,
  aiApi,
  billingApi,
  notesApi,
  summariesApi,
  workspacesApi,
  type PlanUsageSummary,
} from "@/lib/api";
import {
  isOfflineOrNetworkError,
  loadOfflineSummariesSnapshot,
  saveOfflineSummariesSnapshot,
} from "@/lib/offline-flashcards";
import {
  computeArcLayoutState,
  computeCompressionStats,
} from "@/lib/phase2-motion";
import {
  filterSavedAiSummaries,
  readLocalAiSummaries,
  removeSavedAiSummary,
  upsertSavedAiSummary,
  writeLocalAiSummaries,
  type SavedAiSummaryItem,
} from "@/lib/summariser-history";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type SessionUpload = {
  id: string;
  title: string;
  fileType: string;
  pageCount: number;
};

function summaryToPlainText(summary: StudySummary): string {
  if (typeof summary === "string") return summary;
  const parts: string[] = [];
  if (summary.title) parts.push(summary.title);
  if (summary.quickOverview) parts.push(`Overview\n${summary.quickOverview}`);
  if (summary.keyPoints?.length) {
    parts.push(`Key Points\n${summary.keyPoints.map((p) => `- ${p}`).join("\n")}`);
  }
  if (summary.definitions?.length) {
    parts.push(
      `Key Terms\n${summary.definitions.map((d) => `- ${d.term}: ${d.meaning}`).join("\n")}`
    );
  }
  if (summary.examTips?.length) {
    parts.push(`Exam Tips\n${summary.examTips.map((t) => `- ${t}`).join("\n")}`);
  }
  if (summary.rememberThis) parts.push(`Core Takeaway\n${summary.rememberThis}`);
  return parts.join("\n\n");
}

function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function SummariserPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [upload, setUpload] = useState<SessionUpload | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>(() => {
    const cached = workspacesApi.peekList({ archived: "active" });
    return cached?.workspaces || [];
  });
  const [workspaceId, setWorkspaceId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<StudySummary | null>(null);
  const [format, setFormat] = useState<"structured" | "text">("structured");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"source" | "brief" | "saved">("source");
  const [sourceCollapsed, setSourceCollapsed] = useState(false);

  const [savedSummaries, setSavedSummaries] = useState<SavedAiSummaryItem[]>([]);
  const [savedSearch, setSavedSearch] = useState("");
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [usage, setUsage] = useState<PlanUsageSummary | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [deletedUndo, setDeletedUndo] = useState<SavedAiSummaryItem | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const offlineSnapshot = loadOfflineSummariesSnapshot(user?.id);
    const localHistory = readLocalAiSummaries(user?.id);
    const cachedItems =
      offlineSnapshot && offlineSnapshot.summaries.length > 0
        ? offlineSnapshot.summaries
        : localHistory;
    setSavedSummaries(cachedItems);

    const syncFromServer = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
        setUsingOfflineCache(true);
        return;
      }

      summariesApi
        .list()
        .then(({ summaries: remote }) => {
          if (!active) return;
          setUsingOfflineCache(false);
          const remoteIds = new Set(remote.map((r) => r.id));
          const localOnly = cachedItems.filter((item) => !remoteIds.has(item.id));
          const merged = [...remote];
          for (const item of localOnly) {
            merged.push(item);
            void summariesApi.save(item).catch(() => {});
          }
          merged.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
          const capped = merged.slice(0, 50);
          setSavedSummaries(capped);
          writeLocalAiSummaries(user?.id, capped);
          saveOfflineSummariesSnapshot(user?.id, capped);
        })
        .catch((err) => {
          if (!active) return;
          if (isOfflineOrNetworkError(err)) {
            setUsingOfflineCache(true);
            if (typeof navigator !== "undefined" && !navigator.onLine) {
              setIsOnline(false);
            }
          }
        });

      billingApi
        .getUsage()
        .then((res) => {
          if (active) setUsage(res.usage);
        })
        .catch(() => {});
    };

    syncFromServer();

    const handleOnline = () => {
      setIsOnline(true);
      setUsingOfflineCache(false);
      syncFromServer();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    workspacesApi
      .list({ archived: "active" })
      .then((res) => {
        if (active) setWorkspaces(res.workspaces);
      })
      .catch(() => {
        // Optional workspace selector — isolate failure from core summariser
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        if (summary || pending) {
          e.preventDefault();
          setSourceCollapsed((prev) => !prev);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [summary, pending]);

  const filteredSaved = useMemo(
    () => filterSavedAiSummaries(savedSummaries, savedSearch),
    [savedSummaries, savedSearch]
  );

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const arcMode = computeArcLayoutState(Boolean(summary) || pending, sourceCollapsed);
  const isSourceDocked = arcMode === "focused";
  const summaryPlainText = useMemo(
    () => (summary ? summaryToPlainText(summary) : ""),
    [summary]
  );
  const compression = useMemo(
    () => computeCompressionStats(text, summaryPlainText),
    [text, summaryPlainText]
  );
  const selectedWorkspaceName = workspaces.find((w) => w.id === workspaceId)?.name || "";
  const rawSourceTitle =
    upload?.title || selectedWorkspaceName || summary?.title || "Source notes";
  const dockedTitle =
    rawSourceTitle.length > 52
      ? `${rawSourceTitle.slice(0, 52).replace(/\s+\S*$/, "")}…`
      : rawSourceTitle;
  const dockedExcerpt = text.trim()
    ? text.trim().slice(0, 240).replace(/\s+\S*$/, "")
    : upload
      ? `${upload.fileType.toUpperCase()} · ${upload.pageCount} pages attached`
      : selectedWorkspaceName
        ? `Synthesised from workspace notes in ${selectedWorkspaceName}`
        : "Opened from your saved library";
  const sourceReadMin =
    wordCount > 0 ? Math.max(0.2, Math.round((wordCount / 220) * 10) / 10) : 0;

  async function handleUpload(file: File) {
    setUploading(true);
    setError("");
    try {
      const { note } = await notesApi.upload(file);
      setUpload({
        id: note._id,
        title: note.title,
        fileType: note.fileType,
        pageCount: note.pageCount,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function clearUpload() {
    setUpload(null);
  }

  async function copySummary() {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summaryToPlainText(summary));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  function openSavedSummary(item: SavedAiSummaryItem) {
    const hasStructured =
      item.keyPoints.length > 0 || item.definitions.length > 0 || item.examTips.length > 0;
    setSummary({
      title: item.title,
      quickOverview: item.summary,
      keyPoints: item.keyPoints,
      definitions: item.definitions,
      examTips: item.examTips,
    });
    setFormat(hasStructured ? "structured" : "text");
    setActiveSavedId(item.id);
    setSourceCollapsed(true);
    setMobileTab("brief");
  }

  function handleDeleteSaved(id: string) {
    const target = savedSummaries.find((s) => s.id === id) ?? null;
    if (target) {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setDeletedUndo(target);
      undoTimerRef.current = window.setTimeout(() => {
        setDeletedUndo(null);
      }, 8000);
    }
    setSavedSummaries((prev) => {
      const next = removeSavedAiSummary(prev, id);
      writeLocalAiSummaries(user?.id, next);
      saveOfflineSummariesSnapshot(user?.id, next);
      return next;
    });
    if (activeSavedId === id) {
      setActiveSavedId(null);
    }
    void summariesApi.remove(id).catch(() => {});
  }

  function handleUndoDelete() {
    if (!deletedUndo) return;
    const restoreItem = deletedUndo;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setDeletedUndo(null);
    setSavedSummaries((prev) => {
      const next = upsertSavedAiSummary(prev, restoreItem);
      writeLocalAiSummaries(user?.id, next);
      saveOfflineSummariesSnapshot(user?.id, next);
      return next;
    });
    void summariesApi.save(restoreItem).catch(() => {});
  }

  async function generate() {
    if (!text.trim() && !upload && !workspaceId) {
      setError("Upload a file, select a workspace, or paste text to summarise.");
      return;
    }
    if (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setError("You're offline — reconnect to generate a new AI brief. Your saved briefs are still available.");
      return;
    }
    setPending(true);
    setError("");
    setQuotaBlocked(false);
    setSummary(null);
    setSourceCollapsed(true);
    setMobileTab("brief");
    try {
      const result = await aiApi.summarise({
        text: text.trim() || undefined,
        noteId: upload?.id,
        workspaceId: workspaceId || undefined,
      });
      setSummary(result.summary);
      setFormat(result.format);
      if (result.usage) setUsage(result.usage);
      setMobileTab("brief");

      const selectedWs = workspaces.find((w) => w.id === workspaceId);
      const rawSummary = result.summary as StudySummary;
      const item: SavedAiSummaryItem = {
        id: `sum-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title:
          rawSummary?.title ||
          upload?.title ||
          selectedWs?.name ||
          (text.trim().slice(0, 60) || "AI Study Summary"),
        summary:
          typeof rawSummary === "string"
            ? rawSummary
            : rawSummary?.quickOverview || summaryToPlainText(rawSummary),
        keyPoints: Array.isArray(rawSummary?.keyPoints) ? rawSummary.keyPoints : [],
        definitions: Array.isArray(rawSummary?.definitions) ? rawSummary.definitions : [],
        examTips: Array.isArray(rawSummary?.examTips) ? rawSummary.examTips : [],
        formatLabel: result.format === "structured" ? "Study Brief" : "Text Summary",
        workspaceId: selectedWs?.id,
        workspaceName: selectedWs?.name,
        createdAt: new Date().toISOString(),
      };
      setActiveSavedId(item.id);
      setSavedSummaries((prev) => {
        const next = upsertSavedAiSummary(prev, item);
        writeLocalAiSummaries(user?.id, next);
        saveOfflineSummariesSnapshot(user?.id, next);
        return next;
      });
      void summariesApi.save(item).catch(() => {});
    } catch (e) {
      if (e instanceof ApiError && (e.status === 429 || e.quotaExceeded)) {
        setQuotaBlocked(true);
        if (e.usage) setUsage(e.usage);
      }
      setError(e instanceof Error ? e.message : "Summarisation failed");
      setSourceCollapsed(false);
    } finally {
      setPending(false);
    }
  }

  const showOfflineBadge = !isOnline || usingOfflineCache;

  return (
    <PageShell
      scrollBody={false}
      inset
      header={
        <TopBar
          title="AI Summariser"
          subtitle="Distill lectures, readings, and slides into an exam-ready brief"
          action={
            usage ? (
              <Link
                href="/settings#plan-usage"
                data-testid="summariser-quota-pill"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition",
                  usage.tier === "pro"
                    ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                    : usage.remaining.ai === 0
                      ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {usage.tier === "pro"
                  ? "Pro · Unlimited"
                  : `${usage.used.ai}/${usage.limits.aiDaily} AI today`}
              </Link>
            ) : null
          }
        />
      }
    >
      <div className="scrollbar-thin flex h-full min-h-0 flex-col overflow-y-auto pb-2 pt-0.5 lg:overflow-hidden mx-auto w-full max-w-[1600px]">
        {showOfflineBadge ? (
          <div className="mb-2 flex shrink-0 items-center">
            <span
              data-testid="summariser-offline-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
            >
              <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
              Offline Mode · Saved Briefs Cached
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-xl border border-red-500/25 bg-red-500/8 px-3.5 py-2 text-xs text-red-600 sm:text-sm dark:text-red-400">
            <span>{error}</span>
            {quotaBlocked ? (
              <Link
                href="/settings#plan-usage"
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Upgrade or Test Pro
              </Link>
            ) : null}
          </div>
        ) : null}

        {deletedUndo ? (
          <div
            role="status"
            data-testid="summariser-undo-banner"
            className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 py-2 text-xs text-foreground"
          >
            <span className="truncate">
              Removed &ldquo;{deletedUndo.title}&rdquo; from saved briefs.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndoDelete}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 py-1 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Undo
              </button>
              <button
                type="button"
                aria-label="Dismiss undo notice"
                onClick={() => setDeletedUndo(null)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label="Summariser view"
          className="mb-2.5 grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "source"}
            onClick={() => setMobileTab("source")}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition",
              mobileTab === "source"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            Source
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "brief"}
            onClick={() => setMobileTab("brief")}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition",
              mobileTab === "brief"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            Brief
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "saved"}
            onClick={() => setMobileTab("saved")}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition",
              mobileTab === "saved"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            Saved ({savedSummaries.length})
          </button>
        </div>

        <div
          data-testid="summariser-arc-stage"
          data-arc-state={arcMode}
          className={cn(
            "grid min-h-0 flex-1 gap-3 lg:gap-4",
            !prefersReduced &&
              "lg:transition-[grid-template-columns] lg:duration-500 lg:ease-[cubic-bezier(0.22,1,0.36,1)]",
            isSourceDocked
              ? "lg:grid-cols-[232px_minmax(0,1fr)_270px]"
              : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_280px]"
          )}
        >
          {/* Arc-style Shrinking Source Material Card */}
          <section
            data-testid="summariser-source-card"
            data-collapsed={isSourceDocked ? "true" : "false"}
            className={cn(
              "relative min-h-0 flex-col lg:flex h-full",
              mobileTab === "source" ? "flex" : "hidden"
            )}
          >
            {/* Layered Arc depth sheet peeking behind docked card */}
            {isSourceDocked ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1.5 left-2 right-2 top-2.5 hidden rounded-3xl border border-[var(--panel-border)] bg-[var(--surface)]/75 shadow-sm lg:block"
              />
            ) : null}

            <div
              className={cn(
                "glass-panel relative z-10 flex h-full min-h-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl",
                !prefersReduced &&
                  "transition-[transform,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                isSourceDocked &&
                  "lg:border-[var(--section-border)] lg:shadow-[0_18px_42px_-20px_var(--primary-glow)]"
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isSourceDocked ? (
                  <motion.div
                    key="arc-source-docked"
                    data-testid="summariser-arc-dock"
                    initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -8 }}
                    transition={{ duration: prefersReduced ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="flex h-full flex-col justify-between p-4"
                  >
                    <div className="flex min-h-0 flex-1 flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--section-border)] bg-[var(--section-tint)] text-[var(--primary)]">
                          <FileText className="h-4 w-4" />
                        </span>
                        <button
                          type="button"
                          data-testid="summariser-expand-source"
                          onClick={() => setSourceCollapsed(false)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 text-xs font-medium text-foreground transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
                        >
                          <Maximize2 className="h-3 w-3" />
                          Expand
                        </button>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-muted">
                          Source docked
                        </p>
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                          {dockedTitle}
                        </h3>
                      </div>

                      {/* Tactile mini-excerpt card filling the docked card naturally */}
                      <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 p-3 shadow-xs">
                        <p className="line-clamp-[8] text-xs leading-relaxed text-muted">
                          {dockedExcerpt}
                          {text.trim().length > 240 ? "…" : ""}
                        </p>
                        {sourceReadMin > 0 ? (
                          <p className="mt-2.5 border-t border-[var(--panel-divider)] pt-2 font-mono text-[10px] tabular-nums text-muted">
                            {wordCount} words · ~{sourceReadMin}m read
                          </p>
                        ) : null}
                      </div>

                      {/* Real compression metrics */}
                      <div className="space-y-2 border-t border-[var(--panel-divider)] pt-3">
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span>Distillation</span>
                          <span className="font-mono font-semibold tabular-nums text-[var(--primary)]">
                            {compression.ratioPercent > 0
                              ? `${compression.ratioPercent}% tighter`
                              : `${compression.summaryWords}w brief`}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
                          <motion.div
                            initial={prefersReduced ? false : { scaleX: 0 }}
                            animate={{
                              scaleX:
                                compression.ratioPercent > 0
                                  ? Math.max(0.1, compression.ratioPercent / 100)
                                  : 0.45,
                            }}
                            transition={{ duration: prefersReduced ? 0 : 0.65, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full origin-left rounded-full bg-[var(--primary)]"
                          />
                        </div>
                        <p className="font-mono text-[11px] tabular-nums text-muted">
                          {compression.sourceWords > 0
                            ? `${compression.sourceWords}w → ${compression.summaryWords}w`
                            : `${compression.summaryWords} words`}
                          {compression.savedMinutes >= 0.2
                            ? ` · ~${compression.savedMinutes}m saved`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-[var(--panel-divider)] pt-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => setSourceCollapsed(false)}
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        Edit source
                      </Button>
                      <p className="text-center font-mono text-[10px] text-muted">
                        Toggle with ⌘\ or Ctrl+\
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="arc-source-expanded"
                    initial={prefersReduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
                    transition={{ duration: prefersReduced ? 0 : 0.2 }}
                    className="flex h-full min-h-0 flex-col"
                  >
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:px-5 sm:py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted" />
                        <h2 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                          Source material
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-muted sm:text-xs">
                          {wordCount} {wordCount === 1 ? "word" : "words"}
                        </span>
                        {summary || pending ? (
                          <button
                            type="button"
                            data-testid="summariser-dock-source"
                            onClick={() => setSourceCollapsed(true)}
                            aria-label="Shrink source card to focus brief"
                            title="Shrink source card (⌘\)"
                            className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:text-foreground lg:inline-flex"
                          >
                            <Minimize2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*,video/*,audio/*,.mp4,.webm,.mov,.mp3,.wav,.m4a,.ogg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUpload(file);
                  e.target.value = "";
                }}
              />

              {workspaces.length > 0 ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Summarise from a workspace (optional)
                  </label>
                  <WorkspaceSelect
                    workspaces={workspaces}
                    value={workspaceId}
                    onChange={(next) => {
                      setWorkspaceId(next);
                      setError("");
                    }}
                    placeholder="None (use uploaded file or pasted notes)"
                    allowClear
                    testId="summariser-workspace-select"
                  />
                </div>
              ) : null}

              {upload ? (
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2.5 sm:p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                        {upload.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tabular-nums text-muted sm:text-[11px]">
                        {upload.fileType} · {upload.pageCount} pages
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploading}
                      onClick={() => inputRef.current?.click()}
                    >
                      Replace
                    </Button>
                    <button
                      type="button"
                      onClick={clearUpload}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
                      aria-label="Remove uploaded file"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleUpload(file);
                  }}
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--input-border)] bg-[var(--panel-subtle)]/75 px-3 py-3.5 text-center transition hover:border-[var(--foreground)]/30 sm:rounded-2xl sm:px-4 sm:py-5"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                    <Upload className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium text-foreground sm:text-sm">
                    Drop a PDF, video, audio, doc, or image
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted sm:text-xs">
                    Use a file, workspace, or combine with pasted notes below
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-2.5 h-9 px-3 sm:h-8"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                  >
                    {uploading ? "Uploading…" : "Choose file"}
                  </Button>
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-muted">Or paste notes</label>
                  {text.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setText("")}
                      className="inline-flex items-center px-1.5 text-xs text-muted transition hover:text-foreground"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                <Textarea
                  className="min-h-[104px] resize-none leading-relaxed sm:min-h-[160px]"
                  placeholder="Paste lecture notes, textbook passages, or an outline…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            </div>

                    <div className="shrink-0 border-t border-[var(--panel-divider)] p-2.5 sm:p-3.5">
                      <Button className="min-h-11 w-full sm:min-h-10" onClick={() => void generate()} disabled={pending}>
                        {pending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Distilling brief…
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" />
                            Generate study brief
                          </>
                        )}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          <section
            className={cn(
              "glass-panel min-h-[260px] flex-col overflow-hidden rounded-2xl sm:rounded-3xl lg:flex lg:min-h-0 h-full",
              isSourceDocked && "lg:border-[var(--section-border)] lg:shadow-[0_20px_48px_-24px_var(--primary-glow)]",
              mobileTab === "brief" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:px-5 sm:py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                <h2 className="truncate text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                  Study brief
                </h2>
                {summary ? (
                  <span className="hidden font-mono text-[11px] tabular-nums text-muted sm:inline">
                    · {compression.label}
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {summary || pending ? (
                  <button
                    type="button"
                    onClick={() => setSourceCollapsed((prev) => !prev)}
                    className="hidden h-8 items-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 text-xs font-medium text-muted transition hover:text-foreground lg:inline-flex"
                  >
                    {isSourceDocked ? (
                      <>
                        <Maximize2 className="h-3 w-3" />
                        Show source
                      </>
                    ) : (
                      <>
                        <Minimize2 className="h-3 w-3" />
                        Focus brief
                      </>
                    )}
                  </button>
                ) : null}
                {summary ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 gap-1.5 px-2.5 text-xs"
                    onClick={() => void copySummary()}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy brief"}
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Compact mobile Arc source strip when viewing a generated brief */}
            {summary ? (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] bg-[var(--section-tint)]/60 px-3.5 py-2 lg:hidden">
                <p className="min-w-0 truncate font-mono text-[11px] tabular-nums text-foreground">
                  {compression.label}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileTab("source")}
                  className="shrink-0 text-xs font-semibold text-[var(--primary)]"
                >
                  Source
                </button>
              </div>
            ) : null}

            <div className="min-h-0 flex-1">
              {pending ? (
                <div
                  data-testid="summariser-distilling-skeleton"
                  className="h-full space-y-5 p-5 sm:p-7"
                >
                  <div className="space-y-2">
                    <div className="h-3 w-24 animate-pulse rounded bg-[var(--panel-subtle)]" />
                    <div className="h-6 w-2/3 animate-pulse rounded-lg bg-[var(--panel-subtle)]" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="h-3.5 w-full animate-pulse rounded bg-[var(--panel-subtle)]" />
                    <div className="h-3.5 w-11/12 animate-pulse rounded bg-[var(--panel-subtle)]" />
                    <div className="h-3.5 w-4/5 animate-pulse rounded bg-[var(--panel-subtle)]" />
                  </div>
                  <div className="space-y-3 pt-2">
                    <div className="h-3 w-28 animate-pulse rounded bg-[var(--panel-subtle)]" />
                    <div className="h-12 w-full animate-pulse rounded-xl bg-[var(--panel-subtle)]" />
                    <div className="h-12 w-full animate-pulse rounded-xl bg-[var(--panel-subtle)]" />
                    <div className="h-12 w-5/6 animate-pulse rounded-xl bg-[var(--panel-subtle)]" />
                  </div>
                </div>
              ) : (
                <SummaryOutput summary={summary} format={format} />
              )}
            </div>
          </section>

          <aside
            data-testid="summariser-saved-list"
            className={cn(
              "glass-panel min-h-[260px] flex-col overflow-hidden rounded-2xl sm:rounded-3xl lg:flex lg:min-h-0 h-full",
              mobileTab === "saved" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:px-4 sm:py-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-muted" />
                <h2 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                  Saved ({savedSummaries.length})
                </h2>
              </div>
            </div>

            <div className="shrink-0 border-b border-[var(--panel-divider)] p-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={savedSearch}
                  onChange={(e) => setSavedSearch(e.target.value)}
                  placeholder="Search saved briefs..."
                  aria-label="Search saved AI summaries"
                  className="h-9 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
              {filteredSaved.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--panel-border)] px-4 py-10 text-center">
                  <BookOpen className="h-6 w-6 text-muted" />
                  <p className="mt-2 text-xs font-semibold text-foreground">
                    {savedSummaries.length === 0 ? "No saved summaries yet" : "No matches"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {savedSummaries.length === 0
                      ? "Every AI summary you create is saved here automatically."
                      : "Try another search keyword."}
                  </p>
                </div>
              ) : (
                filteredSaved.map((item) => {
                  const active = activeSavedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-start gap-1.5 rounded-xl border p-2.5 transition",
                        active
                          ? "border-[var(--primary)]/50 bg-[var(--accent-soft)]/50"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 hover:bg-[var(--panel-hover)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => openSavedSummary(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                          <span>{item.formatLabel}</span>
                          {item.workspaceName ? (
                            <>
                              <span>·</span>
                              <span className="truncate">{item.workspaceName}</span>
                            </>
                          ) : null}
                          {item.createdAt ? (
                            <>
                              <span>·</span>
                              <span>{formatSavedDate(item.createdAt)}</span>
                            </>
                          ) : null}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      </div>
    </PageShell>
  );
}
