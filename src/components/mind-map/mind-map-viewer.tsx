"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, GitBranch, Layers } from "lucide-react";
import type { MindMapRecord } from "@/lib/api";
import {
  MindMapCanvas,
  MindMapOutline,
  buildMindMapTree,
} from "@/components/mind-map/mind-map-canvas";
import { cn } from "@/lib/utils";

export { MindMapCardPreview } from "@/components/mind-map/mind-map-canvas";

export function MindMapViewer({ map: initialMap }: { map: MindMapRecord }) {
  const [map, setMap] = useState(initialMap);

  useEffect(() => {
    setMap(initialMap);
  }, [initialMap]);

  const root = useMemo(() => buildMindMapTree(map.nodes), [map.nodes]);
  const [selectedId, setSelectedId] = useState<string | null>(root?.id ?? null);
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

  return (
    <div className="scrollbar-thin flex h-full min-h-0 flex-col overflow-y-auto px-0.5 pb-2 lg:overflow-hidden sm:px-2">
      <header className="mb-3 flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-[var(--panel-divider)] pb-3">
        <div className="min-w-0 flex-1">
          <Link
            href="/mind-maps"
            className="mb-1 inline-flex min-h-10 items-center gap-1 text-xs font-medium text-muted transition hover:text-foreground sm:mb-1.5 sm:min-h-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All mind maps
          </Link>
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {map.title}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-muted">
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3.5 w-3.5" />
              {branchCount} branches
            </span>
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" />
              {nodeCount} nodes
            </span>
          </p>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Mind map view"
        className="mb-3 grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "map"}
          onClick={() => setMobilePane("map")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition",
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
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition",
            mobilePane === "outline"
              ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
              : "text-muted hover:text-foreground"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          Topics &amp; details
        </button>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_min(328px,32%)] lg:gap-5">
        <section
          className={cn(
            "glass-panel min-h-[340px] min-w-0 flex-col overflow-hidden rounded-3xl sm:min-h-[400px] lg:flex lg:min-h-0",
            mobilePane === "map" ? "flex flex-1" : "hidden"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3 sm:px-5">
            <p className="text-sm font-semibold text-foreground">Concept map</p>
            <p className="text-[11px] text-muted">Drag to pan · tap any node to inspect</p>
          </div>
          <div className="min-h-0 flex-1 p-2.5 sm:p-4">
            <MindMapCanvas
              map={map}
              selectedId={selectedId}
              onSelect={setSelectedId}
              className="h-full"
            />
          </div>
        </section>

        <aside
          className={cn(
            "min-w-0 flex-col gap-3.5 lg:flex lg:min-h-0 lg:overflow-hidden",
            mobilePane === "outline" ? "flex flex-1" : "hidden"
          )}
        >
          <section className="glass-panel flex max-h-[340px] flex-col overflow-hidden rounded-3xl lg:max-h-none lg:min-h-0 lg:flex-1">
            <div className="shrink-0 border-b border-[var(--panel-divider)] px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Topics</p>
              <p className="text-[11px] text-muted">Structured outline of this map</p>
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
              <MindMapOutline map={map} selectedId={selectedId} onSelect={setSelectedId} />
            </div>
          </section>

          <section className="glass-panel shrink-0 rounded-3xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
              Selected node
            </p>
            {selected ? (
              <>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <h2 className="break-words text-base font-semibold leading-snug text-foreground">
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
                <p className="mt-2 break-words text-sm leading-relaxed text-foreground/85">
                  {selected.detail?.trim()
                    ? selected.detail
                    : role === "Central topic"
                      ? "Main theme of this mind map. Explore the connected branches around it."
                      : role === "Main branch"
                        ? "Key category linked to the central topic."
                        : "Supporting concept under its parent branch."}
                </p>
                {parentLabel ? (
                  <p className="mt-3 text-xs text-muted">
                    Parent:{" "}
                    <button
                      type="button"
                      className="inline-flex min-h-9 items-center font-medium text-foreground underline underline-offset-4 hover:opacity-80 sm:min-h-0"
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
    </div>
  );
}
