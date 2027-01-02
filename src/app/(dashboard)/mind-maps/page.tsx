"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Loader2,
  MoreVertical,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { PortalPopover } from "@/components/ui/portal-popover";
import {
  SkeletonHandoff,
  WorkspaceCardSkeletonGrid,
} from "@/components/ui/skeleton-handoff";
import { MindMapCardPreview } from "@/components/mind-map/mind-map-canvas";
import { aiApi, mindMapsApi, workspacesApi, type MindMapRecord } from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;

function MindMapListCard({
  map,
  onDelete,
  deleting,
}: {
  map: MindMapRecord;
  onDelete: (map: MindMapRecord) => void;
  deleting?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const closeMenu = () => {
    setMenuOpen(false);
    setConfirming(false);
  };

  return (
    <GlassCard interactive className="relative p-4 sm:h-full">
      <div className="absolute right-2.5 top-2.5 z-20">
        <button
          ref={buttonRef}
          type="button"
          aria-label="Mind map options"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          disabled={deleting}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (menuOpen) {
              closeMenu();
            } else {
              setConfirming(false);
              setMenuOpen(true);
            }
          }}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/90 text-muted shadow-xs backdrop-blur-md transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8 sm:rounded-lg"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        <PortalPopover
          open={menuOpen}
          onClose={closeMenu}
          anchorRef={buttonRef}
          align="end"
          minWidth={168}
          ariaLabel="Mind map actions"
          className="p-1"
        >
          <button
            type="button"
            role="menuitem"
            className={cn(
              "dropdown-item flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition sm:min-h-8",
              confirming
                ? "bg-red-500/15 font-medium text-red-600 dark:text-red-400"
                : "text-red-600 hover:bg-red-500/10 dark:text-red-400"
            )}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!confirming) {
                setConfirming(true);
                return;
              }
              closeMenu();
              onDelete(map);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirming ? "Confirm delete" : "Delete"}
          </button>
        </PortalPopover>
      </div>

      <Link href={`/mind-maps/${map._id}`} prefetch={false} className="block">
        <div className="overflow-hidden rounded-xl border border-[var(--panel-divider)] bg-[var(--panel-subtle)]/70 h-48">
          <MindMapCardPreview map={map} />
        </div>
        <div className="mt-3 flex items-center gap-2 pr-8">
          <GitBranch className="h-4 w-4 shrink-0 text-muted" />
          <h3 className="truncate text-sm font-semibold text-foreground">{map.title}</h3>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-muted">
          <span>{map.nodes.length} nodes</span>
          {map.updatedAt || map.createdAt ? (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {new Date(
                  map.updatedAt || map.createdAt || ""
                ).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </>
          ) : null}
        </div>
      </Link>
    </GlassCard>
  );
}

export default function MindMapsPage() {
  const [maps, setMaps] = useState<MindMapRecord[]>(() => {
    const cached = mindMapsApi.peekList()?.maps;
    if (!cached) return [];
    return [...cached].sort((a, b) => {
      const ta = new Date(a.createdAt || a.updatedAt || 0).getTime();
      const tb = new Date(b.createdAt || b.updatedAt || 0).getTime();
      return tb - ta;
    });
  });
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>(
    () => workspacesApi.peekList({ archived: "active" })?.workspaces ?? []
  );
  const [workspaceId, setWorkspaceId] = useState(() => {
    const list = workspacesApi.peekList({ archived: "active" })?.workspaces ?? [];
    const preferred =
      list.find((w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0) ??
      list[0];
    return preferred?.id ?? "";
  });
  const [mobileCreateOpen, setMobileCreateOpen] = useState(false);
  const [showCustomSource, setShowCustomSource] = useState(false);
  const [focusTopic, setFocusTopic] = useState("");
  const [customText, setCustomText] = useState("");
  const [loading, setLoading] = useState(
    () => !mindMapsApi.peekList() && !workspacesApi.peekList({ archived: "active" })
  );
  const [generating, setGenerating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const [mapRes, wsRes] = await Promise.all([
        mindMapsApi.list(),
        workspacesApi.list({ archived: "active" }),
      ]);
      const sorted = [...mapRes.maps].sort((a, b) => {
        const ta = new Date(a.createdAt || a.updatedAt || 0).getTime();
        const tb = new Date(b.createdAt || b.updatedAt || 0).getTime();
        return tb - ta;
      });
      setMaps(sorted);
      setWorkspaces(wsRes.workspaces);
      if (wsRes.workspaces.length > 0) {
        const preferred =
          wsRes.workspaces.find(
            (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
          ) ?? wsRes.workspaces[0];
        setWorkspaceId((prev) => prev || preferred.id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const filteredMaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return maps;
    return maps.filter((m) => m.title.toLowerCase().includes(q));
  }, [maps, search]);

  const totalPages = Math.max(1, Math.ceil(filteredMaps.length / PAGE_SIZE));

  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);

  const pageMaps = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredMaps.slice(start, start + PAGE_SIZE);
  }, [filteredMaps, page]);

  const trimmedNotes = customText.trim();
  const canCreate = Boolean(workspaceId || trimmedNotes.length >= 20);

  async function createMap() {
    if (!canCreate) {
      setError("Select a workspace with uploaded materials or paste at least 20 characters of study notes.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      await aiApi.generateMindMap({
        workspaceId: workspaceId || undefined,
        focusTopic: focusTopic.trim() || undefined,
        text: trimmedNotes || undefined,
      });
      setPage(1);
      setFocusTopic("");
      setCustomText("");
      setMobileCreateOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function removeMap(map: MindMapRecord) {
    setDeletingId(map._id);
    setError("");
    try {
      await mindMapsApi.delete(map._id);
      setMaps((prev) => prev.filter((m) => m._id !== map._id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete mind map");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Mind Maps"
          subtitle="Structured visual concept maps generated from your workspace materials"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-3.5 pb-3 sm:space-y-4 sm:pb-2">
        <GlassCard className="space-y-3 p-3 sm:p-4">
          {/* Compact Search + Mobile New Mind Map toggle */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="flex w-full items-end gap-2 sm:max-w-[240px]">
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                    Search maps
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted sm:h-3.5 sm:w-3.5" />
                    <input
                      type="search"
                      aria-label="Filter mind maps by title"
                      placeholder="Filter by title…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-3 text-base text-foreground backdrop-blur-md outline-none placeholder:text-muted focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-10 sm:text-sm"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  data-testid="mindmaps-mobile-new-toggle"
                  aria-expanded={mobileCreateOpen}
                  onClick={() => setMobileCreateOpen((v) => !v)}
                  className="h-11 shrink-0 px-3.5 sm:hidden"
                >
                  <Plus className="h-4 w-4" />
                  <span>New</span>
                </Button>
              </div>

              <div
                className={cn(
                  "flex-col gap-2.5 sm:flex sm:flex-1 sm:flex-row sm:items-end",
                  mobileCreateOpen ? "flex" : "hidden"
                )}
              >
                {workspaces.length > 0 ? (
                  <div className="w-full sm:max-w-xs sm:flex-1">
                    <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                      Source workspace
                    </label>
                    <WorkspaceSelect
                      workspaces={workspaces}
                      value={workspaceId}
                      onChange={(next) => {
                        setWorkspaceId(next);
                        setError("");
                      }}
                      placeholder="Choose a workspace"
                      testId="mindmaps-workspace-select"
                    />
                  </div>
                ) : loading ? (
                  <div className="w-full sm:max-w-xs sm:flex-1">
                    <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                      Source workspace
                    </span>
                    <div className="h-11 rounded-xl border border-[var(--panel-border)] px-3 py-2.5 text-xs text-muted sm:h-10 sm:py-2">
                      Loading workspaces…
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted sm:text-sm">
                    Upload materials in a{" "}
                    <Link
                      href="/workspace"
                      prefetch={false}
                      className="font-medium text-[var(--primary)] hover:underline"
                    >
                      Workspace
                    </Link>{" "}
                    or paste study notes below.
                  </p>
                )}
              </div>
            </div>

            <div
              className={cn(
                "flex-wrap items-center gap-2 sm:flex",
                mobileCreateOpen ? "flex" : "hidden"
              )}
            >
              <button
                type="button"
                data-testid="mindmaps-custom-source-toggle"
                aria-expanded={showCustomSource}
                onClick={() => setShowCustomSource((v) => !v)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-transparent px-3 text-xs font-medium text-muted transition hover:border-foreground/25 hover:text-foreground sm:h-10"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>Focus or paste notes</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    showCustomSource && "rotate-180"
                  )}
                />
              </button>

              <Button
                size="sm"
                className="h-11 flex-1 shrink-0 sm:h-10 sm:flex-none sm:px-3.5"
                data-testid="mindmaps-create-button"
                onClick={() => void createMap()}
                disabled={generating || !canCreate}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Create mind map
                  </>
                )}
              </Button>
            </div>
          </div>

          {showCustomSource && (mobileCreateOpen || true) ? (
            <div
              className={cn(
                "grid gap-2.5 border-t border-[var(--panel-divider)] pt-3 sm:grid-cols-2",
                mobileCreateOpen ? "grid" : "hidden sm:grid"
              )}
            >
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.1em] text-muted sm:text-[11px]">
                  Focus Topic (optional)
                </label>
                <Input
                  data-testid="mindmaps-focus-input"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  placeholder="e.g. Glycolysis regulation steps or Chapter 4 theorems"
                  className="text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.1em] text-muted sm:text-[11px]">
                  Paste Study Notes (optional)
                </label>
                <Textarea
                  data-testid="mindmaps-notes-textarea"
                  value={customText}
                  onChange={(e) => {
                    setCustomText(e.target.value);
                    setError("");
                  }}
                  placeholder="Paste key definitions, equations, dates, or lecture text here…"
                  className="min-h-[76px] text-base sm:text-sm"
                />
              </div>
            </div>
          ) : null}
        </GlassCard>

        {error ? (
          <div className="rounded-xl border border-red-500/25 bg-red-500/8 px-3.5 py-2 text-xs text-red-600 sm:text-sm dark:text-red-400">
            {error}
          </div>
        ) : null}

        <SkeletonHandoff
          loading={loading}
          skeleton={<WorkspaceCardSkeletonGrid count={4} />}
        >
          {maps.length === 0 ? (
            <GlassCard className="p-7 text-center sm:p-10">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                <GitBranch className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">No mind maps yet</p>
              <p className="mt-1 text-xs text-muted">
                Tap New above to choose a workspace and create your first concept tree.
              </p>
            </GlassCard>
          ) : filteredMaps.length === 0 ? (
            <GlassCard className="p-8 text-center">
              <p className="text-sm text-muted">No mind maps match your search.</p>
            </GlassCard>
          ) : (
            <>
              <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {pageMaps.map((map) => (
                  <MindMapListCard
                    key={map._id}
                    map={map}
                    onDelete={(m) => void removeMap(m)}
                    deleting={deletingId === map._id}
                  />
                ))}
              </div>

              {filteredMaps.length > PAGE_SIZE ? (
                <div className="flex items-center justify-end gap-2">
                  <span className="mr-1 font-mono text-xs tabular-nums text-muted">
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </>
          )}
        </SkeletonHandoff>
      </div>
    </PageShell>
  );
}
