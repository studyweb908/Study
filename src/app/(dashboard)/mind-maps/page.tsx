"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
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
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      setConfirming(false);
      return;
    }
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  return (
    <GlassCard interactive className="relative h-full p-4">
      <div ref={menuRef} className="absolute right-2.5 top-2.5 z-20">
        <button
          type="button"
          aria-label="Mind map options"
          disabled={deleting}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((o) => !o);
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)]/90 text-muted shadow-xs backdrop-blur-md transition hover:bg-[var(--panel-hover)] hover:text-foreground"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        {menuOpen ? (
          <div className="absolute right-0 top-full mt-1.5 min-w-[10.5rem] overflow-hidden rounded-xl border border-[var(--dropdown-border)] bg-[var(--dropdown-bg)] p-1 shadow-xl backdrop-blur-xl">
            <button
              type="button"
              className={cn(
                "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition sm:min-h-8",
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
                setMenuOpen(false);
                setConfirming(false);
                onDelete(map);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirming ? "Confirm delete" : "Delete"}
            </button>
          </div>
        ) : null}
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
            <span aria-hidden="true">·</span>
            <span>{new Date(map.updatedAt || map.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          </div>
      </Link>
    </GlassCard>
  );
}

export default function MindMapsPage() {
  const [maps, setMaps] = useState<MindMapRecord[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [showCustomSource, setShowCustomSource] = useState(false);
  const [focusTopic, setFocusTopic] = useState("");
  const [customText, setCustomText] = useState("");
  const [loading, setLoading] = useState(true);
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
        {/* Mind Maps Studio Header Stats */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-2">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total mind maps
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {maps.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {maps.length === 1 ? "map" : "maps"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-600">
                <GitBranch className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {filteredMaps.length} visible{search ? ` of ${maps.length} total` : ""}
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total nodes
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {maps.reduce((sum, m) => sum + (m.nodes?.length || 0), 0)}
                  </span>
                  <span className="text-sm font-medium text-muted">across all maps</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <LayoutDashboard className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              Visual concept trees from your materials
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
                    {workspaces.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {workspaces.length === 1 ? "workspace" : "workspaces"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-500/25 bg-purple-500/12 text-purple-600">
                <FolderKanban className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              Generate maps from workspace content
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Avg nodes per map
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {maps.length > 0 ? Math.round(maps.reduce((sum, m) => sum + (m.nodes?.length || 0), 0) / maps.length) : 0}
                  </span>
                  <span className="text-sm font-medium text-muted">per concept tree</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-600">
                <ClipboardList className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>
        </div>
        <GlassCard className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="w-full sm:max-w-[220px]">
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Search maps
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    placeholder="Filter by title…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pl-8 pr-2.5 text-sm text-foreground backdrop-blur-md outline-none placeholder:text-muted focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:rounded-xl"
                  />
                </div>
              </div>

              {workspaces.length > 0 ? (
                <div className="w-full sm:max-w-xs sm:flex-1">
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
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
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    Source workspace
                  </span>
                  <div className="h-9 rounded-lg border border-[var(--panel-border)] px-3 py-2 text-xs text-muted">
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="mindmaps-custom-source-toggle"
                aria-expanded={showCustomSource}
                onClick={() => setShowCustomSource((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-transparent px-2.5 text-xs font-medium text-muted transition hover:border-foreground/25 hover:text-foreground sm:rounded-xl"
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
                className="h-9 flex-1 shrink-0 sm:flex-none sm:px-3.5"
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

          {showCustomSource ? (
            <div className="grid gap-2.5 border-t border-[var(--panel-divider)] pt-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
                  Focus Topic (optional)
                </label>
                <Input
                  data-testid="mindmaps-focus-input"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  placeholder="e.g. Glycolysis regulation steps or Chapter 4 theorems"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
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
                  className="min-h-[76px]"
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

        {maps.length === 0 ? (
          <GlassCard className="p-7 text-center sm:p-10">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
              <GitBranch className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-foreground">No mind maps yet</p>
            <p className="mt-1 text-xs text-muted">
              Choose a workspace above and create your first interactive concept tree.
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </PageShell>
  );
}
