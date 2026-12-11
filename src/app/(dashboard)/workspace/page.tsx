"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Copy,
  Edit3,
  FolderKanban,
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
        aria-label={`More options for ${workspace.name}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open ? (
        <div
          className="dropdown-panel absolute right-0 top-full mt-1.5 w-44"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <button
            type="button"
            className="dropdown-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium"
            onClick={() => {
              setOpen(false);
              onOpen();
            }}
          >
            <ArrowRight className="h-3.5 w-3.5 text-muted" />
            Open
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
                Restore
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
            Delete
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [archivedTab, setArchivedTab] = useState<"active" | "archived">("active");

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
        sort: "modified",
      });
      setOverview(data.overview);
      setWorkspaces(data.workspaces);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces.");
    } finally {
      setLoading(false);
    }
  }, [search, archivedTab]);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        void fetchWorkspaces();
      },
      search ? 180 : 0
    );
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
      setNotice(`Renamed to "${renameValue.trim()}".`);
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

  const archivedCount = overview?.archivedWorkspaces ?? 0;

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Workspaces"
          subtitle="Keep each subject's notes, quizzes, flashcards, and plans in one simple place"
        />
      }
    >
      <div className="mx-auto max-w-6xl space-y-6 pb-8">
        {/* Clean Single Action Header */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Your study spaces
            </h2>
            {!loading && overview ? (
              <p className="mt-1 text-xs text-muted tabular-nums sm:text-sm">
                {overview.totalWorkspaces} workspace{overview.totalWorkspaces === 1 ? "" : "s"}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {overview.totalNotes + overview.totalMaterials} note
                {overview.totalNotes + overview.totalMaterials === 1 ? "" : "s"}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {overview.totalQuizzes} {overview.totalQuizzes === 1 ? "quiz" : "quizzes"}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {overview.totalFlashcards} flashcard{overview.totalFlashcards === 1 ? "" : "s"}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted sm:text-sm">
                Pick a workspace to study, or create a new one for any class or exam.
              </p>
            )}
          </div>

          <Button
            type="button"
            className="w-full shrink-0 whitespace-nowrap sm:w-auto"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" />
            New Workspace
          </Button>
        </section>

        {notice ? (
          <div
            role="status"
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            {notice}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-300"
          >
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void fetchWorkspaces()}>
              Retry
            </Button>
          </div>
        ) : null}

        {/* Minimal Search + Active/Archived Switch */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workspaces..."
              className="pl-9"
              aria-label="Search workspaces"
            />
          </div>

          {archivedCount > 0 || archivedTab === "archived" ? (
            <div className="inline-flex self-start rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-1">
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
                Archived ({archivedCount})
              </button>
            </div>
          ) : null}
        </div>

        {/* Workspace Cards Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]"
              />
            ))}
          </div>
        ) : workspaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--panel-border)] bg-[var(--surface-solid)] px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--rail-bg)] text-foreground">
              <FolderKanban className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">
              {archivedTab === "archived"
                ? "No archived workspaces"
                : search
                  ? "No workspaces match your search"
                  : "Create your first workspace"}
            </h3>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              {archivedTab === "archived"
                ? "Archived workspaces stay tucked away here until you restore them."
                : search
                  ? "Try a different keyword or clear the search box."
                  : "Create a workspace for a subject like Biology or Math, add your notes, and turn them into summaries, quizzes, and flashcards."}
            </p>
            {archivedTab === "active" && !search ? (
              <Button className="mt-5" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Workspace
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws) => {
              const theme = getWorkspaceColor(ws.color);
              const totalNotesCount = ws.counts.notes + ws.counts.materials;
              return (
                <div
                  key={ws.id}
                  className="group relative flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 transition hover:border-[var(--primary)]/35 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/workspace/${ws.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3"
                      >
                        <span
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                            theme.bandClass
                          )}
                        >
                          <WorkspaceIconGlyph icon={ws.icon} className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-semibold text-foreground group-hover:underline">
                            {ws.name}
                          </h3>
                          <p className="truncate text-xs text-muted">
                            {ws.subject || "General study"}
                          </p>
                        </div>
                      </Link>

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

                    {ws.description ? (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted">
                        {ws.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-5 space-y-3 border-t border-[var(--panel-divider)] pt-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted tabular-nums">
                      <span>
                        {totalNotesCount} note{totalNotesCount === 1 ? "" : "s"}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {ws.counts.quizzes} quiz{ws.counts.quizzes === 1 ? "" : "zes"}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {ws.counts.flashcards} cards
                      </span>
                      <span className="font-semibold text-foreground">{ws.progress}%</span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, ws.progress))}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <span className="text-muted">
                        Updated {formatRelativeTime(ws.updatedAt)}
                      </span>
                      <Link
                        href={`/workspace/${ws.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Simple 3-Step Guide for Beginners */}
        {!loading && archivedTab === "active" && !search ? (
          <section
            aria-label="How workspaces work"
            className="rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/60 px-5 py-4"
          >
            <p className="text-xs font-semibold text-foreground">How to use Workspaces</p>
            <div className="mt-2.5 grid gap-3 text-xs text-muted sm:grid-cols-3">
              <div>
                <span className="font-semibold text-foreground">01. Pick or create a subject</span>
                <p className="mt-0.5 leading-relaxed">
                  Click New Workspace above and enter a class or exam name.
                </p>
              </div>
              <div>
                <span className="font-semibold text-foreground">02. Add your study notes</span>
                <p className="mt-0.5 leading-relaxed">
                  Open the workspace and type notes or upload a PDF or document.
                </p>
              </div>
              <div>
                <span className="font-semibold text-foreground">03. Study with AI tools</span>
                <p className="mt-0.5 leading-relaxed">
                  Switch tabs inside the workspace for summaries, quizzes, flashcards, and mind maps.
                </p>
              </div>
            </div>
          </section>
        ) : null}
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
          setNotice("Workspace updated.");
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
          onClick={(e) => {
            if (e.target === e.currentTarget && busyId !== renamingWs.id) setRenamingWs(null);
          }}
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
          onClick={(e) => {
            if (e.target === e.currentTarget && busyId !== deletingWs.id) setDeletingWs(null);
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">
              Delete &ldquo;{deletingWs.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              This permanently removes this workspace and its{" "}
              {deletingWs.counts.notes + deletingWs.counts.materials} notes,{" "}
              {deletingWs.counts.summaries} summaries, {deletingWs.counts.quizzes} quizzes, and{" "}
              {deletingWs.counts.flashcardDecks} flashcard decks.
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
                  "Delete"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
