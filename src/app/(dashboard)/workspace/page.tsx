"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  ClipboardList,
  Copy,
  Download,
  Edit3,
  FileText,
  FolderKanban,
  Layers,
  Loader2,
  MoreVertical,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { WorkspaceCreateModal } from "@/components/workspace/workspace-create-modal";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import {
  formatRelativeTime,
  getWorkspaceColor,
} from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceCardSummary,
  WorkspaceDashboardOverview,
  WorkspaceRecord,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type ArchiveFilter = "active" | "archived" | "all";
type SortMode = "modified" | "created" | "alpha";

export default function WorkspacesPage() {
  const router = useRouter();
  const importInputRef = useRef<HTMLInputElement>(null);

  const [overview, setOverview] = useState<WorkspaceDashboardOverview | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>("active");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [sort, setSort] = useState<SortMode>("modified");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingWorkspace, setEditingWorkspace] = useState<WorkspaceRecord | null>(null);
  const [importing, setImporting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceCardSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    setError("");
    const params = {
      search: search.trim() || undefined,
      archived: archiveFilter,
      subject: subjectFilter || undefined,
      sort,
    };
    const cached = workspacesApi.peekList(params);
    if (cached) {
      setOverview(cached.overview);
      setWorkspaces(cached.workspaces);
      setSubjects(cached.subjects);
      setLoading(false);
    }
    try {
      const res = await workspacesApi.list(params);
      setOverview(res.overview);
      setWorkspaces(res.workspaces);
      setSubjects(res.subjects);
    } catch (e) {
      if (!cached) {
        setError(e instanceof Error ? e.message : "Failed to load workspaces");
      }
    } finally {
      setLoading(false);
    }
  }, [search, archiveFilter, subjectFilter, sort]);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  useEffect(() => {
    if (!openMenuId) return;
    const handleWindowClick = () => setOpenMenuId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("click", handleWindowClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  async function handleImportZip(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setError("");
    setNotice("");
    try {
      const res = await workspacesApi.importWorkspace(file);
      setNotice(`Imported workspace "${res.workspace.name}" successfully.`);
      router.push(`/workspace/${res.workspace.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import workspace ZIP.");
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }

  async function handleExport(e: React.MouseEvent, ws: WorkspaceCardSummary) {
    e.stopPropagation();
    setOpenMenuId(null);
    try {
      await workspacesApi.exportWorkspace(ws.id, ws.name);
      setNotice(`Exported "${ws.name}" as a ZIP archive.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export workspace.");
    }
  }

  async function handleDuplicate(e: React.MouseEvent, ws: WorkspaceCardSummary) {
    e.stopPropagation();
    setOpenMenuId(null);
    try {
      await workspacesApi.duplicate(ws.id);
      setNotice(`Duplicated "${ws.name}".`);
      await loadWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to duplicate workspace.");
    }
  }

  async function handleToggleArchive(e: React.MouseEvent, ws: WorkspaceCardSummary) {
    e.stopPropagation();
    setOpenMenuId(null);
    try {
      await workspacesApi.update(ws.id, { archived: !ws.archived });
      setNotice(ws.archived ? `Restored "${ws.name}".` : `Archived "${ws.name}".`);
      await loadWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update workspace.");
    }
  }

  function handleDelete(e: React.MouseEvent, ws: WorkspaceCardSummary) {
    e.stopPropagation();
    setOpenMenuId(null);
    setDeleteTarget(ws);
  }

  async function confirmDeleteWorkspace() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    setError("");
    try {
      await workspacesApi.remove(target.id);
      setDeleteTarget(null);
      setNotice(`Deleted "${target.name}".`);
      await loadWorkspaces();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete workspace.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Workspaces"
          subtitle="Organize uploaded files, links, quizzes, flashcards, and mind maps by subject"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
        {/* Workspace Studio Header Stats */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total workspaces
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {overview?.totalWorkspaces ?? 0}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {overview?.totalWorkspaces === 1 ? "workspace" : "workspaces"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-600">
                <FolderKanban className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {overview?.archivedWorkspaces ?? 0} archived
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Subjects
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {subjects.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {subjects.length === 1 ? "subject" : "subjects"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-500/25 bg-purple-500/12 text-purple-600">
                <Layers className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              Organise by course, topic, or exam
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Materials &amp; notes
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {overview?.totalNotes ?? 0}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {overview?.totalMaterials ?? 0} materials
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <FileText className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              Upload PDFs, links, and study notes
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Quizzes &amp; decks
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {overview?.totalQuizzes ?? 0}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {overview?.totalFlashcards ?? 0} flashcards
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-600">
                <ClipboardList className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              Generate from your workspace content
            </p>
          </GlassCard>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SlidingTabs<ArchiveFilter>
              layoutId="workspace-archive-tabs"
              value={archiveFilter}
              onChange={setArchiveFilter}
              size="sm"
              ariaLabel="Filter workspaces"
              items={[
                { value: "active", label: "Active", count: overview?.totalWorkspaces ?? 0 },
                { value: "archived", label: "Archived", count: overview?.archivedWorkspaces ?? 0 },
                { value: "all", label: "All" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={handleImportZip}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 sm:h-8"
              disabled={importing}
              onClick={() => importInputRef.current?.click()}
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {importing ? "Importing…" : "Import ZIP"}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-10 sm:h-8"
              onClick={() => {
                setModalMode("create");
                setEditingWorkspace(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Workspace
            </Button>
          </div>
        </div>

        {notice ? (
          <div
            role="status"
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            {notice}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-300"
          >
            {error}
          </div>
        ) : null}

        {/* Search & Filter Row */}
        <GlassCard className="p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workspaces…"
                aria-label="Search workspaces"
                className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-3 text-base text-foreground outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-foreground/20 sm:h-9 sm:text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {subjects.length > 0 ? (
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  aria-label="Filter by subject"
                  className="h-11 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base text-foreground outline-none sm:h-9 sm:flex-none sm:text-xs"
                >
                  <option value="">All subjects</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : null}

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                aria-label="Sort workspaces"
                className="h-11 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base text-foreground outline-none sm:h-9 sm:flex-none sm:text-xs"
              >
                <option value="modified">Recently updated</option>
                <option value="created">Newest first</option>
                <option value="alpha">Alphabetical</option>
              </select>
            </div>
          </div>
        </GlassCard>

        {/* Workspace Cards Grid */}
        {loading ? (
          <div className="py-16 text-center text-sm text-muted">Loading workspaces…</div>
        ) : workspaces.length === 0 ? (
          <GlassCard className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
              <FolderKanban className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">No workspaces yet</h2>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Create your first workspace or import a `.zip` backup to start uploading files and
              analyzing links.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  setModalMode("create");
                  setEditingWorkspace(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Workspace
              </Button>
            </div>
          </GlassCard>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {workspaces.map((ws) => {
              const color = getWorkspaceColor(ws.color);
              const menuOpen = openMenuId === ws.id;
              const totalItems =
                (ws.counts?.notes ?? 0) +
                (ws.counts?.materials ?? 0) +
                (ws.counts?.quizzes ?? 0) +
                (ws.counts?.flashcards ?? 0);
              return (
                <GlassCard
                  key={ws.id}
                  interactive
                  onClick={() => router.push(`/workspace/${ws.id}`)}
                  className={cn(
                    "group relative cursor-pointer h-full p-4 sm:p-5",
                    menuOpen && "z-30"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={cn(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs",
                        color.bandClass
                      )}
                    >
                      <WorkspaceIconGlyph icon={ws.icon} className="h-5 w-5" />
                    </div>

                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={`Workspace actions for ${ws.name}`}
                        aria-expanded={menuOpen}
                        onClick={() => setOpenMenuId(menuOpen ? null : ws.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-8 sm:w-8"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {menuOpen ? (
                        <div className="dropdown-panel absolute right-0 top-11 w-48 p-1.5 text-sm sm:top-9 sm:w-44 sm:text-xs">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(null);
                              setModalMode("edit");
                              setEditingWorkspace(ws);
                              setModalOpen(true);
                            }}
                            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-0"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit details
                          </button>
                          <button
                            type="button"
                            onClick={(e) => void handleExport(e, ws)}
                            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-0"
                          >
                            <Download className="h-3.5 w-3.5" /> Export ZIP
                          </button>
                          <button
                            type="button"
                            onClick={(e) => void handleDuplicate(e, ws)}
                            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-0"
                          >
                            <Copy className="h-3.5 w-3.5" /> Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={(e) => void handleToggleArchive(e, ws)}
                            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-0"
                          >
                            {ws.archived ? (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5" /> Restore
                              </>
                            ) : (
                              <>
                                <Archive className="h-3.5 w-3.5" /> Archive
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDelete(e, ws)}
                            className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-red-600 dark:text-red-400 sm:min-h-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 min-w-0">
                    <h3 className="truncate text-base font-semibold text-foreground group-hover:underline">
                      {ws.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {ws.subject || "General study"}
                      {ws.description ? ` · ${ws.description}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {(ws.counts?.notes ?? 0) + (ws.counts?.materials ?? 0)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ClipboardList className="h-3.5 w-3.5" />
                      {ws.counts.quizzes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5" />
                      {ws.counts.flashcards}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5" />
                      {totalItems}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--panel-divider)] pt-3 text-[11px] text-muted">
                    <span>{formatRelativeTime(ws.updatedAt)}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground transition group-hover:translate-x-0.5">
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      <WorkspaceCreateModal
        open={modalOpen}
        mode={modalMode}
        initial={editingWorkspace}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          setModalOpen(false);
          if (modalMode === "create") {
            router.push(`/workspace/${saved.id}`);
          } else {
            void loadWorkspaces();
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete workspace?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" and all its materials, quizzes, flashcards, and mind maps? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete workspace"
        destructive
        confirming={deleting}
        onConfirm={confirmDeleteWorkspace}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
