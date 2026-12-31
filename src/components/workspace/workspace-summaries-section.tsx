"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  BookOpen,
  Check,
  Edit3,
  Eye,
  FileText,
  GitBranch,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Textarea } from "@/components/ui/input";
import {
  formatRelativeTime,
  isSafeExternalUrl,
} from "@/components/workspace/workspace-theme";
import { ApiError, workspacesApi } from "@/lib/api";
import {
  SUMMARY_FORMATS,
  type SummaryFormat,
  type WorkspaceNoteRecord,
  type WorkspaceSummaryRecord,
} from "@/lib/workspace-types";

function safeMarkdownUrl(url: string): string {
  const trimmed = url.trim();
  return isSafeExternalUrl(trimmed) ? trimmed : "";
}

export function WorkspaceSummariesSection({
  workspaceId,
  notes,
  summaries,
  initialSelectedSummaryId,
  prefillNoteId,
  onClearPrefill,
  onWorkspaceMutated,
  onOpenNote,
  onGenerateFromSummary,
}: {
  workspaceId: string;
  notes: WorkspaceNoteRecord[];
  summaries: WorkspaceSummaryRecord[];
  initialSelectedSummaryId?: string;
  prefillNoteId?: string;
  onClearPrefill?: () => void;
  onWorkspaceMutated: () => Promise<void>;
  onOpenNote: (noteId: string) => void;
  onGenerateFromSummary: (
    target: "quizzes" | "flashcards" | "mind-maps",
    summaryId: string
  ) => void;
}) {
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    prefillNoteId ? [prefillNoteId] : notes.map((n) => n.id)
  );
  const [useCustomText, setUseCustomText] = useState(notes.length === 0);
  const [customText, setCustomText] = useState("");
  const [format, setFormat] = useState<SummaryFormat>("Quick Summary");
  const [customTitle, setCustomTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(
    Boolean(prefillNoteId) || summaries.length === 0
  );

  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState<string>("all");
  const [activeSummaryId, setActiveSummaryId] = useState<string>(
    initialSelectedSummaryId || summaries[0]?.id || ""
  );

  // Editing saved summary
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editMsg, setEditMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<WorkspaceSummaryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (prefillNoteId) {
      queueMicrotask(() => {
        setSelectedNoteIds([prefillNoteId]);
        setUseCustomText(false);
        setGeneratorOpen(true);
        onClearPrefill?.();
      });
    }
  }, [prefillNoteId, onClearPrefill]);

  const notesIdKey = notes.map((n) => n.id).join(",");

  useEffect(() => {
    const allIds = notesIdKey ? notesIdKey.split(",") : [];
    setSelectedNoteIds((prev) => {
      const validPrev = prev.filter((id) => allIds.includes(id));
      return validPrev.length > 0 ? validPrev : allIds;
    });
  }, [notesIdKey]);

  useEffect(() => {
    if (initialSelectedSummaryId && summaries.some((s) => s.id === initialSelectedSummaryId)) {
      queueMicrotask(() => setActiveSummaryId(initialSelectedSummaryId));
    }
  }, [initialSelectedSummaryId, summaries]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (formatFilter !== "all" && s.format !== formatFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.format} ${s.sourceTitle} ${s.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [summaries, search, formatFilter]);

  const activeSummary = useMemo(
    () =>
      summaries.find((s) => s.id === activeSummaryId) ||
      filteredSummaries[0] ||
      summaries[0] ||
      null,
    [summaries, activeSummaryId, filteredSummaries]
  );

  const toggleNoteId = (id: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    setGenError("");
    setQuotaBlocked(false);
    if (!useCustomText && notes.length === 0) {
      setGenError("Upload a workspace material first or switch to pasted text.");
      return;
    }
    if (useCustomText && customText.trim().length < 20) {
      setGenError("Enter at least a short paragraph of study text to summarize.");
      return;
    }

    setGenerating(true);
    try {
      const validSelectedIds = selectedNoteIds.filter((id) => notes.some((n) => n.id === id));
      const res = await workspacesApi.generateSummary(workspaceId, {
        noteIds: useCustomText ? undefined : validSelectedIds.length > 0 ? validSelectedIds : undefined,
        customText: useCustomText ? customText.trim() : undefined,
        format,
        title: customTitle.trim() || undefined,
      });
      await onWorkspaceMutated();
      setActiveSummaryId(res.summary.id);
      setEditing(false);
      setCustomTitle("");
      setGeneratorOpen(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaBlocked(true);
      }
      setGenError(
        err instanceof Error
          ? err.message
          : "Summary generation failed. Please check your connection and try again."
      );
    } finally {
      setGenerating(false);
    }
  };

  const startEditing = () => {
    if (!activeSummary) return;
    setEditTitle(activeSummary.title);
    setEditContent(activeSummary.content);
    setEditMsg("");
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!activeSummary) return;
    setSavingEdit(true);
    setEditMsg("");
    try {
      await workspacesApi.updateSummary(workspaceId, activeSummary.id, {
        title: editTitle.trim() || activeSummary.title,
        content: editContent,
      });
      await onWorkspaceMutated();
      setEditing(false);
      setEditMsg("Saved");
    } catch (err) {
      setEditMsg(err instanceof Error ? err.message : "Could not save summary");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteSummary(workspaceId, confirmDelete.id);
      if (activeSummaryId === confirmDelete.id) {
        const rest = summaries.filter((s) => s.id !== confirmDelete.id);
        setActiveSummaryId(rest[0]?.id || "");
      }
      setConfirmDelete(null);
      setEditing(false);
      await onWorkspaceMutated();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* AI Summary Generator Card */}
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">AI Summary Studio</h2>
            <p className="text-xs text-muted">
              Generate study summaries in 6 structured formats directly from uploaded workspace materials or selected text.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={generatorOpen ? "outline" : "default"}
            onClick={() => setGeneratorOpen((v) => !v)}
            className="h-10 sm:h-8"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generatorOpen ? "Hide Generator" : "Generate Summary"}
          </Button>
        </div>

        {generatorOpen ? (
          <div className="mt-4 space-y-4 border-t border-[var(--panel-divider)] pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setUseCustomText(false)}
                className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                  !useCustomText
                    ? "border-foreground bg-foreground text-background"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                }`}
              >
                From Workspace Materials ({notes.length})
              </button>
              <button
                type="button"
                onClick={() => setUseCustomText(true)}
                className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                  useCustomText
                    ? "border-foreground bg-foreground text-background"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                }`}
              >
                From Pasted / Selected Text
              </button>
            </div>

            {!useCustomText ? (
              notes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--panel-border)] p-4 text-xs text-muted">
                  No materials in this workspace yet. Upload a file, image, or link in the Workspace tab, or paste study text instead.
                </p>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted">Select source materials</p>
                  <div className="grid max-h-40 gap-1.5 overflow-y-auto sm:grid-cols-2">
                    {notes.map((n) => {
                      const checked = selectedNoteIds.includes(n.id);
                      return (
                          <button
                          key={n.id}
                          type="button"
                          onClick={() => toggleNoteId(n.id)}
                          className={`flex w-full min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                            checked
                              ? "border-foreground/40 bg-[var(--surface-solid)] font-medium text-foreground"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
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
                </div>
              )
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Paste study text or excerpt
                </label>
                <Textarea
                  rows={4}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Paste lecture text, textbook excerpt, or notes to summarize..."
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Summary Format</label>
              <div className="grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2 sm:grid-cols-3">
                {SUMMARY_FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`min-h-10 rounded-xl border px-3 py-2 text-left text-xs font-medium transition sm:min-h-0 ${
                      format === f
                        ? "border-foreground bg-foreground text-background"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="w-full sm:min-w-[200px] sm:flex-1">
                <label className="mb-1 block text-xs font-medium text-muted">
                  Custom Title (optional)
                </label>
                <Input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`e.g. ${format} — Midterm Prep`}
                  className="h-11 text-base sm:h-9 sm:text-xs"
                />
              </div>
              <Button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerate()}
                className="h-11 w-full sm:h-10 sm:w-auto"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate {format}
                  </>
                )}
              </Button>
            </div>

            {genError ? (
              <div
                role="alert"
                data-testid={quotaBlocked ? "summaries-quota-alert" : undefined}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{genError}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {quotaBlocked ? (
                    <Link
                      href="/settings#plan-usage"
                      className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Upgrade or Test Pro
                    </Link>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleGenerate()}
                    disabled={generating}
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </GlassCard>

      {/* Saved Summaries Split View */}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <GlassCard className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Saved Summaries ({summaries.length})
            </h3>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search summaries..."
              className="h-11 pl-8 text-base sm:h-9 sm:text-xs"
            />
          </div>

          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            aria-label="Filter by summary format"
            className="h-11 rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground outline-none sm:h-9 sm:text-xs"
          >
            <option value="all">All formats</option>
            {SUMMARY_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[480px]">
            {filteredSummaries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--panel-border)] p-6 text-center">
                <BookOpen className="mx-auto h-6 w-6 text-muted" />
                <p className="mt-2 text-xs font-medium text-foreground">No summaries yet</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Generate your first AI summary above.
                </p>
              </div>
            ) : (
              filteredSummaries.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSummaryId(s.id);
                    setEditing(false);
                    setEditMsg("");
                  }}
                  className={`flex w-full min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition ${
                    activeSummary?.id === s.id
                      ? "border-foreground/30 bg-[var(--surface-solid)] shadow-xs"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] hover:bg-[var(--panel-hover)]"
                  }`}
                >
                  <span className="line-clamp-1 text-xs font-semibold text-foreground">
                    {s.title}
                  </span>
                  <span className="text-[11px] font-medium text-muted">{s.format}</span>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted">
                    <span className="truncate">{s.sourceTitle}</span>
                    <span className="shrink-0">{formatRelativeTime(s.updatedAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </GlassCard>

        <GlassCard className="min-w-0">
          {!activeSummary ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
              <Sparkles className="h-8 w-8 text-muted" />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Select or generate a summary
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Every generated summary is saved in this workspace, linked to its source note, and
                can be edited or converted into quizzes, flashcards, and mind maps.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="rounded-md bg-[var(--panel-subtle)] px-2 py-0.5 font-semibold text-foreground">
                      {activeSummary.format}
                    </span>
                    {activeSummary.sourceNoteId ? (
                      <button
                        type="button"
                        onClick={() => onOpenNote(activeSummary.sourceNoteId!)}
                        className="inline-flex items-center gap-1 underline hover:text-foreground"
                      >
                        <FileText className="h-3 w-3" />
                        Source: {activeSummary.sourceTitle}
                      </button>
                    ) : (
                      <span>Source: {activeSummary.sourceTitle}</span>
                    )}
                    <span>· Updated {formatRelativeTime(activeSummary.updatedAt)}</span>
                  </div>
                  {editing ? (
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-2 h-9 font-semibold"
                    />
                  ) : (
                    <h3 className="mt-1.5 text-lg font-bold tracking-tight text-foreground">
                      {activeSummary.title}
                    </h3>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {editing ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditing(false)}
                        disabled={savingEdit}
                      >
                        <Eye className="h-3.5 w-3.5" /> Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleSaveEdit()}
                        disabled={savingEdit}
                      >
                        {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Save
                      </Button>
                    </>
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={startEditing}>
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDelete(activeSummary)}
                    className="text-muted hover:text-red-600 dark:hover:text-red-400"
                    title="Delete summary"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {editMsg ? <p className="text-xs text-emerald-600 dark:text-emerald-400">{editMsg}</p> : null}

              {/* Cross-tool workflow actions */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2.5">
                <span className="text-[11px] font-medium text-muted">Study next from this summary:</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 text-xs sm:h-7 sm:text-[11px]"
                  onClick={() => onGenerateFromSummary("quizzes", activeSummary.id)}
                >
                  <HelpCircle className="h-3 w-3" /> Generate Quiz
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 text-xs sm:h-7 sm:text-[11px]"
                  onClick={() => onGenerateFromSummary("flashcards", activeSummary.id)}
                >
                  <Layers className="h-3 w-3" /> Generate Flashcards
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5 text-xs sm:h-7 sm:text-[11px]"
                  onClick={() => onGenerateFromSummary("mind-maps", activeSummary.id)}
                >
                  <GitBranch className="h-3 w-3" /> Generate Mind Map
                </Button>
              </div>

              {editing ? (
                <Textarea
                  rows={14}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="font-mono text-base leading-relaxed sm:text-xs"
                />
              ) : (
                <div className="space-y-4">
                  <div className="break-words [overflow-wrap:anywhere] rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-4 text-sm leading-relaxed text-foreground">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      urlTransform={safeMarkdownUrl}
                      components={{
                        h1: ({ children }) => <h1 className="mb-2 text-lg font-bold">{children}</h1>,
                        h2: ({ children }) => <h2 className="mb-1.5 mt-3 text-base font-semibold">{children}</h2>,
                        h3: ({ children }) => <h3 className="mb-1 mt-2 text-sm font-semibold">{children}</h3>,
                        p: ({ children }) => <p className="mb-2 text-sm leading-relaxed">{children}</p>,
                        ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
                        ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
                      }}
                    >
                      {activeSummary.content}
                    </ReactMarkdown>
                  </div>

                  {activeSummary.keyPoints.length > 0 ? (
                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Key Points
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-foreground">
                        {activeSummary.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {activeSummary.definitions.length > 0 ? (
                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Key Definitions
                      </h4>
                      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                        {activeSummary.definitions.map((def, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] p-2.5"
                          >
                            <dt className="text-xs font-semibold text-foreground">{def.term}</dt>
                            <dd className="mt-0.5 text-xs text-muted">{def.meaning}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}

                  {activeSummary.examTips.length > 0 ? (
                    <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Exam Revision Tips
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-foreground">
                        {activeSummary.examTips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Delete Summary Confirmation */}
      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">Delete summary?</h3>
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
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
