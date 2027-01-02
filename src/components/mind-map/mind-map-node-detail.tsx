"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  GitBranch,
  Layers,
  Lightbulb,
  ListChecks,
  Pencil,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRegisterStackSheet } from "@/components/ui/stack-recede-provider";
import {
  getChildNodes,
  getNodeBreadcrumbs,
  type NormalizedMindMapNode,
  type RawMindMapNodeInput,
} from "@/lib/mind-map-layout";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function MindMapNodeDetailModal({
  open,
  mapTitle,
  nodes,
  nodeId,
  onSelectNode,
  onClose,
  onEditNode,
}: {
  open: boolean;
  mapTitle: string;
  nodes: RawMindMapNodeInput[];
  nodeId: string | null;
  onSelectNode: (id: string) => void;
  onClose: () => void;
  onEditNode?: (id: string) => void;
}) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const breadcrumbs = useMemo(
    () => (nodeId ? getNodeBreadcrumbs(nodes, nodeId) : []),
    [nodes, nodeId]
  );
  const current: NormalizedMindMapNode | null =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;
  const parent: NormalizedMindMapNode | null =
    breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;
  const children = useMemo(
    () => (current ? getChildNodes(nodes, current.id) : []),
    [nodes, current]
  );

  useRegisterStackSheet(isClient && open && Boolean(current));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!isClient || !open || !current) return null;

  const depth = Math.max(0, breadcrumbs.length - 1);
  const roleLabel =
    depth === 0
      ? "Central Topic"
      : depth === 1
        ? "Main Branch"
        : children.length > 0
          ? "Subtopic"
          : "Concept Detail";

  const keyPoints = current.keyPoints ?? [];
  const examples = current.examples ?? [];

  const overviewText =
    current.detail?.trim() ||
    (children.length > 0
      ? `${current.label} encompasses ${children
          .slice(0, 4)
          .map((c) => c.label)
          .join(", ")}${children.length > 4 ? `, and ${children.length - 4} more subtopics` : ""}. Select any subtopic below to explore its full notes.`
      : depth === 0
        ? `Central theme of "${mapTitle}". Explore connected branches below.`
        : `Supporting concept connected to ${parent?.label || mapTitle}.`);

  return createPortal(
    <div
      data-section="mind-maps"
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mindmap-modal-title"
      data-testid="mindmap-node-detail-modal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
      >
        {/* Mobile Sheet Grabber */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[var(--panel-border)]" />
        </div>

        {/* Top Breadcrumb & Close Header */}
        <header className="flex items-start justify-between gap-2.5 border-b border-[var(--panel-divider)] px-4 pb-3 pt-2.5 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <nav
              aria-label="Concept hierarchy"
              className="flex flex-wrap items-center gap-1 text-xs text-muted"
            >
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span key={crumb.id} className="inline-flex items-center gap-1">
                    {idx > 0 ? <ChevronRight className="h-3 w-3 shrink-0 opacity-60" /> : null}
                    {isLast ? (
                      <span className="font-semibold text-foreground">{crumb.label}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectNode(crumb.id)}
                        className="inline-flex min-h-9 items-center rounded-lg px-1.5 py-1 text-left transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:min-h-0 sm:px-1 sm:py-0.5"
                      >
                        {crumb.label}
                      </button>
                    )}
                  </span>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="mindmap-modal-title"
                className="break-words text-base font-bold tracking-tight text-foreground sm:text-xl"
              >
                {current.label}
              </h2>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--panel-border)] px-2.5 py-0.5 text-xs font-semibold sm:text-[10px]",
                  depth === 0
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "bg-[var(--panel-subtle)] text-muted"
                )}
              >
                <GitBranch className="h-3 w-3" />
                {roleLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close concept detail"
            data-testid="mindmap-modal-close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-9 sm:w-9 sm:rounded-lg"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Descriptive Scrollable Body */}
        <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Overview */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              <BookOpen className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Overview &amp; Explanation</span>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/95">
              {overviewText}
            </p>
          </section>

          {/* Key Points */}
          <section data-testid="mindmap-node-keypoints" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                <ListChecks className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>Key Points</span>
              </div>
              {keyPoints.length > 0 ? (
                <span className="font-mono text-xs text-muted">
                  {keyPoints.length} point{keyPoints.length === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>

            {keyPoints.length > 0 ? (
              <ul className="space-y-2">
                {keyPoints.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 py-2.5 text-sm leading-relaxed text-foreground"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/15 font-mono text-xs font-bold text-[var(--primary)]">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words">{point}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 px-4 py-3 text-xs text-muted">
                No bulleted key points recorded for this node yet.
              </p>
            )}
          </section>

          {/* Examples & Practical Applications */}
          {examples.length > 0 ? (
            <section data-testid="mindmap-node-examples" className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                <span>Examples &amp; Applications</span>
              </div>
              <ul className="space-y-2">
                {examples.map((ex, idx) => (
                  <li
                    key={idx}
                    className="rounded-2xl border border-amber-500/25 bg-amber-500/8 px-3.5 py-2.5 text-sm leading-relaxed text-foreground"
                  >
                    {ex}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Subtopics Drill-down */}
          {children.length > 0 ? (
            <section data-testid="mindmap-node-children" className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                <Layers className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>Subtopics Inside This Branch ({children.length})</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {children.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectNode(child.id)}
                    className="group flex min-h-12 flex-col items-start gap-1 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 text-left transition hover:border-[var(--primary)]/45 hover:bg-[var(--panel-hover)]"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-foreground group-hover:text-[var(--primary)]">
                        {child.label}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" />
                    </div>
                    {child.detail ? (
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted">
                        {child.detail}
                      </p>
                    ) : null}
                    {(child.keyPoints?.length ?? 0) > 0 ? (
                      <span className="mt-1 rounded-md bg-[var(--surface-solid)] px-2 py-0.5 font-mono text-[10px] font-medium text-muted">
                        {child.keyPoints!.length} key points
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Modal / Sheet Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] bg-[var(--panel-subtle)]/50 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {parent ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onSelectNode(parent.id)}
                className="min-h-11 max-w-full sm:min-h-9"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Up to {parent.label}</span>
              </Button>
            ) : (
              <span className="truncate text-xs text-muted">{mapTitle}</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onEditNode ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11 sm:min-h-9"
                onClick={() => {
                  onEditNode(current.id);
                  onClose();
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Node
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              className="min-h-11 px-5 sm:min-h-9"
              onClick={onClose}
            >
              Done
            </Button>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
