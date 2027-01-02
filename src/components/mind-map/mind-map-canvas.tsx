"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  Focus,
  Maximize2,
  Minus,
  Plus,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { MindMapRecord } from "@/lib/api";
import {
  buildRichMindMapTree,
  computeNotebookLmLayout,
  computeStageFitScale,
  formatMindMapMarkdownOutline,
  getDefaultCollapsedNodeIds,
  type MindMapTreeNode,
} from "@/lib/mind-map-layout";
import { cn } from "@/lib/utils";

export type MindMapNode = MindMapRecord["nodes"][number] & {
  detail?: string;
  keyPoints?: string[];
  examples?: string[];
  children?: MindMapNode[];
};

export const BRANCH_COLORS = [
  { fill: "#334155", stroke: "#475569", line: "#64748b", name: "Mineral Slate" },
  { fill: "#0f766e", stroke: "#0d9488", line: "#14b8a6", name: "Deep Teal" },
  { fill: "#3f6212", stroke: "#4d7c0f", line: "#65a30d", name: "Moss Olive" },
  { fill: "#9a3412", stroke: "#c2410c", line: "#ea580c", name: "Terracotta Rust" },
  { fill: "#1d4ed8", stroke: "#2563eb", line: "#3b82f6", name: "Cobalt Blue" },
  { fill: "#6d28d9", stroke: "#7c3aed", line: "#8b5cf6", name: "Royal Iris" },
] as const;

export function buildMindMapTree(nodes: MindMapRecord["nodes"]): MindMapNode | null {
  return buildRichMindMapTree(nodes);
}

type MindMapCanvasProps = {
  map: MindMapRecord;
  root?: MindMapTreeNode | null;
  compact?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  hideToolbar?: boolean;
  className?: string;
};

export function MindMapCanvas({
  map,
  root: providedRoot,
  compact = false,
  selectedId,
  onSelect,
  hideToolbar = false,
  className,
}: MindMapCanvasProps) {
  const root = useMemo(
    () => providedRoot ?? buildRichMindMapTree(map.nodes),
    [providedRoot, map.nodes]
  );
  const defaultCollapsed = useMemo(
    () => new Set(compact ? [] : getDefaultCollapsedNodeIds(map.nodes)),
    [compact, map.nodes]
  );

  const [collapseOverride, setCollapseOverride] = useState<{
    mapId: string;
    collapsed: Set<string>;
  } | null>(null);

  const collapsedIds = useMemo(() => {
    if (compact) return new Set<string>();
    if (collapseOverride && collapseOverride.mapId === map._id) {
      return collapseOverride.collapsed;
    }
    return defaultCollapsed;
  }, [compact, collapseOverride, map._id, defaultCollapsed]);

  const layout = useMemo(
    () => (root ? computeNotebookLmLayout(root, collapsedIds, compact) : null),
    [root, collapsedIds, compact]
  );

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [toolbarMsg, setToolbarMsg] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 900, h: 480 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(
    null
  );
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const panRafRef = useRef<number | null>(null);
  const pendingPanRef = useRef<{ x: number; y: number } | null>(null);
  const pendingZoomRef = useRef<number | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (panRafRef.current !== null) {
        window.cancelAnimationFrame(panRafRef.current);
      }
    };
  }, []);

  const scheduleTransformUpdate = useCallback((nextPan: { x: number; y: number }, nextZoom?: number) => {
    pendingPanRef.current = nextPan;
    if (nextZoom !== undefined) {
      pendingZoomRef.current = nextZoom;
    }
    if (panRafRef.current !== null) return;
    panRafRef.current = window.requestAnimationFrame(() => {
      panRafRef.current = null;
      if (pendingPanRef.current) {
        setPan(pendingPanRef.current);
        pendingPanRef.current = null;
      }
      if (pendingZoomRef.current !== null) {
        setZoom(pendingZoomRef.current);
        pendingZoomRef.current = null;
      }
    });
  }, []);

  const flashToolbarMsg = useCallback((msg: string) => {
    setToolbarMsg(msg);
    window.setTimeout(() => setToolbarMsg(""), 1800);
  }, []);

  const toggleNodeCollapse = useCallback(
    (nodeId: string) => {
      const next = new Set(collapsedIds);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      setCollapseOverride({ mapId: map._id, collapsed: next });
    },
    [collapsedIds, map._id]
  );

  const expandAllBranches = useCallback(() => {
    setCollapseOverride({ mapId: map._id, collapsed: new Set() });
    flashToolbarMsg("Expanded all branches");
  }, [map._id, flashToolbarMsg]);

  const collapseSubtopics = useCallback(() => {
    const next = new Set<string>();
    function walk(node: MindMapTreeNode) {
      if (node.depth >= 1 && node.children.length > 0) {
        next.add(node.id);
        return;
      }
      node.children.forEach(walk);
    }
    if (root) walk(root);
    setCollapseOverride({ mapId: map._id, collapsed: next });
    flashToolbarMsg("Collapsed subtopics");
  }, [map._id, root, flashToolbarMsg]);

  const copyOutline = useCallback(async () => {
    const text = formatMindMapMarkdownOutline(map.title, map.nodes);
    try {
      await navigator.clipboard.writeText(text);
      flashToolbarMsg("Copied Markdown outline");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      flashToolbarMsg("Copied Markdown outline");
    }
  }, [map, flashToolbarMsg]);

  const downloadText = useCallback(() => {
    const content = formatMindMapMarkdownOutline(map.title, map.nodes);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(map.title || "mindmap").replace(/\s+/g, "-").toLowerCase()}-mindmap.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flashToolbarMsg("Downloaded .md");
  }, [map, flashToolbarMsg]);

  const fitView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        flashToolbarMsg("Fullscreen");
      } else {
        await document.exitFullscreen();
        flashToolbarMsg("Exited fullscreen");
      }
    } catch {
      flashToolbarMsg("Fullscreen unavailable");
    }
  }, [flashToolbarMsg]);

  if (!root || !layout) {
    return (
      <div className={cn("flex h-32 items-center justify-center text-xs text-muted", className)}>
        No nodes
      </div>
    );
  }

  const { placed, edges, width, height } = layout;
  const rawFit = computeStageFitScale(stageSize.w, stageSize.h, width, height, compact);
  // Keep initial mobile nodes legibly scaled (~0.52 floor) instead of 0.24 tiny smudges
  const baseFit = !compact && stageSize.w < 540 ? Math.max(0.52, rawFit) : rawFit;
  const stageScale = baseFit * (compact ? 1 : zoom);
  const scaledWidth = width * stageScale;
  const initialAlignX =
    !compact && scaledWidth > stageSize.w - 24
      ? (scaledWidth - stageSize.w) / 2 + 12
      : 0;
  const effectivePanX = pan.x + initialAlignX;
  const hasCollapsibleNodes = placed.some((p) => p.childCount > 0 && p.depth >= 1);

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col", className)}>
      <div
        ref={stageRef}
        data-testid={compact ? undefined : "mindmap-interactive-stage"}
        className={cn(
          "relative min-h-0 overflow-hidden rounded-xl sm:rounded-2xl",
          compact
            ? "h-[132px] bg-transparent"
            : "min-h-[280px] flex-1 touch-none bg-[var(--canvas-bg)]"
        )}
        onPointerDown={(e) => {
          if (compact) return;
          const target = e.target as HTMLElement;
          if (target.closest("[data-map-node], [data-map-toggle], button")) return;
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);

          if (pointersRef.current.size === 2) {
            const [p1, p2] = Array.from(pointersRef.current.values());
            const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            pinchRef.current = {
              startDist: Math.max(10, dist),
              startZoom: zoom,
              startPanX: pan.x,
              startPanY: pan.y,
              midX: (p1.x + p2.x) / 2,
              midY: (p1.y + p2.y) / 2,
            };
            dragRef.current = null;
          } else if (pointersRef.current.size === 1) {
            dragRef.current = {
              x: e.clientX,
              y: e.clientY,
              px: pan.x,
              py: pan.y,
              moved: false,
            };
          }
        }}
        onPointerMove={(e) => {
          if (compact) return;
          if (pointersRef.current.has(e.pointerId)) {
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }

          if (pointersRef.current.size === 2 && pinchRef.current) {
            const [p1, p2] = Array.from(pointersRef.current.values());
            const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            const ratio = dist / pinchRef.current.startDist;
            const nextZoom = Math.min(2.8, Math.max(0.45, +(pinchRef.current.startZoom * ratio).toFixed(2)));
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            scheduleTransformUpdate(
              {
                x: pinchRef.current.startPanX + (midX - pinchRef.current.midX),
                y: pinchRef.current.startPanY + (midY - pinchRef.current.midY),
              },
              nextZoom
            );
            return;
          }

          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
          scheduleTransformUpdate({
            x: dragRef.current.px + dx,
            y: dragRef.current.py + dy,
          });
        }}
        onPointerUp={(e) => {
          pointersRef.current.delete(e.pointerId);
          if (pointersRef.current.size < 2) {
            pinchRef.current = null;
          }
          if (pointersRef.current.size === 0) {
            dragRef.current = null;
          }
        }}
        onPointerCancel={(e) => {
          pointersRef.current.delete(e.pointerId);
          pinchRef.current = null;
          dragRef.current = null;
        }}
      >
        {!compact && toolbarMsg ? (
          <div className="glass-panel pointer-events-none absolute left-3 top-3 z-30 rounded-lg px-2.5 py-1 text-xs font-medium text-foreground">
            {toolbarMsg}
          </div>
        ) : null}

        <div
          className={cn(
            "absolute left-1/2 top-1/2 origin-center will-change-transform",
            !compact && "cursor-grab active:cursor-grabbing"
          )}
          style={{
            width,
            height,
            transform: `translate3d(calc(-50% + ${effectivePanX}px), calc(-50% + ${pan.y}px), 0) scale(${stageScale})`,
          }}
        >
          <svg
            width={width}
            height={height}
            className="pointer-events-none absolute inset-0"
            role="img"
            aria-label={`Mind map: ${map.title}`}
          >
            {edges.map((e) => {
              const color = BRANCH_COLORS[e.colorIndex % BRANCH_COLORS.length] ?? BRANCH_COLORS[0];
              const dx = Math.max(20, (e.x2 - e.x1) * 0.52);
              const d = `M ${e.x1} ${e.y1} C ${e.x1 + dx} ${e.y1}, ${e.x2 - dx} ${e.y2}, ${e.x2} ${e.y2}`;
              return (
                <path
                  key={e.id}
                  d={d}
                  fill="none"
                  stroke={color.line}
                  strokeWidth={compact ? 1.3 : 2}
                  strokeLinecap="round"
                  opacity={0.78}
                />
              );
            })}
          </svg>

          {placed.map((p) => {
            const selected = selectedId === p.id;
            const isRoot = p.role === "root";
            const color = isRoot
              ? { fill: "#18181b", stroke: "#3f3f46" }
              : BRANCH_COLORS[p.colorIndex % BRANCH_COLORS.length] ?? BRANCH_COLORS[0];
            const showToggle = !compact && p.childCount > 0 && p.depth >= 1;

            return (
              <div
                key={p.id}
                style={{
                  left: p.x - p.w / 2,
                  top: p.y - p.h / 2,
                  width: p.w,
                  height: p.h,
                }}
                className="absolute"
              >
                <button
                  type="button"
                  data-map-node={p.id}
                  onClick={() => {
                    if (dragRef.current?.moved) return;
                    onSelect?.(p.id);
                  }}
                  style={{
                    background: color.fill,
                    borderColor: selected ? "#ffffff" : color.stroke,
                  }}
                  className={cn(
                    "flex h-full w-full flex-col items-center justify-center rounded-2xl border px-3 py-1.5 text-center text-[#f8fafc] shadow-sm transition",
                    onSelect && !compact ? "cursor-pointer hover:brightness-110" : "cursor-default",
                    selected && "ring-2 ring-white/90 shadow-lg"
                  )}
                >
                  <span
                    className={cn(
                      "block w-full break-words leading-tight",
                      compact
                        ? isRoot
                          ? "text-[9px] font-semibold"
                          : "text-[8px] font-medium"
                        : isRoot
                          ? "text-[13px] font-bold"
                          : "text-[12px] font-semibold"
                    )}
                  >
                    {p.lines.map((line, idx) => (
                      <span key={idx} className="block">
                        {line}
                      </span>
                    ))}
                  </span>

                  {!compact && (p.keyPoints.length > 0 || p.detail) ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-medium text-white/90">
                      {p.keyPoints.length > 0
                        ? `${p.keyPoints.length} key pts`
                        : "Concept note"}
                    </span>
                  ) : null}
                </button>

                {showToggle ? (
                  <button
                    type="button"
                    data-map-toggle={p.id}
                    aria-label={
                      p.isCollapsed
                        ? `Expand ${p.descendantCount} subtopics of ${p.label}`
                        : `Collapse subtopics of ${p.label}`
                    }
                    title={
                      p.isCollapsed
                        ? `Expand ${p.descendantCount} subtopic${p.descendantCount === 1 ? "" : "s"}`
                        : "Collapse branch"
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleNodeCollapse(p.id);
                    }}
                    className="absolute -right-3 top-1/2 z-20 flex h-7 min-w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--surface-solid)] px-1.5 font-mono text-[10px] font-bold text-foreground shadow-md transition after:absolute after:-inset-2 after:content-[''] hover:scale-105 hover:border-[var(--primary)]"
                  >
                    {p.isCollapsed ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Plus className="h-2.5 w-2.5" />
                        {p.descendantCount}
                      </span>
                    ) : (
                      <Minus className="h-3 w-3" />
                    )}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Floating Thumb-Zone Controls on Mobile / Top-Right Pill on Desktop */}
        {!compact && !hideToolbar ? (
          <div
            data-testid="mindmap-canvas-toolbar"
            className="glass-layer-2 scrollbar-none absolute inset-x-2 bottom-2 z-30 flex max-w-full flex-nowrap items-center justify-between gap-1 overflow-x-auto rounded-2xl p-1 sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-3 sm:justify-end sm:rounded-xl sm:p-1"
          >
            {[
              {
                icon: ZoomIn,
                label: "Zoom in",
                onClick: () => setZoom((z) => Math.min(2.8, +(z + 0.2).toFixed(2))),
              },
              {
                icon: ZoomOut,
                label: "Zoom out",
                onClick: () => setZoom((z) => Math.max(0.45, +(z - 0.2).toFixed(2))),
              },
              { icon: Focus, label: "Fit view", onClick: fitView },
              ...(hasCollapsibleNodes
                ? [
                    {
                      icon: ChevronsUpDown,
                      label: "Expand all branches",
                      onClick: expandAllBranches,
                    },
                    {
                      icon: ChevronsDownUp,
                      label: "Collapse subtopics",
                      onClick: collapseSubtopics,
                    },
                  ]
                : []),
              {
                icon: Maximize2,
                label: "Full page",
                onClick: () => {
                  void toggleFullscreen();
                },
              },
              {
                icon: Copy,
                label: "Copy Markdown outline",
                onClick: () => {
                  void copyOutline();
                },
              },
              { icon: Download, label: "Download Markdown", onClick: downloadText },
            ].map(({ icon: Icon, label, onClick }) => (
              <button
                key={label}
                type="button"
                title={label}
                aria-label={label}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClick();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="inline-flex h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl text-foreground/85 transition hover:bg-[var(--panel-hover)] hover:text-foreground active:scale-[0.96] sm:h-8 sm:min-w-8 sm:rounded-lg"
              >
                <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </button>
            ))}
            <span className="hidden px-1.5 font-mono text-[10px] tabular-nums text-muted sm:inline">
              {Math.round(zoom * 100)}%
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Lightweight static preview for /mind-maps grid cards — zero ResizeObserver or SVG layout cost per card.
 */
export function MindMapCardPreview({ map }: { map: MindMapRecord }) {
  const summary = useMemo(() => {
    const nodes = Array.isArray(map.nodes) ? map.nodes : [];
    const rootNode = nodes.find((n) => !n.parentId) ?? nodes[0];
    if (!rootNode) return null;
    const branches = nodes.filter((n) => n.parentId === rootNode.id).slice(0, 4);
    const totalCount = nodes.length;
    return { rootLabel: rootNode.label, branches, totalCount };
  }, [map.nodes]);

  if (!summary) return null;

  return (
    <div className="pointer-events-none flex h-48 select-none flex-col justify-between p-3.5">
      <div className="flex items-center gap-2">
        <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs dark:bg-slate-800">
          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400" />
          <span className="truncate">{summary.rootLabel}</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {summary.branches.map((branch, idx) => {
          const color = BRANCH_COLORS[idx % BRANCH_COLORS.length] ?? BRANCH_COLORS[0];
          return (
            <span
              key={branch.id}
              style={{ backgroundColor: color.fill, borderColor: color.stroke }}
              className="inline-flex max-w-[48%] items-center truncate rounded-lg border px-2.5 py-1 text-[11px] font-medium text-white shadow-xs"
            >
              <span className="truncate">{branch.label}</span>
            </span>
          );
        })}
        {summary.branches.length === 0 ? (
          <span className="text-xs text-muted">Tap to open concept tree</span>
        ) : null}
      </div>

      <div className="flex items-center justify-between font-mono text-[11px] text-muted">
        <span>{summary.branches.length} main branches</span>
        <span>{summary.totalCount} total</span>
      </div>
    </div>
  );
}

function OutlineBranch({
  node,
  prefix,
  colorIndex,
  selectedId,
  onSelect,
}: {
  node: MindMapTreeNode;
  prefix: string;
  colorIndex: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const color = BRANCH_COLORS[colorIndex % BRANCH_COLORS.length] ?? BRANCH_COLORS[0];
  const hasChildren = node.children.length > 0;
  const isSelected = selectedId === node.id;

  return (
    <div className="space-y-1">
      <div
        className={cn(
          "flex min-h-11 items-center gap-1 rounded-xl border px-2 py-1.5 transition sm:min-h-0",
          isSelected
            ? "border-[var(--primary)]/50 bg-[var(--surface-solid)] shadow-xs"
            : "border-transparent hover:bg-[var(--panel-hover)]"
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={expanded ? `Collapse ${node.label}` : `Expand ${node.label}`}
            onClick={() => setExpanded((v) => !v)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-[var(--panel-subtle)] hover:text-foreground sm:h-7 sm:w-7"
          >
            {expanded ? <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <ChevronRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
          </button>
        ) : (
          <span className="h-7 w-4 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => onSelect?.(node.id)}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left sm:min-h-0"
        >
          <span
            className="flex h-5 min-w-6 shrink-0 items-center justify-center rounded-md px-1 font-mono text-[10px] font-bold text-white"
            style={{ backgroundColor: color.fill }}
          >
            {prefix}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
            {node.label}
          </span>
          {node.keyPoints.length > 0 ? (
            <span className="shrink-0 rounded-md bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-muted">
              {node.keyPoints.length}
            </span>
          ) : null}
        </button>
      </div>

      {hasChildren && expanded ? (
        <div className="ml-4 space-y-1 border-l border-[var(--panel-divider)] pl-2">
          {node.children.map((child, idx) => (
            <OutlineBranch
              key={child.id}
              node={child}
              prefix={`${prefix}.${idx + 1}`}
              colorIndex={colorIndex}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function MindMapOutline({
  map,
  root: providedRoot,
  selectedId,
  onSelect,
}: {
  map: MindMapRecord;
  root?: MindMapTreeNode | null;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const root = useMemo(
    () => providedRoot ?? buildRichMindMapTree(map.nodes),
    [providedRoot, map.nodes]
  );
  if (!root) return null;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onSelect?.(root.id)}
        className={cn(
          "flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
          selectedId === root.id
            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
        )}
      >
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
            selectedId === root.id
              ? "bg-[var(--primary-fg)]/15 text-[var(--primary-fg)]"
              : "bg-[var(--surface-solid)] text-foreground"
          )}
        >
          ●
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{root.label}</p>
          <p
            className={cn(
              "text-xs sm:text-[11px]",
              selectedId === root.id ? "opacity-80" : "text-muted"
            )}
          >
            Central topic · {root.children.length} branches
          </p>
        </div>
      </button>

      <div className="space-y-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 p-2">
        {root.children.map((branch, i) => (
          <OutlineBranch
            key={branch.id}
            node={branch}
            prefix={`${i + 1}`}
            colorIndex={i}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}
