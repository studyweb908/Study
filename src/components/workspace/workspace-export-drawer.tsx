"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Download,
  FileArchive,
  FileCode2,
  FileText,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { workspacesApi } from "@/lib/api";
import {
  DEFAULT_EXPORT_OPTIONS,
  buildFilteredWorkspaceJson,
  buildWorkspaceStudyGuideMarkdown,
  sanitizeExportFilename,
  type WorkspaceExportOptions,
} from "@/lib/workspace-export";
import type { WorkspaceDetailPayload } from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function WorkspaceExportDrawer({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: WorkspaceDetailPayload;
  onClose: () => void;
}) {
  const [options, setOptions] = useState<WorkspaceExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [busyFormat, setBusyFormat] = useState<"zip" | "md" | "json" | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyFormat) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busyFormat, onClose]);

  const sections: {
    key: keyof WorkspaceExportOptions;
    label: string;
    count: number;
  }[] = [
    { key: "includeNotes", label: "Materials & Notes", count: data.notes.length },
    { key: "includeSummaries", label: "AI Summaries", count: data.summaries.length },
    { key: "includeQuizzes", label: "Practice Quizzes", count: data.quizzes.length },
    {
      key: "includeFlashcards",
      label: "Flashcard Decks",
      count: data.flashcardDecks.length,
    },
    { key: "includeMindMaps", label: "Mind Maps", count: data.mindMaps.length },
    { key: "includePlanner", label: "Study Planner Tasks", count: data.plannerTasks.length },
  ];

  const toggleSection = (key: keyof WorkspaceExportOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  async function handleExportZip() {
    setBusyFormat("zip");
    setErrorMessage("");
    setStatusMessage("");
    try {
      await workspacesApi.exportWorkspace(data.workspace.id, data.workspace.name);
      setStatusMessage("Downloaded complete Study Pack (.zip) with Study Guide & backup data.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not export ZIP archive.");
    } finally {
      setBusyFormat(null);
    }
  }

  function handleExportMarkdown() {
    setBusyFormat("md");
    setErrorMessage("");
    setStatusMessage("");
    try {
      const md = buildWorkspaceStudyGuideMarkdown(data, options);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      triggerBlobDownload(blob, sanitizeExportFilename(data.workspace.name, "md"));
      setStatusMessage("Downloaded printable Study Guide (.md).");
    } catch {
      setErrorMessage("Could not build Study Guide Markdown.");
    } finally {
      setBusyFormat(null);
    }
  }

  function handleExportJson() {
    setBusyFormat("json");
    setErrorMessage("");
    setStatusMessage("");
    try {
      const payload = buildFilteredWorkspaceJson(data, options);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      triggerBlobDownload(blob, sanitizeExportFilename(data.workspace.name, "json"));
      setStatusMessage("Downloaded structured backup (.json).");
    } catch {
      setErrorMessage("Could not build JSON backup.");
    } finally {
      setBusyFormat(null);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="export-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => {
            if (!busyFormat) onClose();
          }}
        >
          <motion.aside
            key="export-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-export-title"
            data-testid="workspace-export-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-5 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                  Workspace Export
                </p>
                <h2
                  id="workspace-export-title"
                  className="mt-0.5 text-lg font-bold tracking-tight text-foreground"
                >
                  Export Study Pack
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Choose sections and download a clean archive, printable study guide, or JSON backup.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close export drawer"
                onClick={onClose}
                disabled={busyFormat !== null}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5">
              {/* Included sections */}
              <div>
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Included Sections
                </p>
                <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                  {sections.map((sec) => {
                    const checked = options[sec.key];
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() => toggleSection(sec.key)}
                        className={cn(
                          "flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition",
                          checked
                            ? "border-[var(--primary)]/50 bg-[var(--accent-soft)] font-medium text-foreground"
                            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                              checked
                                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                                : "border-[var(--panel-border)]"
                            )}
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                          </span>
                          <span className="truncate">{sec.label}</span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums opacity-75">
                          {sec.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Format cards */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Choose Export Format
                </p>

                <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                        <FileArchive className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Complete Study Pack (.zip)
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Includes README, printable STUDY_GUIDE.md, analysis, and re-importable workspace files.
                        </p>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    data-testid="export-zip-button"
                    className="mt-3 w-full"
                    disabled={busyFormat !== null}
                    onClick={() => void handleExportZip()}
                  >
                    {busyFormat === "zip" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Building Study Pack…
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        Download Study Pack (.zip)
                      </>
                    )}
                  </Button>
                </div>

                <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Printable Study Guide (.md)
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Clean Markdown combining your selected sections, ready for Notion, Obsidian, or printing.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="export-md-button"
                    className="mt-3 w-full"
                    disabled={busyFormat !== null}
                    onClick={handleExportMarkdown}
                  >
                    <Download className="h-4 w-4" />
                    Download Study Guide (.md)
                  </Button>
                </div>

                <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300">
                      <FileCode2 className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Structured Backup (.json)
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Portable JSON snapshot of your selected workspace data and mastery progress.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="export-json-button"
                    className="mt-3 w-full"
                    disabled={busyFormat !== null}
                    onClick={handleExportJson}
                  >
                    <Download className="h-4 w-4" />
                    Download Backup (.json)
                  </Button>
                </div>
              </div>

              {statusMessage ? (
                <div
                  role="status"
                  data-testid="export-status-message"
                  className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              ) : null}

              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
                >
                  {errorMessage}
                </div>
              ) : null}
            </div>
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
