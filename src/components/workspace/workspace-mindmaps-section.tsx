"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";

const MindMapCanvas = dynamic(
  () => import("@/components/mind-map/mind-map-canvas").then((m) => m.MindMapCanvas),
  { ssr: false }
);
const MindMapOutline = dynamic(
  () => import("@/components/mind-map/mind-map-canvas").then((m) => m.MindMapOutline),
  { ssr: false }
);
const MindMapNodeDetailModal = dynamic(
  () => import("@/components/mind-map/mind-map-node-detail").then((m) => m.MindMapNodeDetailModal),
  { ssr: false }
);
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Textarea } from "@/components/ui/input";
import { formatRelativeTime } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceMindMapNode,
  WorkspaceMindMapRecord,
  WorkspaceNoteRecord,
  WorkspaceSummaryRecord,
} from "@/lib/workspace-types";

function getDescendantIds(nodes: WorkspaceMindMapNode[], rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const n of nodes) {
      if (n.parentId && result.has(n.parentId) && !result.has(n.id)) {
        result.add(n.id);
        added = true;
      }
    }
  }
  return result;
}

export function WorkspaceMindMapsSection({
  workspaceId,
  notes,
  summaries,
  mindMaps,
  initialSelectedMapId,
  prefillSource,
  onClearPrefill,
  onWorkspaceMutated,
}: {
  workspaceId: string;
  notes: WorkspaceNoteRecord[];
  summaries: WorkspaceSummaryRecord[];
  mindMaps: WorkspaceMindMapRecord[];
  initialSelectedMapId?: string;
  prefillSource?: { noteId?: string; summaryId?: string } | null;
  onClearPrefill?: () => void;
  onWorkspaceMutated: () => Promise<void>;
}) {
  const [creatorMode, setCreatorMode] = useState<"closed" | "ai" | "manual">(
    prefillSource ? "ai" : mindMaps.length === 0 ? "ai" : "closed"
  );

  // AI Generator
  const [sourceKind, setSourceKind] = useState<"notes" | "summary" | "text">(
    prefillSource?.summaryId
      ? "summary"
      : notes.length > 0
        ? "notes"
        : summaries.length > 0
          ? "summary"
          : "text"
  );
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    prefillSource?.noteId ? [prefillSource.noteId] : notes.map((n) => n.id)
  );
  const [selectedSummaryId, setSelectedSummaryId] = useState<string>(
    prefillSource?.summaryId || summaries[0]?.id || ""
  );
  const [customText, setCustomText] = useState("");
  const [aiTitle, setAiTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");

  // Manual Creator
  const [manualTitle, setManualTitle] = useState("");
  const [manualRoot, setManualRoot] = useState("");
  const [creatingManual, setCreatingManual] = useState(false);

  // Active Mind Map & Local Editable Nodes
  const [activeMapId, setActiveMapId] = useState<string>(
    initialSelectedMapId || mindMaps[0]?.id || ""
  );
  const [draftTitle, setDraftTitle] = useState("");
  const [draftNodes, setDraftNodes] = useState<WorkspaceMindMapNode[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("root");
  const [modalNodeId, setModalNodeId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<WorkspaceMindMapRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!prefillSource) return;
    setCreatorMode("ai");
    if (prefillSource.summaryId) {
      setSourceKind("summary");
      setSelectedSummaryId(prefillSource.summaryId);
    } else if (prefillSource.noteId) {
      setSourceKind("notes");
      setSelectedNoteIds([prefillSource.noteId]);
    }
    onClearPrefill?.();
  }, [prefillSource, onClearPrefill]);

  const notesIdKey = notes.map((n) => n.id).join(",");

  useEffect(() => {
    const allIds = notesIdKey ? notesIdKey.split(",") : [];
    setSelectedNoteIds((prev) => {
      const validPrev = prev.filter((id) => allIds.includes(id));
      return validPrev.length > 0 ? validPrev : allIds;
    });
  }, [notesIdKey]);

  useEffect(() => {
    if (initialSelectedMapId && mindMaps.some((m) => m.id === initialSelectedMapId)) {
      setActiveMapId(initialSelectedMapId);
    }
  }, [initialSelectedMapId, mindMaps]);

  const activeMap = useMemo(
    () => mindMaps.find((m) => m.id === activeMapId) || mindMaps[0] || null,
    [mindMaps, activeMapId]
  );

  const activeMapKey = activeMap?.id || "";
  const activeMapUpdatedAt = activeMap?.updatedAt || "";

  useEffect(() => {
    if (!activeMap) {
      setDraftTitle("");
      setDraftNodes([]);
      setSelectedNodeId("root");
      setDirty(false);
      return;
    }
    setDraftTitle(activeMap.title);
    setDraftNodes(activeMap.nodes.map((n) => ({ ...n })));
    setSelectedNodeId(activeMap.nodes[0]?.id || "root");
    setDirty(false);
    setSaveMsg("");
  }, [activeMapKey, activeMapUpdatedAt, activeMap]);

  const selectedNode = useMemo(
    () => draftNodes.find((n) => n.id === selectedNodeId) || draftNodes[0] || null,
    [draftNodes, selectedNodeId]
  );

  const rootNode = useMemo(
    () => draftNodes.find((n) => n.parentId === null) || draftNodes[0] || null,
    [draftNodes]
  );

  const validParentsForSelected = useMemo(() => {
    if (!selectedNode || selectedNode.parentId === null) return [];
    const forbidden = getDescendantIds(draftNodes, selectedNode.id);
    return draftNodes.filter((n) => !forbidden.has(n.id));
  }, [draftNodes, selectedNode]);

  const handleGenerateAi = async () => {
    setAiError("");
    if (sourceKind === "notes" && notes.length === 0) {
      setAiError("Upload at least one material in this workspace first.");
      return;
    }
    if (sourceKind === "summary" && !selectedSummaryId) {
      setAiError("Select a workspace summary.");
      return;
    }
    if (sourceKind === "text" && customText.trim().length < 20) {
      setAiError("Enter at least a short paragraph of study text.");
      return;
    }

    setGenerating(true);
    try {
      const validSelectedIds = selectedNoteIds.filter((id) => notes.some((n) => n.id === id));
      const res = await workspacesApi.generateMindMap(workspaceId, {
        noteIds: sourceKind === "notes" && validSelectedIds.length > 0 ? validSelectedIds : undefined,
        summaryId: sourceKind === "summary" ? selectedSummaryId : undefined,
        customText: sourceKind === "text" ? customText.trim() : undefined,
        title: aiTitle.trim() || undefined,
      });
      await onWorkspaceMutated();
      setActiveMapId(res.map.id);
      setAiTitle("");
      setCreatorMode("closed");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Mind map generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManual = async () => {
    if (!manualTitle.trim()) {
      setAiError("Enter a title for the mind map.");
      return;
    }
    setCreatingManual(true);
    setAiError("");
    try {
      const res = await workspacesApi.createMindMap(workspaceId, {
        title: manualTitle.trim(),
        rootLabel: manualRoot.trim() || manualTitle.trim(),
      });
      await onWorkspaceMutated();
      setActiveMapId(res.map.id);
      setManualTitle("");
      setManualRoot("");
      setCreatorMode("closed");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Could not create mind map");
    } finally {
      setCreatingManual(false);
    }
  };

  const updateSelectedNode = (patch: Partial<WorkspaceMindMapNode>) => {
    if (!selectedNode) return;
    setDraftNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n))
    );
    setDirty(true);
    setSaveMsg("");
  };

  const handleAddChildNode = () => {
    const parentId = selectedNode?.id || rootNode?.id || "root";
    const newId = `node-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const nextNode: WorkspaceMindMapNode = {
      id: newId,
      label: "New Concept",
      parentId,
      detail: "",
      keyPoints: [],
      examples: [],
    };
    setDraftNodes((prev) => [...prev, nextNode]);
    setSelectedNodeId(newId);
    setDirty(true);
    setSaveMsg("");
  };

  const handleDeleteNode = () => {
    if (!selectedNode || selectedNode.parentId === null) return;
    const toRemove = getDescendantIds(draftNodes, selectedNode.id);
    const remaining = draftNodes.filter((n) => !toRemove.has(n.id));
    setDraftNodes(remaining);
    setSelectedNodeId(selectedNode.parentId || remaining[0]?.id || "root");
    setDirty(true);
    setSaveMsg("");
  };

  const handleSaveMap = async () => {
    if (!activeMap) return;
    setSaving(true);
    setSaveMsg("");
    try {
      const cleanedNodes: WorkspaceMindMapNode[] = draftNodes.map((n) => ({
        ...n,
        label: n.label.trim() || "Untitled concept",
        detail: n.detail?.trim() || "",
        keyPoints: (n.keyPoints || []).map((k) => k.trim()).filter(Boolean),
        examples: (n.examples || []).map((ex) => ex.trim()).filter(Boolean),
      }));
      await workspacesApi.updateMindMap(workspaceId, activeMap.id, {
        title: draftTitle.trim() || activeMap.title,
        nodes: cleanedNodes,
      });
      setDirty(false);
      setSaveMsg("Saved to workspace");
      await onWorkspaceMutated();
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMap = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteMindMap(workspaceId, confirmDelete.id);
      if (activeMapId === confirmDelete.id) {
        const rest = mindMaps.filter((m) => m.id !== confirmDelete.id);
        setActiveMapId(rest[0]?.id || "");
      }
      setConfirmDelete(null);
      await onWorkspaceMutated();
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const canvasRecord = useMemo(
    () =>
      activeMap
        ? {
            _id: activeMap.id,
            title: draftTitle || activeMap.title,
            nodes: draftNodes,
          }
        : null,
    [activeMap, draftTitle, draftNodes]
  );

  const openModalNodeId =
    modalNodeId && draftNodes.some((n) => n.id === modalNodeId) ? modalNodeId : null;

  const handleInspectNode = (id: string) => {
    setSelectedNodeId(id);
    setModalNodeId(id);
  };

  return (
    <div className="space-y-4">
      {/* Mind Map Creator Bar */}
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Workspace Mind Maps</h2>
            <p className="text-xs text-muted">
              Visualize relationships with AI or build and edit interactive concept maps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "ai" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "ai" ? "closed" : "ai")}
              className="h-10 sm:h-8"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Mind Map
            </Button>
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "manual" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "manual" ? "closed" : "manual")}
              className="h-10 sm:h-8"
            >
              <Plus className="h-3.5 w-3.5" /> Blank Mind Map
            </Button>
          </div>
        </div>

        {creatorMode === "ai" ? (
          <div className="mt-4 space-y-3 border-t border-[var(--panel-divider)] pt-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "notes", label: `Workspace Materials (${notes.length})` },
                  { id: "summary", label: `Summaries (${summaries.length})` },
                  { id: "text", label: "Pasted Text" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSourceKind(src.id)}
                  className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                    sourceKind === src.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {sourceKind === "notes" ? (
              notes.length === 0 ? (
                <p className="text-xs text-muted">No workspace materials yet. Upload files, images, or links in the Workspace tab.</p>
              ) : (
                <div className="grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {notes.map((n) => {
                    const checked = selectedNoteIds.includes(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() =>
                          setSelectedNoteIds((prev) =>
                            prev.includes(n.id) ? prev.filter((x) => x !== n.id) : [...prev, n.id]
                          )
                        }
                        className={`flex min-h-10 w-full min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                          checked
                            ? "border-foreground/40 bg-[var(--surface-solid)] font-medium text-foreground"
                            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-foreground bg-foreground text-background"
                              : "border-[var(--panel-border)]"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="truncate">{n.title}</span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : sourceKind === "summary" ? (
              summaries.length === 0 ? (
                <p className="text-xs text-muted">No summaries yet.</p>
              ) : (
                <select
                  value={selectedSummaryId}
                  onChange={(e) => setSelectedSummaryId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-10 sm:text-xs"
                >
                  {summaries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.format})
                    </option>
                  ))}
                </select>
              )
            ) : (
              <Textarea
                rows={3}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Paste topic outline or study notes..."
              />
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Input
                value={aiTitle}
                onChange={(e) => setAiTitle(e.target.value)}
                placeholder="Optional mind map title"
                className="h-11 w-full text-base sm:h-9 sm:max-w-xs sm:text-xs"
              />
              <Button type="button" disabled={generating} onClick={() => void handleGenerateAi()} className="h-11 w-full sm:h-10 sm:w-auto">
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate Mind Map
                  </>
                )}
              </Button>
            </div>

            {aiError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleGenerateAi()}
                  disabled={generating}
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {creatorMode === "manual" ? (
          <div className="mt-4 flex flex-col gap-3 border-t border-[var(--panel-divider)] pt-4 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="w-full sm:min-w-[180px] sm:flex-1">
              <label className="mb-1 block text-xs font-medium text-muted">Mind Map Title</label>
              <Input
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="e.g. Neural Networks Overview"
                className="h-11 text-base sm:h-9 sm:text-xs"
              />
            </div>
            <div className="w-full sm:min-w-[180px] sm:flex-1">
              <label className="mb-1 block text-xs font-medium text-muted">
                Central Root Topic
              </label>
              <Input
                value={manualRoot}
                onChange={(e) => setManualRoot(e.target.value)}
                placeholder="Defaults to title"
                className="h-11 text-base sm:h-9 sm:text-xs"
              />
            </div>
            <Button type="button" disabled={creatingManual} onClick={() => void handleCreateManual()} className="h-11 w-full sm:h-10 sm:w-auto">
              {creatingManual ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create
            </Button>
          </div>
        ) : null}
      </GlassCard>

      {/* Saved Mind Maps Selector */}
      {mindMaps.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {mindMaps.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMapId(m.id)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition sm:min-h-0 ${
                activeMap?.id === m.id
                  ? "border-foreground bg-foreground text-background"
                  : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:bg-[var(--panel-hover)]"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span className="max-w-[180px] truncate">{m.title}</span>
              <span className="opacity-70">({m.nodes.length})</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Interactive Canvas + Node Editor */}
      {!activeMap || !canvasRecord ? (
        <GlassCard className="flex min-h-[320px] flex-col items-center justify-center text-center">
          <GitBranch className="h-8 w-8 text-muted" />
          <p className="mt-3 text-sm font-semibold text-foreground">No mind maps yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Generate a concept map from your workspace materials or start a blank interactive map above.
          </p>
        </GlassCard>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          {/* Interactive Mind Map Canvas */}
          <GlassCard className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-2.5 border-b border-[var(--panel-divider)] pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <input
                value={draftTitle}
                onChange={(e) => {
                  setDraftTitle(e.target.value);
                  setDirty(true);
                }}
                className="min-w-0 w-full flex-1 bg-transparent text-base font-bold text-foreground outline-none"
                aria-label="Mind map title"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                {saveMsg ? (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">{saveMsg}</span>
                ) : (
                  <span className="text-[11px] text-muted">
                    Updated {formatRelativeTime(activeMap.updatedAt)}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving || !dirty}
                    onClick={() => void handleSaveMap()}
                    className="h-9 sm:h-8"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {dirty ? "Save Changes" : "Saved"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDelete(activeMap)}
                    className="h-9 w-9 p-0 text-muted hover:text-red-600 dark:hover:text-red-400 sm:h-8 sm:w-8"
                    title="Delete mind map"
                    aria-label="Delete mind map"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="h-[380px] min-w-0 sm:h-[540px]">
              <MindMapCanvas
                map={canvasRecord}
                selectedId={selectedNode?.id || null}
                onSelect={handleInspectNode}
              />
            </div>
          </GlassCard>

          {/* Node Inspector & Outline */}
          <GlassCard className="flex min-w-0 flex-col gap-4">
            {selectedNode ? (
              <div className="space-y-3 border-b border-[var(--panel-divider)] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Node Inspector
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="workspace-open-mindmap-guide"
                      onClick={() => setModalNodeId(selectedNode.id)}
                      className="h-9 sm:h-8"
                    >
                      <BookOpen className="h-3 w-3" /> Read Guide
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddChildNode}
                      className="h-9 sm:h-8"
                    >
                      <Plus className="h-3 w-3" /> Add Child
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Node Label</label>
                  <Input
                    value={selectedNode.label}
                    onChange={(e) => updateSelectedNode({ label: e.target.value })}
                    className="h-10 text-base sm:h-9 sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Concept Detail / Overview
                  </label>
                  <Textarea
                    rows={3}
                    value={selectedNode.detail || ""}
                    onChange={(e) => updateSelectedNode({ detail: e.target.value })}
                    placeholder="Detailed 2-4 sentence explanation for this concept..."
                    className="text-base sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Key Points (one per line)
                  </label>
                  <Textarea
                    rows={3}
                    value={(selectedNode.keyPoints || []).join("\n")}
                    onChange={(e) =>
                      updateSelectedNode({ keyPoints: e.target.value.split("\n") })
                    }
                    placeholder={"Primary mechanism or definition\nCrucial relationship or rule"}
                    className="text-base sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Examples (one per line)
                  </label>
                  <Textarea
                    rows={2}
                    value={(selectedNode.examples || []).join("\n")}
                    onChange={(e) =>
                      updateSelectedNode({ examples: e.target.value.split("\n") })
                    }
                    placeholder="Concrete example or practical application..."
                    className="text-base sm:text-xs"
                  />
                </div>

                {selectedNode.parentId !== null ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Connected Parent Node
                    </label>
                    <select
                      value={selectedNode.parentId}
                      onChange={(e) => updateSelectedNode({ parentId: e.target.value })}
                      className="h-10 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-2.5 text-base text-foreground sm:h-9 sm:text-xs"
                    >
                      {validParentsForSelected.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted">Central root topic of this mind map.</p>
                )}

                {selectedNode.parentId !== null ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleDeleteNode}
                    className="h-10 w-full justify-center text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 sm:h-8"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove Node &amp; Children
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="min-h-0 flex-1 overflow-y-auto">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Structure Outline (click to read)
              </p>
              <MindMapOutline
                map={canvasRecord}
                selectedId={selectedNode?.id || null}
                onSelect={handleInspectNode}
              />
            </div>
          </GlassCard>
        </div>
      )}

      {/* Delete Mind Map Confirmation */}
      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">Delete mind map?</h3>
            <p className="mt-1.5 text-sm text-muted">
              &ldquo;{confirmDelete.title}&rdquo; will be permanently deleted from this workspace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleDeleteMap()}
                disabled={deleting}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Delete Mind Map
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <MindMapNodeDetailModal
        open={Boolean(openModalNodeId)}
        mapTitle={draftTitle || activeMap?.title || "Mind Map"}
        nodes={draftNodes}
        nodeId={openModalNodeId}
        onSelectNode={(id) => {
          setSelectedNodeId(id);
          setModalNodeId(id);
        }}
        onEditNode={(id) => setSelectedNodeId(id)}
        onClose={() => setModalNodeId(null)}
      />
    </div>
  );
}
