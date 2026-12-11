"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, FolderPlus, ImageIcon, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { notesApi, workspacesApi, type NoteRecord } from "@/lib/api";
import type {
  WorkspaceColorKey,
  WorkspaceIconKey,
  WorkspaceRecord,
} from "@/lib/workspace-types";
import { WORKSPACE_COLORS, WORKSPACE_ICONS } from "@/components/workspace/workspace-theme";
import { cn } from "@/lib/utils";

type WorkspaceModalProps = {
  open: boolean;
  mode: "create" | "edit";
  initial?: WorkspaceRecord | null;
  onClose: () => void;
  onSaved: (workspace: WorkspaceRecord) => void;
};

export function WorkspaceCreateModal({
  open,
  mode,
  initial,
  onClose,
  onSaved,
}: WorkspaceModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [creationTab, setCreationTab] = useState<"scratch" | "material">("scratch");
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<WorkspaceIconKey>("book");
  const [color, setColor] = useState<WorkspaceColorKey>("lavender");
  const [coverImage, setCoverImage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [materialText, setMaterialText] = useState("");
  const [existingNotes, setExistingNotes] = useState<NoteRecord[]>([]);
  const [selectedExistingIds, setSelectedExistingIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initial) {
      setName(initial.name);
      setSubject(initial.subject);
      setTopic(initial.topic);
      setDescription(initial.description);
      setIcon(initial.icon);
      setColor(initial.color);
      setCoverImage(initial.coverImage);
    } else {
      setCreationTab("scratch");
      setName("");
      setSubject("");
      setTopic("");
      setDescription("");
      setIcon("book");
      setColor("lavender");
      setCoverImage("");
      setFile(null);
      setMaterialText("");
      setSelectedExistingIds([]);
    }
    setError("");
  }, [open, mode, initial]);

  useEffect(() => {
    if (!open || mode !== "create") return;
    let active = true;
    notesApi
      .list()
      .then((res) => {
        if (active) setExistingNotes(res.notes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  function handleCoverFile(chosen: File) {
    if (!chosen.type.startsWith("image/")) {
      setError("Cover image must be a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (chosen.size > 400_000) {
      setError("Cover image must be under 400 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCoverImage(reader.result);
        setError("");
      }
    };
    reader.readAsDataURL(chosen);
  }

  function toggleExisting(id: string) {
    setSelectedExistingIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a workspace name.");
      return;
    }
    if (
      mode === "create" &&
      creationTab === "material" &&
      !file &&
      !materialText.trim() &&
      selectedExistingIds.length === 0
    ) {
      setError("Upload a file, paste study material, or choose an existing resource to import.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (mode === "edit" && initial) {
        const res = await workspacesApi.update(initial.id, {
          name: name.trim(),
          subject: subject.trim(),
          topic: topic.trim(),
          description: description.trim(),
          icon,
          color,
          coverImage: coverImage.trim(),
        });
        onSaved(res.workspace);
      } else {
        const res = await workspacesApi.create({
          name: name.trim(),
          subject: subject.trim(),
          topic: topic.trim(),
          description: description.trim(),
          icon,
          color,
          coverImage: coverImage.trim(),
          file: creationTab === "material" ? file : null,
          materialText: creationTab === "material" ? materialText.trim() : "",
          existingNoteIds: creationTab === "material" ? selectedExistingIds : [],
        });
        onSaved(res.workspace);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save workspace.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "edit" ? "Edit Workspace" : "Create New Workspace"}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="scrollbar-thin max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--panel-divider)] pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {mode === "edit" ? "Edit workspace details" : "Create new workspace"}
            </h2>
            <p className="mt-0.5 text-xs text-muted sm:text-sm">
              {mode === "edit"
                ? "Update subject metadata, appearance, or description."
                : "Set up an isolated personal study environment with its own notes, AI tools, and progress."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--rail-bg)] text-muted transition hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === "create" ? (
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--rail-bg)] p-1.5">
            <button
              type="button"
              onClick={() => setCreationTab("scratch")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition sm:text-sm",
                creationTab === "scratch"
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
            >
              <FolderPlus className="h-4 w-4 shrink-0" />
              <span className="truncate">Create from Scratch</span>
            </button>
            <button
              type="button"
              onClick={() => setCreationTab("material")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition sm:text-sm",
                creationTab === "material"
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="truncate">From Learning Material</span>
            </button>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              Workspace name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Organic Chemistry — Exam Prep"
              maxLength={120}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Subject</label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Chemistry, Computer Science"
                maxLength={80}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Topic</label>
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Reaction Mechanisms"
                maxLength={100}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">Description</label>
            <Textarea
              className="min-h-[82px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What goals, chapters, or exams will you manage in this workspace?"
              maxLength={500}
            />
          </div>

          {mode === "create" && creationTab === "material" ? (
            <div className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/70 p-4">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Upload a learning material (PDF, DOCX, PPT, TXT, MD, or image)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*"
                  onChange={(e) => {
                    const chosen = e.target.files?.[0] ?? null;
                    setFile(chosen);
                    if (chosen && !name.trim()) {
                      setName(chosen.name.replace(/\.[^.]+$/, ""));
                    }
                  }}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileUp className="h-4 w-4" />
                    {file ? "Change file" : "Choose file"}
                  </Button>
                  {file ? (
                    <span className="text-xs text-foreground">
                      {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                    </span>
                  ) : (
                    <span className="text-xs text-muted">Max 15 MB</span>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Or paste study notes / chapter text
                </label>
                <Textarea
                  className="min-h-[92px] bg-[var(--surface-solid)]"
                  value={materialText}
                  onChange={(e) => setMaterialText(e.target.value)}
                  placeholder="Paste lecture notes, key definitions, or reading excerpts to seed this workspace..."
                />
              </div>

              {existingNotes.length > 0 ? (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-foreground">
                    Or import existing study resources ({selectedExistingIds.length} selected)
                  </p>
                  <div className="scrollbar-thin max-h-32 space-y-1.5 overflow-y-auto pr-1">
                    {existingNotes.map((n) => {
                      const checked = selectedExistingIds.includes(n._id);
                      return (
                        <label
                          key={n._id}
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition",
                            checked
                              ? "border-[var(--primary)] bg-[var(--surface-solid)] text-foreground"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)]/60 text-muted hover:text-foreground"
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleExisting(n._id)}
                              className="h-3.5 w-3.5 accent-[var(--primary)]"
                            />
                            <span className="truncate font-medium text-foreground">{n.title}</span>
                          </span>
                          <span className="shrink-0 text-[11px] text-muted">{n.fileType}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium text-foreground">Color theme</p>
              <div className="flex flex-wrap gap-2">
                {WORKSPACE_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setColor(c.key)}
                    title={c.label}
                    aria-label={c.label}
                    aria-pressed={color === c.key}
                    className={cn(
                      "h-8 w-8 rounded-full border transition-transform",
                      color === c.key
                        ? "scale-110 ring-2 ring-[var(--primary)] ring-offset-2 ring-offset-[var(--surface-solid)]"
                        : "border-[var(--panel-border)] hover:scale-105"
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-foreground">Icon</p>
              <div className="flex flex-wrap gap-1.5">
                {WORKSPACE_ICONS.map((item) => {
                  const Icon = item.icon;
                  const active = icon === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setIcon(item.key)}
                      title={item.label}
                      aria-label={item.label}
                      aria-pressed={active}
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-xl border transition",
                        active
                          ? "border-transparent bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--panel-border)] bg-[var(--rail-bg)] text-foreground/80 hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-foreground">Optional cover image</p>
            <input
              ref={coverInputRef}
              type="file"
              className="hidden"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) handleCoverFile(chosen);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={coverImage.startsWith("data:") ? "" : coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="Paste https:// image URL or upload below"
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => coverInputRef.current?.click()}
              >
                <ImageIcon className="h-4 w-4" />
                Upload
              </Button>
              {coverImage ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCoverImage("")}
                >
                  Clear
                </Button>
              ) : null}
            </div>
            {coverImage ? (
              <div className="mt-2 h-24 w-full overflow-hidden rounded-2xl border border-[var(--panel-border)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverImage}
                  alt="Workspace cover preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--panel-divider)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === "edit" ? "Saving..." : "Creating..."}
                </>
              ) : mode === "edit" ? (
                "Save Changes"
              ) : (
                "Create & Open Workspace"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
