/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bold,
  Check,
  CheckSquare,
  Code2,
  Eye,
  FilePlus2,
  FileText,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  HelpCircle,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import {
  formatRelativeTime,
  isSafeExternalUrl,
} from "@/components/workspace/workspace-theme";
import { useWorkspaceUploads } from "@/components/providers/workspace-upload-provider";
import { workspacesApi } from "@/lib/api";
import type { WorkspaceNoteRecord } from "@/lib/workspace-types";

type NoteFilter = "all" | "pinned" | "favorites" | "rich" | "materials";
type EditorViewMode = "write" | "split" | "preview";

function safeMarkdownUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (isSafeExternalUrl(trimmed)) return trimmed;
  return "";
}

export function WorkspaceNotesSection({
  workspaceId,
  notes,
  initialSelectedNoteId,
  pendingTrigger,
  onClearTrigger,
  onWorkspaceMutated,
  onStudyFromNote,
}: {
  workspaceId: string;
  notes: WorkspaceNoteRecord[];
  initialSelectedNoteId?: string;
  pendingTrigger?: "new-note" | "upload-material" | null;
  onClearTrigger?: () => void;
  onWorkspaceMutated: () => Promise<void>;
  onStudyFromNote: (
    target: "summaries" | "quizzes" | "flashcards" | "mind-maps",
    noteId: string
  ) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    initialSelectedNoteId || notes[0]?.id || ""
  );
  const [viewMode, setViewMode] = useState<EditorViewMode>("split");

  // Local editor state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [creating, setCreating] = useState(false);
  const { enqueueFileUpload, jobs: backgroundUploadJobs } = useWorkspaceUploads();
  const [uploadError, setUploadError] = useState("");
  const uploading = backgroundUploadJobs.some(
    (job) =>
      job.workspaceId === workspaceId &&
      (job.status === "uploading" || job.status === "analyzing")
  );
  const [tagInput, setTagInput] = useState("");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<WorkspaceNoteRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const activeDraftRef = useRef<{
    noteId: string;
    title: string;
    content: string;
    dirty: boolean;
  }>({ noteId: "", title: "", content: "", dirty: false });

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === "pinned" && !n.pinned) return false;
      if (filter === "favorites" && !n.favorite) return false;
      if (filter === "rich" && !n.isRichNote) return false;
      if (filter === "materials" && n.isRichNote) return false;
      if (selectedTag && !n.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${n.title} ${n.content} ${n.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, search, filter, selectedTag]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || notes[0] || null,
    [notes, selectedNoteId, filteredNotes]
  );

  // Sync editor draft when switching selected note
  const activeNoteId = activeNote?.id || "";
  const activeNoteTitle = activeNote?.title || "";
  const activeNoteContent = activeNote?.content || "";

  useEffect(() => {
    if (initialSelectedNoteId && notes.some((n) => n.id === initialSelectedNoteId)) {
      setSelectedNoteId(initialSelectedNoteId);
    }
  }, [initialSelectedNoteId, notes]);

  useEffect(() => {
    setDraftTitle(activeNoteTitle);
    setDraftContent(activeNoteContent);
    setDirty(false);
    setSaveState("idle");
    setSaveError("");
    activeDraftRef.current = {
      noteId: activeNoteId,
      title: activeNoteTitle,
      content: activeNoteContent,
      dirty: false,
    };
  }, [activeNoteId, activeNoteTitle, activeNoteContent]);

  const flushSave = useCallback(
    async (override?: { noteId: string; title: string; content: string }) => {
      const target = override || activeDraftRef.current;
      if (!target.noteId) return;
      if (!override && !activeDraftRef.current.dirty) return;
      setSaveState("saving");
      setSaveError("");
      try {
        await workspacesApi.updateNote(workspaceId, target.noteId, {
          title: target.title.trim() || "Untitled Note",
          content: target.content,
          recordHistory: false,
        });
        if (activeDraftRef.current.noteId === target.noteId) {
          activeDraftRef.current.dirty = false;
          setDirty(false);
        }
        setSaveState("saved");
        await onWorkspaceMutated();
      } catch (err) {
        setSaveState("error");
        setSaveError(err instanceof Error ? err.message : "Auto-save failed");
      }
    },
    [workspaceId, onWorkspaceMutated]
  );

  // Debounced auto-save
  useEffect(() => {
    if (!dirty || !activeNoteId) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushSave();
    }, 900);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [dirty, draftTitle, draftContent, activeNoteId, flushSave]);

  // Flush dirty draft on unmount
  useEffect(() => {
    return () => {
      const pending = activeDraftRef.current;
      if (pending.dirty && pending.noteId) {
        void workspacesApi.updateNote(workspaceId, pending.noteId, {
          title: pending.title.trim() || "Untitled Note",
          content: pending.content,
          recordHistory: false,
        });
      }
    };
  }, [workspaceId]);

  const handleSelectNote = async (noteId: string) => {
    if (noteId === activeNoteId) return;
    if (activeDraftRef.current.dirty && activeDraftRef.current.noteId) {
      await flushSave();
    }
    setSelectedNoteId(noteId);
  };

  const handleCreateNote = useCallback(async () => {
    setCreating(true);
    setUploadError("");
    try {
      if (activeDraftRef.current.dirty && activeDraftRef.current.noteId) {
        await flushSave();
      }
      const res = await workspacesApi.createNote(workspaceId, {
        title: `Study Note ${notes.length + 1}`,
        content: "# Key Takeaways\n\n- Start capturing your concepts, definitions, and questions here.\n",
      });
      await onWorkspaceMutated();
      setSelectedNoteId(res.note.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not create note");
    } finally {
      setCreating(false);
    }
  }, [workspaceId, notes.length, flushSave, onWorkspaceMutated]);

  const handleUploadFile = async (file: File) => {
    setUploadError("");
    const result = await enqueueFileUpload({
      workspaceId,
      workspaceName: "Workspace",
      file,
    });
    if (result.status === "completed") {
      await onWorkspaceMutated();
      if (result.noteId) setSelectedNoteId(result.noteId);
    } else if (result.status === "error" && result.errorMessage && result.errorMessage !== "Cancelled") {
      setUploadError(result.errorMessage);
    }
  };

  useEffect(() => {
    if (!pendingTrigger) return;
    if (pendingTrigger === "new-note") {
      void handleCreateNote();
      onClearTrigger?.();
    } else if (pendingTrigger === "upload-material") {
      fileInputRef.current?.click();
      onClearTrigger?.();
    }
  }, [pendingTrigger, handleCreateNote, onClearTrigger]);

  const updateDraft = (nextTitle: string, nextContent: string) => {
    setDraftTitle(nextTitle);
    setDraftContent(nextContent);
    setDirty(true);
    setSaveState("idle");
    activeDraftRef.current = {
      noteId: activeNoteId,
      title: nextTitle,
      content: nextContent,
      dirty: true,
    };
  };

  const applyFormat = (
    prefix: string,
    suffix = "",
    placeholder = "text",
    linePrefix = false
  ) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? draftContent.length;
    const end = el.selectionEnd ?? draftContent.length;
    const selected = draftContent.slice(start, end) || placeholder;
    let replacement = "";
    if (linePrefix) {
      replacement = selected
        .split("\n")
        .map((line) => `${prefix}${line}`)
        .join("\n");
    } else {
      replacement = `${prefix}${selected}${suffix}`;
    }
    const next = draftContent.slice(0, start) + replacement + draftContent.slice(end);
    updateDraft(draftTitle, next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const handleInsertLink = () => {
    const cleanUrl = linkUrl.trim();
    if (!isSafeExternalUrl(cleanUrl)) {
      setLinkError("Enter a valid https://, http://, or mailto: URL.");
      return;
    }
    const label = linkLabel.trim() || cleanUrl;
    applyFormat(`[${label}](${cleanUrl})`, "", "");
    setLinkDialogOpen(false);
    setLinkLabel("");
    setLinkUrl("");
    setLinkError("");
  };

  const handleToggleMeta = async (patch: { pinned?: boolean; favorite?: boolean; tags?: string[] }) => {
    if (!activeNote) return;
    try {
      await workspacesApi.updateNote(workspaceId, activeNote.id, patch);
      await onWorkspaceMutated();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not update note");
    }
  };

  const handleAddTag = async () => {
    if (!activeNote) return;
    const cleaned = tagInput.trim().replace(/^#/, "");
    if (!cleaned || activeNote.tags.includes(cleaned)) {
      setTagInput("");
      return;
    }
    setTagInput("");
    await handleToggleMeta({ tags: [...activeNote.tags, cleaned] });
  };

  const handleRemoveTag = async (tag: string) => {
    if (!activeNote) return;
    await handleToggleMeta({ tags: activeNote.tags.filter((t) => t !== tag) });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteNote) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteNote(workspaceId, confirmDeleteNote.id);
      if (selectedNoteId === confirmDeleteNote.id) {
        const remaining = notes.filter((n) => n.id !== confirmDeleteNote.id);
        setSelectedNoteId(remaining[0]?.id || "");
      }
      setConfirmDeleteNote(null);
      await onWorkspaceMutated();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const wordCount = useMemo(() => {
    const t = draftContent.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [draftContent]);

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md,.markdown,.doc,.docx,.ppt,.pptx,image/*,video/*,.mp4,.webm,.mov,.m4v,.mkv,.avi"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadFile(f);
          e.target.value = "";
        }}
      />

      {uploadError ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
          <span>{uploadError}</span>
          <button type="button" onClick={() => setUploadError("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Left Sidebar: Notes & Materials List */}
        <GlassCard className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Notes &amp; Materials</h2>
              <p className="text-xs text-muted">{notes.length} item{notes.length === 1 ? "" : "s"}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                title="Upload study material"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={creating}
                onClick={() => void handleCreateNote()}
              >
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
                New
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or tags..."
              className="h-11 pl-8 text-base sm:h-9 sm:text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "pinned", label: "Pinned" },
                { id: "favorites", label: "Favorites" },
                { id: "rich", label: "Notes" },
                { id: "materials", label: "Materials" },
              ] as { id: NoteFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:text-[11px] ${
                  filter === tab.id
                    ? "bg-foreground text-background"
                    : "bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {allTags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="h-3 w-3 text-muted" />
              {selectedTag ? (
                <button
                  type="button"
                  onClick={() => setSelectedTag("")}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md bg-foreground px-2 py-0.5 text-xs text-background sm:min-h-0 sm:text-[11px]"
                >
                  #{selectedTag}
                  <X className="h-2.5 w-2.5" />
                </button>
              ) : (
                allTags.slice(0, 6).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTag(t)}
                    className="min-h-8 rounded-md border border-[var(--panel-border)] px-2 py-0.5 text-xs text-muted hover:text-foreground sm:min-h-0 sm:text-[11px]"
                  >
                    #{t}
                  </button>
                ))
              )}
            </div>
          ) : null}

          <div className="max-h-[240px] space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[520px]">
            {filteredNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--panel-border)] px-3 py-8 text-center">
                <FileText className="mx-auto h-6 w-6 text-muted" />
                <p className="mt-2 text-xs font-medium text-foreground">No matching notes</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Create a rich note or upload a PDF/text file.
                </p>
              </div>
            ) : (
              filteredNotes.map((note) => {
                const selected = activeNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => void handleSelectNote(note.id)}
                    className={`flex w-full min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-foreground/30 bg-[var(--surface-solid)] shadow-xs"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] hover:bg-[var(--panel-hover)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-1 text-xs font-semibold text-foreground">
                        {note.title}
                      </span>
                      <div className="flex shrink-0 items-center gap-1 text-muted">
                        {note.pinned ? <Pin className="h-3 w-3 text-amber-500" /> : null}
                        {note.favorite ? <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> : null}
                      </div>
                    </div>
                    <p className="line-clamp-2 text-[11px] text-muted">
                      {note.content.replace(/[#*_`>-]/g, "").trim() || "Empty note"}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-muted">
                      <span className="uppercase">{note.isRichNote ? "Rich Note" : note.fileType}</span>
                      <span>{formatRelativeTime(note.updatedAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </GlassCard>

        {/* Right Workspace: Rich Markdown Note Editor */}
        <GlassCard className="flex min-w-0 flex-col gap-3">
          {!activeNote ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
              <FilePlus2 className="h-9 w-9 text-muted" />
              <h3 className="mt-3 text-base font-semibold text-foreground">
                Start your workspace notes
              </h3>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Write rich Markdown notes with automatic saving, or upload PDFs and documents to
                power AI summaries, quizzes, flashcards, and mind maps.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button type="button" onClick={() => void handleCreateNote()} disabled={creating}>
                  <FilePlus2 className="h-4 w-4" />
                  Create First Note
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="h-4 w-4" />
                  Upload Material
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Title + Meta Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--panel-divider)] pb-3">
                <input
                  value={draftTitle}
                  onChange={(e) => updateDraft(e.target.value, draftContent)}
                  placeholder="Note title..."
                  className="min-w-0 flex-1 bg-transparent text-lg font-bold tracking-tight text-foreground outline-none placeholder:text-muted"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted">
                    {saveState === "saving" ? (
                      <span className="inline-flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                      </span>
                    ) : saveState === "saved" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3" /> Saved
                      </span>
                    ) : saveState === "error" ? (
                      <button
                        type="button"
                        onClick={() => void flushSave()}
                        className="text-red-600 underline dark:text-red-400"
                      >
                        Retry save
                      </button>
                    ) : dirty ? (
                      "Unsaved changes"
                    ) : (
                      `${wordCount} words`
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => void handleToggleMeta({ pinned: !activeNote.pinned })}
                    title={activeNote.pinned ? "Unpin note" : "Pin note"}
                    aria-label={activeNote.pinned ? "Unpin note" : "Pin note"}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition sm:h-8 sm:w-8 ${
                      activeNote.pinned
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "border-[var(--panel-border)] text-muted hover:text-foreground"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleMeta({ favorite: !activeNote.favorite })}
                    title={activeNote.favorite ? "Remove from favorites" : "Favorite note"}
                    aria-label={activeNote.favorite ? "Remove from favorites" : "Favorite note"}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition sm:h-8 sm:w-8 ${
                      activeNote.favorite
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                        : "border-[var(--panel-border)] text-muted hover:text-foreground"
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${activeNote.favorite ? "fill-current" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteNote(activeNote)}
                    title="Delete note"
                    aria-label="Delete note"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--panel-border)] text-muted transition hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400 sm:h-8 sm:w-8"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {saveError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{saveError}</p>
              ) : null}

              {/* Tags + Quick Generate Workflow Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeNote.tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--panel-subtle)] px-2 py-0.5 text-[11px] font-medium text-foreground"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => void handleRemoveTag(t)}
                        aria-label={`Remove tag ${t}`}
                        className="text-muted hover:text-foreground"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1">
                    <input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddTag();
                        }
                      }}
                      placeholder="+ tag"
                      className="h-8 w-24 rounded-md border border-[var(--panel-border)] bg-transparent px-2 py-0.5 text-base text-foreground outline-none focus:border-foreground/40 sm:h-auto sm:w-20 sm:text-[11px]"
                    />
                    {tagInput.trim() ? (
                      <button
                        type="button"
                        onClick={() => void handleAddTag()}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-foreground text-background sm:h-auto sm:w-auto sm:p-1"
                        aria-label="Add tag"
                      >
                        <Plus className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-2.5 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                    onClick={() => onStudyFromNote("summaries", activeNote.id)}
                  >
                    <Sparkles className="h-3 w-3" /> Summarize
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-2.5 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                    onClick={() => onStudyFromNote("quizzes", activeNote.id)}
                  >
                    <HelpCircle className="h-3 w-3" /> Quiz
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-2.5 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                    onClick={() => onStudyFromNote("flashcards", activeNote.id)}
                  >
                    <Layers className="h-3 w-3" /> Flashcards
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-2.5 text-xs sm:h-7 sm:px-2 sm:text-[11px]"
                    onClick={() => onStudyFromNote("mind-maps", activeNote.id)}
                  >
                    <GitBranch className="h-3 w-3" /> Mind Map
                  </Button>
                </div>
              </div>

              {/* Formatting Toolbar + Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 py-1.5">
                <div className="flex flex-wrap items-center gap-0.5">
                  {[
                    { icon: Heading1, label: "Heading 1", onClick: () => applyFormat("# ", "", "Heading", true) },
                    { icon: Heading2, label: "Heading 2", onClick: () => applyFormat("## ", "", "Subheading", true) },
                    { icon: Heading3, label: "Heading 3", onClick: () => applyFormat("### ", "", "Section", true) },
                    { icon: Bold, label: "Bold", onClick: () => applyFormat("**", "**", "bold text") },
                    { icon: Italic, label: "Italic", onClick: () => applyFormat("*", "*", "italic text") },
                    { icon: List, label: "Bullet list", onClick: () => applyFormat("- ", "", "List item", true) },
                    { icon: ListOrdered, label: "Numbered list", onClick: () => applyFormat("1. ", "", "Step", true) },
                    { icon: CheckSquare, label: "Checklist", onClick: () => applyFormat("- [ ] ", "", "Study item", true) },
                    { icon: Code2, label: "Code block", onClick: () => applyFormat("```\n", "\n```", "code") },
                    {
                      icon: Link2,
                      label: "Insert link",
                      onClick: () => {
                        setLinkDialogOpen(true);
                        setLinkError("");
                      },
                    },
                  ].map((tool) => {
                    const iconComp = tool.icon;
                    return (
                      <button
                        key={tool.label}
                        type="button"
                        title={tool.label}
                        aria-label={tool.label}
                        onClick={tool.onClick}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-7 sm:w-7"
                      >
                        {iconComp({ className: "h-3.5 w-3.5" })}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  {(["write", "split", "preview"] as EditorViewMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setViewMode(mode)}
                      className={`items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition sm:px-2 sm:py-1 sm:text-[11px] ${
                        mode === "split" ? "hidden md:inline-flex" : "inline-flex"
                      } ${
                        viewMode === mode || (mode === "write" && viewMode === "split")
                          ? "bg-foreground text-background md:bg-transparent md:text-muted"
                          : ""
                      } ${
                        viewMode === mode
                          ? "md:bg-foreground md:text-background"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {mode === "preview" ? <Eye className="h-3 w-3" /> : null}
                      {mode}
                    </button>
                  ))}
                  {dirty ? (
                    <Button
                      type="button"
                      size="sm"
                      className="ml-1 h-9 px-3 text-xs sm:h-7 sm:px-2.5 sm:text-[11px]"
                      onClick={() => void flushSave()}
                    >
                      Save
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Safe Link Insert Inline Bar */}
              {linkDialogOpen ? (
                <div className="flex flex-col gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <Input
                    value={linkLabel}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    placeholder="Link label"
                    className="h-10 w-full text-base sm:h-8 sm:max-w-[180px] sm:text-xs"
                  />
                  <Input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="h-10 w-full text-base sm:h-8 sm:min-w-[200px] sm:flex-1 sm:text-xs"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" size="sm" onClick={handleInsertLink} className="h-10 sm:h-8">
                      Insert
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setLinkDialogOpen(false)}
                      className="h-10 sm:h-8"
                    >
                      Cancel
                    </Button>
                  </div>
                  {linkError ? (
                    <p className="w-full text-[11px] text-red-600 dark:text-red-400">{linkError}</p>
                  ) : null}
                </div>
              ) : null}

              {/* Editor & Preview Panes */}
              <div
                className={`grid min-h-[340px] gap-3 sm:min-h-[400px] ${
                  viewMode === "split" ? "md:grid-cols-2" : "grid-cols-1"
                }`}
              >
                {viewMode !== "preview" ? (
                  <textarea
                    ref={textareaRef}
                    value={draftContent}
                    onChange={(e) => updateDraft(draftTitle, e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
                        e.preventDefault();
                        void flushSave();
                      }
                    }}
                    placeholder="Write your study notes using Markdown headings, lists, checklists, links, and code blocks..."
                    className="min-h-[320px] w-full resize-y rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] p-3.5 font-mono text-base leading-relaxed text-foreground outline-none focus:border-foreground/35 sm:min-h-[380px] sm:p-4 sm:text-sm"
                  />
                ) : null}

                {viewMode !== "write" ? (
                  <div
                    className={`min-h-[320px] min-w-0 overflow-y-auto break-words [overflow-wrap:anywhere] rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3.5 text-sm leading-relaxed text-foreground sm:min-h-[380px] sm:p-4 ${
                      viewMode === "split" ? "hidden md:block" : ""
                    }`}
                  >
                    {draftContent.trim() ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        urlTransform={safeMarkdownUrl}
                        components={{
                          h1: ({ children }) => (
                            <h1 className="mb-3 mt-1 text-xl font-bold tracking-tight text-foreground">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="mb-2 mt-4 text-lg font-semibold text-foreground">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="mb-1.5 mt-3 text-base font-semibold text-foreground">
                              {children}
                            </h3>
                          ),
                          p: ({ children }) => <p className="mb-2.5 text-sm leading-relaxed">{children}</p>,
                          ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5">{children}</ul>,
                          ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5">{children}</ol>,
                          code: ({ children }) => (
                            <code className="rounded bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-xs">
                              {children}
                            </code>
                          ),
                          pre: ({ children }) => (
                            <pre className="mb-3 max-w-full overflow-x-auto rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 font-mono text-xs">
                              {children}
                            </pre>
                          ),
                          a: ({ href, children }) =>
                            href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-indigo-600 underline hover:opacity-80 dark:text-indigo-400"
                              >
                                {children}
                              </a>
                            ) : (
                              <span>{children}</span>
                            ),
                        }}
                      >
                        {draftContent}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-xs text-muted">Nothing to preview yet.</p>
                    )}
                  </div>
                ) : null}
              </div>
            </>
          )}
        </GlassCard>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteNote ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-md rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-foreground">Delete note?</h3>
            <p className="mt-1.5 text-sm text-muted">
              &ldquo;{confirmDeleteNote.title}&rdquo; will be permanently removed from this workspace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDeleteNote(null)}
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
                Delete Note
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
