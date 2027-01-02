"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, GitBranch, Layers, Trash2 } from "lucide-react";
import type { MindMapRecord } from "@/lib/api";
import {
  MindMapCanvas,
  MindMapOutline,
} from "@/components/mind-map/mind-map-canvas";
import { buildRichMindMapTree } from "@/lib/mind-map-layout";
import { cn } from "@/lib/utils";

const MindMapNodeDetailModal = dynamic(
  () =>
    import("@/components/mind-map/mind-map-node-detail").then(
      (m) => m.MindMapNodeDetailModal
    ),
  { ssr: false }
);

export { MindMapCardPreview } from "@/components/mind-map/mind-map-canvas";

export function MindMapViewer({
  map: initialMap,
  onRequestDelete,
  hideTopActions = false,
}: {
  map: MindMapRecord;
  onRequestDelete?: () => void;
  hideTopActions?: boolean;
}) {
  const [map, setMap] = useState(initialMap);

  useEffect(() => {
    setMap(initialMap);
  }, [initialMap]);

  const root = useMemo(() => buildRichMindMapTree(map.nodes), [map.nodes]);
  const [selectedId, setSelectedId] = useState<string | null>(root?.id ?? null);
  const [modalNodeId, setModalNodeId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<"map" | "outline">("map");

  useEffect(() => {
    if (root && selectedId && !map.nodes.some((n) => n.id === selectedId)) {
      setSelectedId(root.id);
    }
  }, [map.nodes, root, selectedId]);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return map.nodes.find((n) => n.id === selectedId) ?? null;
  }, [map.nodes, selectedId]);

  const parentLabel = useMemo(() => {
    if (!selected?.parentId) return null;
    return map.nodes.find((n) => n.id === selected.parentId)?.label ?? null;
  }, [map.nodes, selected]);

  const activeModalNodeId =
    modalNodeId && map.nodes.some((n) => n.id === modalNodeId) ? modalNodeId : null;

  const branchCount = root?.children?.length ?? 0;
  const nodeCount = map.nodes.length;

  if (!root) {
    return <p className="text-sm text-muted">This mind map has no nodes yet.</p>;
  }

  const role =
    !selected?.parentId || selected.id === root.id
      ? "Central topic"
      : root.children?.some((c) => c.id === selected.id)
        ? "Main branch"
        : "Subtopic";

  const selectedKeyPoints = selected?.keyPoints ?? [];
  const selectedExamples = selected?.examples ?? [];

  const handleInspectNode = (id: string) => {
    setSelectedId(id);
    setModalNodeId(id);
  };

  return (
    <div className="scrollbar-thin flex h-full min-h-0 flex-col overflow-y-auto px-0.5 pb-2 lg:overflow-hidden sm:px-2">
      <header className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-2.5">
        <div className="min-w-0 flex-1">
          {!hideTopActions ? (
            <Link
              href="/mind-maps"
              prefetch={false}
              className="mb-1 inline-flex min-h-10 items-center gap-1 text-xs font-medium text-muted transition hover:text-foreground sm:min-h-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All mind maps
            </Link>
          ) : null}
          <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-xl">
            {map.title}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs tabular-nums text-muted">
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3 w-3" />
              {branchCount} branches
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3 w-3" />
              {nodeCount} nodes
            </span>
          </p>
        </div>
        {!hideTopActions && onRequestDelete ? (
          <button
            type="button"
            onClick={onRequestDelete}
            aria-label="Delete mind map"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] px-3 text-xs font-medium text-red-600 transition hover:border-red-500/40 hover:bg-red-500/10 sm:min-h-8 sm:px-2.5 dark:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        ) : null}
      </header>

      <div
        role="tablist"
        aria-label="Mind map view"
        className="mb-2.5 grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "map"}
          onClick={() => setMobilePane("map")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition",
            mobilePane === "map"
              ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
              : "text-muted hover:text-foreground"
          )}
        >
          <GitBranch className="h-3.5 w-3.5" />
          Concept map
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "outline"}
          onClick={() => setMobilePane("outline")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition",
            mobilePane === "outline"
              ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
              : "text-muted hover:text-foreground"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          Topics &amp; details
        </button>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_min(348px,33%)] lg:gap-4">
        <div
          className={cn(
            "min-w-0 flex-col gap-2.5 lg:flex lg:min-h-0",
            mobilePane === "map" ? "flex flex-1" : "hidden"
          )}
        >
          <section className="glass-panel flex min-h-[320px] flex-1 flex-col overflow-hidden rounded-2xl sm:min-h-[380px] sm:rounded-3xl lg:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--panel-divider)] px-3 py-2 sm:px-4 sm:py-2.5">
              <p className="text-xs font-semibold text-foreground sm:text-sm">
                Interactive concept map
              </p>
              <p className="text-xs text-muted">
                Pinch or drag · Tap node for full guide
              </p>
            </div>
            <div className="min-h-0 flex-1 p-1.5 sm:p-3">
              <MindMapCanvas
                map={map}
                root={root}
                selectedId={selectedId}
                onSelect={handleInspectNode}
                className="h-full"
              />
            </div>
          </section>

          {/* Mobile Selected Concept Dock — instant readable details below the map */}
          {selected ? (
            <section
              data-testid="mindmap-mobile-dock"
              className="glass-panel shrink-0 space-y-2 rounded-2xl p-3 lg:hidden"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--primary)]">
                    {role}
                  </span>
                  <h2 className="truncate text-sm font-semibold text-foreground">
                    {selected.label}
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="mindmap-mobile-read-notes"
                  onClick={() => setModalNodeId(selected.id)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Read full notes
                </button>
              </div>
              {selected.detail?.trim() ? (
                <p className="line-clamp-3 text-xs leading-relaxed text-foreground/85">
                  {selected.detail}
                </p>
              ) : null}
              {selectedKeyPoints.length > 0 ? (
                <ul className="space-y-1 border-t border-[var(--panel-divider)] pt-2 text-xs leading-snug text-foreground/85">
                  {selectedKeyPoints.slice(0, 2).map((pt, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--primary)]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {selectedExamples.length > 0 ? (
                <p className="rounded-lg border border-amber-500/20 bg-amber-500/8 px-2.5 py-1.5 text-xs leading-snug text-foreground/90">
                  <span className="font-semibold">Example: </span>
                  {selectedExamples[0]}
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside
          className={cn(
            "min-w-0 flex-col gap-3 lg:flex lg:min-h-0 lg:overflow-hidden",
            mobilePane === "outline" ? "flex flex-1" : "hidden"
          )}
        >
          <section className="glass-panel flex max-h-[340px] flex-col overflow-hidden rounded-2xl sm:rounded-3xl lg:max-h-none lg:min-h-0 lg:flex-1">
            <div className="shrink-0 border-b border-[var(--panel-divider)] px-3.5 py-2.5">
              <p className="text-sm font-semibold text-foreground">Topics</p>
              <p className="text-xs text-muted">Click any topic to read key points &amp; examples</p>
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2.5">
              <MindMapOutline map={map} root={root} selectedId={selectedId} onSelect={handleInspectNode} />
            </div>
          </section>

          <section className="glass-panel max-h-[340px] shrink-0 overflow-y-auto rounded-2xl p-3.5 scrollbar-thin sm:rounded-3xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
                Selected node
              </p>
              {selected ? (
                <button
                  type="button"
                  data-testid="open-mindmap-guide-btn"
                  onClick={() => setModalNodeId(selected.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-xs font-semibold text-foreground transition hover:border-[var(--primary)]/40 hover:bg-[var(--panel-hover)] sm:min-h-8 sm:rounded-lg sm:px-2.5"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Full guide
                </button>
              ) : null}
            </div>
            {selected ? (
              <>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <h2 className="break-words text-sm font-semibold leading-snug text-foreground sm:text-base">
                    {selected.label}
                  </h2>
                  <span
                    className={cn(
                      "shrink-0 rounded-md border border-[var(--panel-border)] px-2 py-0.5 text-[10px] font-medium",
                      role === "Central topic"
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "bg-[var(--panel-subtle)] text-muted"
                    )}
                  >
                    {role}
                  </span>
                </div>
                <p className="mt-1.5 break-words text-xs leading-relaxed text-foreground/85 sm:text-sm">
                  {selected.detail?.trim()
                    ? selected.detail
                    : role === "Central topic"
                      ? "Main theme of this mind map. Explore the connected branches around it."
                      : role === "Main branch"
                        ? "Key category linked to the central topic."
                        : "Supporting concept under its parent branch."}
                </p>

                {selectedKeyPoints.length > 0 ? (
                  <div className="mt-2.5 space-y-1 border-t border-[var(--panel-divider)] pt-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Key Points ({selectedKeyPoints.length})
                    </p>
                    <ul className="space-y-1 text-xs leading-relaxed text-foreground/85">
                      {selectedKeyPoints.slice(0, 3).map((pt, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selectedExamples.length > 0 ? (
                  <div className="mt-2.5 space-y-1 border-t border-[var(--panel-divider)] pt-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Examples ({selectedExamples.length})
                    </p>
                    <ul className="space-y-1 text-xs leading-relaxed text-foreground/85">
                      {selectedExamples.slice(0, 2).map((ex, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-amber-500/20 bg-amber-500/8 px-2.5 py-1.5"
                        >
                          {ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {parentLabel ? (
                  <p className="mt-2.5 text-xs text-muted">
                    Parent:{" "}
                    <button
                      type="button"
                      className="inline-flex min-h-8 items-center font-medium text-foreground underline underline-offset-4 hover:opacity-80 sm:min-h-0"
                      onClick={() => selected.parentId && setSelectedId(selected.parentId)}
                    >
                      {parentLabel}
                    </button>
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Select a node to inspect details.</p>
            )}
          </section>
        </aside>
      </div>

      <MindMapNodeDetailModal
        open={Boolean(activeModalNodeId)}
        mapTitle={map.title}
        nodes={map.nodes}
        nodeId={activeModalNodeId}
        onSelectNode={(id) => {
          setSelectedId(id);
          setModalNodeId(id);
        }}
        onClose={() => setModalNodeId(null)}
      />
    </div>
  );
}
