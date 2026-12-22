"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ChevronDown, FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceColorKey,
  WorkspaceIconKey,
  WorkspaceRecord,
} from "@/lib/workspace-types";
import { WORKSPACE_COLORS, WORKSPACE_ICONS } from "@/components/workspace/workspace-theme";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import { cn } from "@/lib/utils";

type WorkspaceModalProps = {
  open: boolean;
  mode: "create" | "edit";
  initial?: WorkspaceRecord | null;
  onClose: () => void;
  onSaved: (workspace: WorkspaceRecord) => void;
};

function WorkspaceModalContent({
  mode,
  initial,
  onClose,
  onSaved,
}: Omit<WorkspaceModalProps, "open">) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(mode === "edit" && initial ? initial.name : "");
  const [subject, setSubject] = useState(mode === "edit" && initial ? initial.subject : "");
  const [description, setDescription] = useState(
    mode === "edit" && initial ? initial.description : ""
  );
  const [icon, setIcon] = useState<WorkspaceIconKey>(
    mode === "edit" && initial ? initial.icon : "book"
  );
  const [color, setColor] = useState<WorkspaceColorKey>(
    mode === "edit" && initial ? initial.color : "lavender"
  );
  const [file, setFile] = useState<File | null>(null);
  const [materialText, setMaterialText] = useState("");
  const [showMore, setShowMore] = useState(
    Boolean(mode === "edit" && initial && initial.description)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a workspace name.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (mode === "edit" && initial) {
        const res = await workspacesApi.update(initial.id, {
          name: trimmedName,
          subject: subject.trim(),
          description: description.trim(),
          icon,
          color,
        });
        onSaved(res.workspace);
      } else {
        const res = await workspacesApi.create({
          name: trimmedName,
          subject: subject.trim(),
          description: description.trim(),
          icon,
          color,
          file,
          materialText: materialText.trim(),
        });
        onSaved(res.workspace);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save workspace. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const modalNode = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "edit" ? "Edit Workspace" : "Create New Workspace"}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <motion.form
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onSubmit={handleSubmit}
        className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl sm:max-h-[85dvh]"
      >
        {/* Fixed Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--panel-divider)] px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {mode === "edit" ? "Edit workspace" : "Create a workspace"}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {mode === "edit"
                ? "Update the name, subject, or color."
                : "Give your subject or exam a dedicated home for notes and study tools."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--rail-bg)] text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-300"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="workspace-name-input"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Workspace name <span className="text-red-500">*</span>
            </label>
            <Input
              autoFocus
              id="workspace-name-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              placeholder="e.g., Biology Finals, Calculus II, World History"
              maxLength={120}
              required
            />
          </div>

          <div>
            <label
              htmlFor="workspace-subject-input"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Subject <span className="font-normal text-muted">(optional)</span>
            </label>
            <Input
              id="workspace-subject-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Science, Math, Computer Science"
              maxLength={80}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">Color</p>
            <div className="flex flex-wrap gap-2.5">
              {WORKSPACE_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setColor(c.key)}
                  title={c.label}
                  aria-label={c.label}
                  aria-pressed={color === c.key}
                  className={cn(
                    "h-9 w-9 rounded-full border transition-transform sm:h-8 sm:w-8",
                    color === c.key
                      ? "scale-110 ring-2 ring-[var(--primary)] ring-offset-2 ring-offset-[var(--surface-solid)]"
                      : "border-[var(--panel-border)] hover:scale-105"
                  )}
                  style={{ backgroundColor: c.swatch }}
                />
              ))}
            </div>
          </div>

          {/* Collapsible Optional Details */}
          <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--rail-bg)]/55">
            <button
              type="button"
              aria-expanded={showMore}
              onClick={() => setShowMore((v) => !v)}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-foreground transition hover:opacity-80"
            >
              <span>
                {mode === "edit"
                  ? "Icon & description"
                  : "More options (icon, notes, or upload a file)"}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-muted transition-transform duration-150",
                  showMore && "rotate-180"
                )}
              />
            </button>

            {showMore ? (
              <div className="space-y-4 border-t border-[var(--panel-divider)] px-4 py-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-foreground">Icon</p>
                  <div className="flex flex-wrap gap-1.5">
                    {WORKSPACE_ICONS.map((item) => {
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
                            "inline-flex h-10 w-10 items-center justify-center rounded-xl border transition sm:h-8 sm:w-8",
                            active
                              ? "border-transparent bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground/80 hover:text-foreground"
                          )}
                        >
                          <WorkspaceIconGlyph icon={item.key} className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="workspace-desc-input"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    Short description
                  </label>
                  <Textarea
                    id="workspace-desc-input"
                    className="min-h-[68px] bg-[var(--surface-solid)]"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What exam or chapters are you studying here?"
                    maxLength={500}
                  />
                </div>

                {mode === "create" ? (
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-foreground">
                        Start with a file (optional)
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*,video/*,.mp4,.webm,.mov,.m4v,.mkv,.avi"
                        onChange={(e) => {
                          const chosen = e.target.files?.[0] ?? null;
                          setFile(chosen);
                          if (chosen && !name.trim()) {
                            setName(chosen.name.replace(/\.[^.]+$/, ""));
                          }
                        }}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <FileUp className="h-4 w-4" />
                          {file ? "Change file" : "Upload PDF / Media"}
                        </Button>
                        {file ? (
                          <span className="truncate text-xs text-foreground">
                            {file.name}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">PDF, DOCX, TXT, image, or video</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="workspace-starter-notes"
                        className="mb-1.5 block text-xs font-medium text-foreground"
                      >
                        Or paste starting notes (optional)
                      </label>
                      <Textarea
                        id="workspace-starter-notes"
                        className="min-h-[72px] bg-[var(--surface-solid)]"
                        value={materialText}
                        onChange={(e) => setMaterialText(e.target.value)}
                        placeholder="Paste class notes or a chapter excerpt..."
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Sticky Footer — Always Visible */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--panel-divider)] bg-[var(--surface-solid)] px-4 py-3.5 sm:px-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving} className="h-11 sm:h-9">
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="h-11 sm:h-9">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {mode === "edit" ? "Saving..." : "Creating..."}
              </>
            ) : mode === "edit" ? (
              "Save Changes"
            ) : (
              "Create Workspace"
            )}
          </Button>
        </div>
      </motion.form>
    </motion.div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalNode, document.body);
}

export function WorkspaceCreateModal(props: WorkspaceModalProps) {
  if (!props.open) return null;
  const resetKey = `${props.mode}-${props.initial?.id ?? "new"}`;
  return (
    <WorkspaceModalContent
      key={resetKey}
      mode={props.mode}
      initial={props.initial}
      onClose={props.onClose}
      onSaved={props.onSaved}
    />
  );
}
