"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Copy,
  Edit3,
  FolderKanban,
  LayoutGrid,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkspaceCreateModal } from "@/components/workspace/workspace-create-modal";
import {
  formatRelativeTime,
  formatShortDate,
  getWorkspaceColor,
  getWorkspaceIcon,
} from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceCardSummary,
  WorkspaceDashboardOverview,
  WorkspaceRecord,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type ActionMenuProps = {
  workspace: WorkspaceCardSummary;
  onOpen: () => void;
  onRename: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  busy?: boolean;
};

function WorkspaceActionMenu({
  workspace,
  onOpen,
  onRename,
  onEdit,
  onDuplicate,
  onToggleArchive,
  onDelete,
  busy,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={busy}
        aria-label={`Actions for ${workspace.name}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-xs transition hover:bg-[var(--panel-hover)]"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open ? (
        <div
          className="dropdown-panel absolute right-0 top-full mt-1.5 w-48"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onOpen();
            }}
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
            Open workspace
          </button>
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onRename();
            }}
          >
            <Pencil className="h-3.5 w-3.5 text-muted" />
            Rename
          </button>
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
          >
            <Edit3 className="h-3.5 w-3.5 text-muted" />
            Edit details
          </button>
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onDuplicate();
            }}
          >
            <Copy className="h-3.5 w-3.5 text-muted" />
            Duplicate
          </button>
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onToggleArchive();
            }}
          >
            {workspace.archived ? (
              <>
                <ArchiveRestore className="h-3.5 w-3.5 text-muted" />
                Restore workspace
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5 text-muted" />
                Archive
              </>
            )}
          </button>
          <div className="my-1 h-px bg-[var(--panel-divider)]" />
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete workspace
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function WorkspaceDashboardPage() {
  const router = useRouter();
  const [overview, setOverview] = useState<WorkspaceDashboardOverview | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [archivedTab, setArchivedTab] = useState<"active" | "archived">("active");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [sort, setSort] = useState<"modified" | "created" | "alpha">("modified");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [createOpen, setCreateOpen] = useState(false);
  const [editingWs, setEditingWs] = useState<WorkspaceRecord | null>(null);
  const [renamingWs, setRenamingWs] = useState<WorkspaceCardSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingWs, setDeletingWs] = useState<WorkspaceCardSummary | null>(null);
  const [notice, setNotice] = useState("");

  const fetchWorkspaces = useCallback(async () => {
    try {
      setError("");
      const data = await workspacesApi.list({
        search: search.trim() || undefined,
        archived: archivedTab,
        subject: subjectFilter || undefined,
        sort,
      });
      setOverview(data.overview);
      setWorkspaces(data.workspaces);
      setSubjects(data.subjects);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces.");
    } finally {
      setLoading(false);
    }
  }, [search, archivedTab, subjectFilter, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchWorkspaces();
    }, search ? 180 : 0);
    return () => clearTimeout(timer);
  }, [fetchWorkspaces, search]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  async function handleDuplicate(ws: WorkspaceCardSummary) {
    setBusyId(ws.id);
    try {
      await workspacesApi.duplicate(ws.id);
      setNotice(`Duplicated "${ws.name}".`);
      await fetchWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to duplicate workspace.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(ws: WorkspaceCardSummary) {
    setBusyId(ws.id);
    try {
      await workspacesApi.update(ws.id, { archived: !ws.archived });
      setNotice(ws.archived ? `Restored "${ws.name}".` : `Archived "${ws.name}".`);
      await fetchWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update workspace.");
    } finally {
      setBusyId(null);
    }
  }

  async function submitRename(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingWs || !renameValue.trim()) return;
    setBusyId(renamingWs.id);
    try {
      await workspacesApi.update(renamingWs.id, { name: renameValue.trim() });
      setNotice(`Renamed workspace to "${renameValue.trim()}".`);
      setRenamingWs(null);
      await fetchWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename workspace.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deletingWs) return;
    setBusyId(deletingWs.id);
    try {
      await workspacesApi.remove(deletingWs.id);
      setNotice(`Deleted "${deletingWs.name}".`);
      setDeletingWs(null);
      await fetchWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete workspace.");
    } finally {
      setBusyId(null);
    }
  }

  const statItems = useMemo(() => {
    if (!overview) return [];
    return [
      { label: "Workspaces", value: overview.totalWorkspaces },
      { label: "Materials", value: overview.totalMaterials },
      { label: "Notes", value: overview.totalNotes },
      { label: "Quizzes", value: overview.totalQuizzes },
      { label: "Flashcards", value: overview.totalFlashcards },
      { label: "Overall Progress", value: `${overview.overallProgress}%` },
    ];
  }, [overview]);

  return (
    <PageShell
      inset
      header={
        <TopBar title="Workspace" subtitle="Your personal learning environment" />
      }
    >
      <div className="space-y-6 pb-4">
        {/* Header Hero & Primary CTA */}
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <h2 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Your Study Workspaces
            </h2>
            <p className="mt-1 text-sm text-muted">
              Organize notes, summaries, quizzes, flashcards, planners, and mind maps per subject.
            </p>
          </div>
          <Button
            className="w-full shrink-0 whitespace-nowrap sm:w-auto"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Create New Workspace
          </Button>
        </section>

        {notice ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-300">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void fetchWorkspaces()}>
              Retry
            </Button>
          </div>
        ) : null}

        {/* Overview Metrics Strip (real user data only) */}
        <section
          aria-label="Workspace overview statistics"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          {loading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[76px] animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]"
                />
              ))
            : statItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 py-3.5"
                >
                  <p className="text-xs text-muted">{item.label}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground">
                    {item.value}
                  </p>
                </div>
              ))}
        </section>

        {/* Recently Accessed Workspaces */}
        {!loading && overview && overview.recentlyAccessed.length > 0 && !search && archivedTab === "active" ? (
          <section aria-label="Recently accessed workspaces" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Recently accessed</h3>
              <span className="text-xs text-muted">Jump right back in</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {overview.recentlyAccessed.map((ws) => {
                const theme = getWorkspaceColor(ws.color);
                const Icon = getWorkspaceIcon(ws.icon);
                return (
                  <Link
                    key={ws.id}
                    href={`/workspace/${ws.id}`}
                    className="group flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 transition hover:border-[var(--primary)]/35 hover:shadow-sm"
                  >
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        theme.bandClass
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground group-hover:underline">
                        {ws.name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {ws.subject || "General"} ·{" "}
                        <span className="font-mono tabular-nums">{ws.progress}%</span>
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Search, Filtering, Sorting & Grid/List Toolbar */}
        <section
          aria-label="Workspace filters"
          className="flex flex-col gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
        >
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workspaces, subjects, topics, or notes..."
              className="pl-9"
              aria-label="Search workspaces"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active / Archived segmented control */}
            <div className="inline-flex rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-1">
              <button
                type="button"
                onClick={() => setArchivedTab("active")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition",
                  archivedTab === "active"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-muted hover:text-foreground"
                )}
              >
                Active ({overview?.totalWorkspaces ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setArchivedTab("archived")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition",
                  archivedTab === "archived"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-muted hover:text-foreground"
                )}
              >
                Archived ({overview?.archivedWorkspaces ?? 0})
              </button>
            </div>

            {subjects.length > 0 ? (
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="form-select h-9 w-auto min-w-[130px] text-xs"
              >
                <option value="">All subjects</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            ) : null}

            <select
              aria-label="Sort workspaces"
              value={sort}
              onChange={(e) => setSort(e.target.value as "modified" | "created" | "alpha")}
              className="form-select h-9 w-auto min-w-[155px] text-xs"
            >
              <option value="modified">Recently modified</option>
              <option value="created">Recently created</option>
              <option value="alpha">Alphabetical (A–Z)</option>
            </select>

            <div className="inline-flex rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-1">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-lg transition",
                  viewMode === "grid"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-muted hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-lg transition",
                  viewMode === "list"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "text-muted hover:text-foreground"
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Workspace Cards */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-60 animate-pulse rounded-[24px] border border-[var(--panel-border)] bg-[var(--rail-bg)]"
              />
            ))}
          </div>
        ) : workspaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-[var(--panel-border)] bg-[var(--surface-solid)] px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--rail-bg)] text-foreground">
              <FolderKanban className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">
              {archivedTab === "archived"
                ? "No archived workspaces"
                : search || subjectFilter
                  ? "No matching workspaces"
                  : "Create your first study workspace"}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted sm:text-sm">
              {archivedTab === "archived"
                ? "Workspaces you archive will be safely kept here until you restore or delete them."
                : search || subjectFilter
                  ? "Try adjusting your search keywords or subject filter."
                  : "Group your notes, uploaded materials, summaries, quizzes, flashcards, planner tasks, and mind maps into dedicated subject workspaces."}
            </p>
            {archivedTab === "active" ? (
              <Button className="mt-5" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create New Workspace
              </Button>
            ) : null}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {workspaces.map((ws) => {
              const theme = getWorkspaceColor(ws.color);
              const Icon = getWorkspaceIcon(ws.icon);
              const totalNotesCount = ws.counts.notes + ws.counts.materials;
              return (
                <article
                  key={ws.id}
                  className="group relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-[var(--panel-border)] bg-[var(--surface-solid)] transition hover:border-[var(--primary)]/30 hover:shadow-md"
                >
                  {/* Visual header band or cover image */}
                  <div
                    className={cn(
                      "relative h-24 w-full shrink-0 overflow-hidden px-5 pt-4",
                      !ws.coverImage && theme.bandClass
                    )}
                  >
                    {ws.coverImage ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ws.coverImage}
                          alt={`${ws.name} cover`}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />
                      </>
                    ) : null}
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-solid)] text-foreground shadow-xs">
                        <Icon className="h-4 w-4" />
                      </div>
                      <WorkspaceActionMenu
                        workspace={ws}
                        busy={busyId === ws.id}
                        onOpen={() => router.push(`/workspace/${ws.id}`)}
                        onRename={() => {
                          setRenamingWs(ws);
                          setRenameValue(ws.name);
                        }}
                        onEdit={() => setEditingWs(ws)}
                        onDuplicate={() => void handleDuplicate(ws)}
                        onToggleArchive={() => void handleToggleArchive(ws)}
                        onDelete={() => setDeletingWs(ws)}
                      />
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span className="truncate font-medium text-foreground/85">
                        {ws.subject || "General"}
                      </span>
                      {ws.topic ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{ws.topic}</span>
                        </>
                      ) : null}
                    </div>

                    <Link
                      href={`/workspace/${ws.id}`}
                      className="mt-1.5 block text-lg font-semibold leading-snug tracking-tight text-foreground hover:underline"
                    >
                      {ws.name}
                    </Link>

                    {ws.description ? (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                        {ws.description}
                      </p>
                    ) : null}

                    {/* Progress bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted">Learning mastery</span>
                        <span className="font-mono font-semibold tabular-nums text-foreground">
                          {ws.progress}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                          style={{ width: `${ws.progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Resource counts (clean unboxed metadata) */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--panel-divider)] pt-3 text-xs text-muted">
                      <span className="tabular-nums">
                        <strong className="font-semibold text-foreground">{totalNotesCount}</strong>{" "}
                        notes
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        <strong className="font-semibold text-foreground">
                          {ws.counts.summaries}
                        </strong>{" "}
                        summaries
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        <strong className="font-semibold text-foreground">
                          {ws.counts.quizzes}
                        </strong>{" "}
                        quizzes
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        <strong className="font-semibold text-foreground">
                          {ws.counts.flashcards}
                        </strong>{" "}
                        cards
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="truncate">
                        {ws.lastActivity
                          ? `${ws.lastActivity.action} · ${formatRelativeTime(ws.lastActivity.createdAt)}`
                          : `Updated ${formatRelativeTime(ws.updatedAt)}`}
                      </span>
                      <span className="shrink-0">Created {formatShortDate(ws.createdAt)}</span>
                    </div>

                    <div className="mt-4 pt-1">
                      <Link
                        href={`/workspace/${ws.id}`}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--rail-bg)] px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-[var(--primary)] hover:text-[var(--primary-fg)]"
                      >
                        Open Workspace
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[var(--panel-divider)] overflow-hidden rounded-[24px] border border-[var(--panel-border)] bg-[var(--surface-solid)]">
            {workspaces.map((ws) => {
              const theme = getWorkspaceColor(ws.color);
              const Icon = getWorkspaceIcon(ws.icon);
              const totalNotesCount = ws.counts.notes + ws.counts.materials;
              return (
                <div
                  key={ws.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-[var(--panel-hover)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        theme.bandClass
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <Link
                          href={`/workspace/${ws.id}`}
                          className="truncate text-sm font-semibold text-foreground hover:underline"
                        >
                          {ws.name}
                        </Link>
                        <span className="text-xs text-muted">
                          {ws.subject || "General"}
                          {ws.topic ? ` · ${ws.topic}` : ""}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {ws.description ||
                          (ws.lastActivity
                            ? `${ws.lastActivity.action}: ${ws.lastActivity.title}`
                            : `Created ${formatShortDate(ws.createdAt)}`)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted tabular-nums">
                        <span>{totalNotesCount} notes</span>
                        <span>·</span>
                        <span>{ws.counts.summaries} summaries</span>
                        <span>·</span>
                        <span>{ws.counts.quizzes} quizzes</span>
                        <span>·</span>
                        <span>{ws.counts.flashcards} cards</span>
                        <span>·</span>
                        <span>Modified {formatRelativeTime(ws.updatedAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--rail-bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--primary)]"
                          style={{ width: `${ws.progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                        {ws.progress}%
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => router.push(`/workspace/${ws.id}`)}
                    >
                      Open
                    </Button>
                    <WorkspaceActionMenu
                      workspace={ws}
                      busy={busyId === ws.id}
                      onOpen={() => router.push(`/workspace/${ws.id}`)}
                      onRename={() => {
                        setRenamingWs(ws);
                        setRenameValue(ws.name);
                      }}
                      onEdit={() => setEditingWs(ws)}
                      onDuplicate={() => void handleDuplicate(ws)}
                      onToggleArchive={() => void handleToggleArchive(ws)}
                      onDelete={() => setDeletingWs(ws)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Workspace Modal */}
      <WorkspaceCreateModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSaved={(ws) => {
          setCreateOpen(false);
          router.push(`/workspace/${ws.id}`);
        }}
      />

      {/* Edit Workspace Details Modal */}
      <WorkspaceCreateModal
        open={Boolean(editingWs)}
        mode="edit"
        initial={editingWs}
        onClose={() => setEditingWs(null)}
        onSaved={() => {
          setEditingWs(null);
          setNotice("Workspace details updated.");
          void fetchWorkspaces();
        }}
      />

      {/* Rename Modal */}
      {renamingWs ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Rename workspace"
        >
          <form
            onSubmit={submitRename}
            className="w-full max-w-md rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-foreground">Rename workspace</h3>
            <p className="mt-1 text-xs text-muted">Choose a new name for this workspace.</p>
            <Input
              className="mt-4"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              maxLength={120}
              required
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRenamingWs(null)}
                disabled={busyId === renamingWs.id}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busyId === renamingWs.id || !renameValue.trim()}>
                {busyId === renamingWs.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deletingWs ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm workspace deletion"
        >
          <div className="w-full max-w-md rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">
              Delete &ldquo;{deletingWs.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              This permanently removes this workspace along with its{" "}
              {deletingWs.counts.notes + deletingWs.counts.materials} notes,{" "}
              {deletingWs.counts.summaries} summaries, {deletingWs.counts.quizzes} quizzes, and{" "}
              {deletingWs.counts.flashcardDecks} flashcard decks. Other workspaces will not be
              affected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDeletingWs(null)}
                disabled={busyId === deletingWs.id}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void confirmDelete()}
                disabled={busyId === deletingWs.id}
              >
                {busyId === deletingWs.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Permanently"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
