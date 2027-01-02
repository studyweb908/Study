"use client";

import dynamic from "next/dynamic";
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
import { LiquidHeartButton } from "@/components/ui/liquid-heart-button";
import { MobileActionSheet, type MobileActionSheetItem } from "@/components/ui/mobile-action-sheet";
import { PortalPopover } from "@/components/ui/portal-popover";
import {
  SkeletonHandoff,
  StaggeredCardReveal,
  WorkspaceCardSkeletonGrid,
} from "@/components/ui/skeleton-handoff";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";

const WorkspaceCreateModal = dynamic(
  () =>
    import("@/components/workspace/workspace-create-modal").then(
      (m) => m.WorkspaceCreateModal
    ),
  { ssr: false }
);
import {
  formatRelativeTime,
  getWorkspaceColor,
} from "@/components/workspace/workspace-theme";
import { authApi, workspacesApi } from "@/lib/api";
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
  const menuAnchorRef = useRef<HTMLButtonElement | null>(null);

  const initialCache = workspacesApi.peekList({ archived: "active" });
  const [overview, setOverview] = useState<WorkspaceDashboardOverview | null>(
    () => initialCache?.overview ?? null
  );
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>(
    () => initialCache?.workspaces ?? []
  );
  const [subjects, setSubjects] = useState<string[]>(
    () => initialCache?.subjects ?? []
  );
  const [loading, setLoading] = useState(() => !initialCache);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem("studyweb_liked_workspaces");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") setLikedIds(parsed as Record<string, boolean>);
      }
    } catch {
      // ignore
    }
    let cancelled = false;
    authApi
      .me()
      .then(({ user }) => {
        if (cancelled) return;
        const remote = (user?.preferences as Record<string, unknown> | undefined)?.favoriteWorkspaces;
        if (remote && typeof remote === "object") {
          setLikedIds(remote as Record<string, boolean>);
          try {
            localStorage.setItem("studyweb_liked_workspaces", JSON.stringify(remote));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // ignore network errors during background hydration
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleWorkspaceLike = async (wsId: string, next: boolean) => {
    const prevMap = likedIds;
    const updated = { ...prevMap, [wsId]: next };
    setLikedIds(updated);
    try {
      localStorage.setItem("studyweb_liked_workspaces", JSON.stringify(updated));
    } catch {
      // ignore
    }
    try {
      await authApi.updateProfile({
        preferences: { favoriteWorkspaces: updated },
      });
    } catch {
      setLikedIds(prevMap);
      try {
        localStorage.setItem("studyweb_liked_workspaces", JSON.stringify(prevMap));
      } catch {
        // ignore
      }
      throw new Error("Could not save favorite.");
    }
  };

  const [search, setSearch] = useState("");
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>("active");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [sort, setSort] = useState<SortMode>("modified");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingWorkspace, setEditingWorkspace] = useState<WorkspaceRecord | null>(null);
  const [importing, setImporting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileActionWs, setMobileActionWs] = useState<WorkspaceCardSummary | null>(null);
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
      <div className="mx-auto w-full max-w-[1600px] space-y-4 pb-1 sm:space-y-6">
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
              className="h-11 sm:h-8"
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
              className="h-11 sm:h-8"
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
              <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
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

        {/* Workspace Cards Grid with 200ms Exact-Shape Skeleton Handoff */}
        <SkeletonHandoff
          loading={loading}
          skeleton={<WorkspaceCardSkeletonGrid count={4} />}
        >
          {workspaces.length === 0 ? (
            <GlassCard className="py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                <FolderKanban className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-foreground">
                {archiveFilter === "archived"
                  ? "No archived workspaces"
                  : "No workspaces yet"}
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
                {archiveFilter === "archived"
                  ? "Archived courses appear here when you move finished subjects out of your active list."
                  : "Create your first workspace or import a .zip backup to start uploading files and analyzing links."}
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
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {workspaces.map((ws, idx) => {
                const color = getWorkspaceColor(ws.color);
                const menuOpen = openMenuId === ws.id;
                const totalItems =
                  (ws.counts?.notes ?? 0) +
                  (ws.counts?.materials ?? 0) +
                  (ws.counts?.quizzes ?? 0) +
                  (ws.counts?.flashcards ?? 0);
                return (
                  <StaggeredCardReveal key={ws.id} index={idx}>
                    <GlassCard
                      layer={2}
                      interactive
                      onClick={() => router.push(`/workspace/${ws.id}`)}
                      className={cn(
                        "group relative cursor-pointer h-full p-4 sm:p-6",
                        menuOpen && "z-30"
                      )}
                    >
                    <div className="flex items-start justify-between gap-4">
                      <div
                        className={cn(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs",
                          color.bandClass
                        )}
                      >
                        <WorkspaceIconGlyph icon={ws.icon} className="h-5 w-5" />
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <LiquidHeartButton
                          size="sm"
                          liked={Boolean(likedIds[ws.id])}
                          onToggle={(next) => toggleWorkspaceLike(ws.id, next)}
                          ariaLabel={`Favorite ${ws.name}`}
                          data-testid={`workspace-heart-${ws.id}`}
                        />
                        <div className="relative">
                          <button
                            type="button"
                            aria-label={`Workspace actions for ${ws.name}`}
                            aria-expanded={menuOpen || mobileActionWs?.id === ws.id}
                            aria-haspopup="menu"
                            data-testid={`workspace-actions-trigger-${ws.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (typeof window !== "undefined" && window.innerWidth < 640) {
                                setMobileActionWs(ws);
                                return;
                              }
                              menuAnchorRef.current = e.currentTarget;
                              setOpenMenuId(menuOpen ? null : ws.id);
                            }}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 min-w-0">
                      <h3 className="type-title truncate font-semibold text-foreground group-hover:underline">
                        {ws.name}
                      </h3>
                      <p className="type-caption mt-1 truncate text-muted">
                        {ws.subject || "General study"}
                        {ws.description ? ` · ${ws.description}` : ""}
                      </p>
                    </div>

                    <div className="type-caption mt-4 flex flex-wrap items-center gap-4 text-muted">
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

                    <div className="type-caption mt-4 flex items-center justify-between border-t border-[var(--panel-divider)] pt-4 text-muted">
                      <span>{formatRelativeTime(ws.updatedAt)}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-foreground transition group-hover:translate-x-0.5">
                        Open <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                    </GlassCard>
                  </StaggeredCardReveal>
                );
              })}
            </div>
          )}
        </SkeletonHandoff>
      </div>

      {(() => {
        const activeMenuWs = workspaces.find((w) => w.id === openMenuId) || null;
        return (
          <PortalPopover
            open={Boolean(activeMenuWs)}
            onClose={() => setOpenMenuId(null)}
            anchorRef={menuAnchorRef}
            align="end"
            minWidth={184}
            ariaLabel={activeMenuWs ? `Workspace actions for ${activeMenuWs.name}` : "Workspace actions"}
            className="p-1.5 text-sm sm:text-xs"
          >
            {activeMenuWs ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId(null);
                    setModalMode("edit");
                    setEditingWorkspace(activeMenuWs);
                    setModalOpen(true);
                  }}
                  className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-8"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit details
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => void handleExport(e, activeMenuWs)}
                  className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-8"
                >
                  <Download className="h-3.5 w-3.5" /> Export ZIP
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => void handleDuplicate(e, activeMenuWs)}
                  className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-8"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => void handleToggleArchive(e, activeMenuWs)}
                  className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-foreground sm:min-h-8"
                >
                  {activeMenuWs.archived ? (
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
                  role="menuitem"
                  onClick={(e) => handleDelete(e, activeMenuWs)}
                  className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-red-600 dark:text-red-400 sm:min-h-8"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </>
            ) : null}
          </PortalPopover>
        );
      })()}

      <MobileActionSheet
        open={Boolean(mobileActionWs)}
        title={mobileActionWs?.name ?? "Workspace"}
        subtitle={mobileActionWs?.subject || "Workspace actions"}
        onClose={() => setMobileActionWs(null)}
        testId="workspace-row-action-sheet"
        items={
          mobileActionWs
            ? ([
                {
                  id: "edit",
                  label: "Edit details",
                  icon: Edit3,
                  onSelect: () => {
                    setModalMode("edit");
                    setEditingWorkspace(mobileActionWs);
                    setModalOpen(true);
                  },
                },
                {
                  id: "export",
                  label: "Export ZIP",
                  icon: Download,
                  onSelect: () => {
                    void workspacesApi
                      .exportWorkspace(mobileActionWs.id, mobileActionWs.name)
                      .then(() => setNotice(`Exported "${mobileActionWs.name}" as a ZIP archive.`))
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : "Failed to export workspace.")
                      );
                  },
                },
                {
                  id: "duplicate",
                  label: "Duplicate",
                  icon: Copy,
                  onSelect: () => {
                    void workspacesApi
                      .duplicate(mobileActionWs.id)
                      .then(async () => {
                        setNotice(`Duplicated "${mobileActionWs.name}".`);
                        await loadWorkspaces();
                      })
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : "Failed to duplicate workspace.")
                      );
                  },
                },
                {
                  id: "archive",
                  label: mobileActionWs.archived ? "Restore" : "Archive",
                  icon: mobileActionWs.archived ? ArchiveRestore : Archive,
                  onSelect: () => {
                    void workspacesApi
                      .update(mobileActionWs.id, { archived: !mobileActionWs.archived })
                      .then(async () => {
                        setNotice(
                          mobileActionWs.archived
                            ? `Restored "${mobileActionWs.name}".`
                            : `Archived "${mobileActionWs.name}".`
                        );
                        await loadWorkspaces();
                      })
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : "Failed to update workspace.")
                      );
                  },
                },
                {
                  id: "delete",
                  label: "Delete workspace",
                  icon: Trash2,
                  tone: "danger",
                  onSelect: () => setDeleteTarget(mobileActionWs),
                },
              ] satisfies MobileActionSheetItem[])
            : []
        }
      />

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
