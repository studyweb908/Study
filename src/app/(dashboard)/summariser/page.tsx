"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import {
  SummaryOutput,
  type StudySummary,
} from "@/components/summariser/summary-output";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import { aiApi, notesApi, workspacesApi } from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

type SessionUpload = {
  id: string;
  title: string;
  fileType: string;
  pageCount: number;
};

function summaryToPlainText(summary: StudySummary): string {
  if (typeof summary === "string") return summary;
  const parts: string[] = [];
  if (summary.title) parts.push(summary.title);
  if (summary.quickOverview) parts.push(`Overview\n${summary.quickOverview}`);
  if (summary.keyPoints?.length) {
    parts.push(`Key Points\n${summary.keyPoints.map((p) => `- ${p}`).join("\n")}`);
  }
  if (summary.definitions?.length) {
    parts.push(
      `Key Terms\n${summary.definitions.map((d) => `- ${d.term}: ${d.meaning}`).join("\n")}`
    );
  }
  if (summary.examTips?.length) {
    parts.push(`Exam Tips\n${summary.examTips.map((t) => `- ${t}`).join("\n")}`);
  }
  if (summary.rememberThis) parts.push(`Core Takeaway\n${summary.rememberThis}`);
  return parts.join("\n\n");
}

export default function SummariserPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [upload, setUpload] = useState<SessionUpload | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<StudySummary | null>(null);
  const [format, setFormat] = useState<"structured" | "text">("structured");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"source" | "brief">("source");

  useEffect(() => {
    let active = true;
    workspacesApi
      .list({ archived: "active" })
      .then((res) => {
        if (active) setWorkspaces(res.workspaces);
      })
      .catch(() => {
        // Optional workspace selector — isolate failure from core summariser
      });
    return () => {
      active = false;
    };
  }, []);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function handleUpload(file: File) {
    setUploading(true);
    setError("");
    try {
      const { note } = await notesApi.upload(file);
      setUpload({
        id: note._id,
        title: note.title,
        fileType: note.fileType,
        pageCount: note.pageCount,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function clearUpload() {
    setUpload(null);
  }

  async function copySummary() {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summaryToPlainText(summary));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function generate() {
    if (!text.trim() && !upload && !workspaceId) {
      setError("Upload a file, select a workspace, or paste text to summarise.");
      return;
    }
    setPending(true);
    setError("");
    setSummary(null);
    try {
      const result = await aiApi.summarise({
        text: text.trim() || undefined,
        noteId: upload?.id,
        workspaceId: workspaceId || undefined,
      });
      setSummary(result.summary);
      setFormat(result.format);
      setMobileTab("brief");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Summarisation failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <PageShell
      scrollBody={false}
      inset
      header={
        <TopBar
          title="AI Summariser"
          subtitle="Distill lectures, readings, and slides into an exam-ready brief"
        />
      }
    >
      <div className="scrollbar-thin flex h-full min-h-0 flex-col overflow-y-auto pb-2 pt-1 lg:overflow-hidden">
        {error ? (
          <div className="mb-3 shrink-0 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label="Summariser view"
          className="mb-3 grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "source"}
            onClick={() => setMobileTab("source")}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition",
              mobileTab === "source"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            Source material
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "brief"}
            onClick={() => setMobileTab("brief")}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition",
              mobileTab === "brief"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Study brief
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-2">
          <section
            className={cn(
              "glass-panel min-h-0 flex-col overflow-hidden rounded-3xl lg:flex",
              mobileTab === "source" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted" />
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Source material
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUpload(file);
                  e.target.value = "";
                }}
              />

              {workspaces.length > 0 ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Summarise from a workspace (optional)
                  </label>
                  <WorkspaceSelect
                    workspaces={workspaces}
                    value={workspaceId}
                    onChange={(next) => {
                      setWorkspaceId(next);
                      setError("");
                    }}
                    placeholder="None (use uploaded file or pasted notes)"
                    allowClear
                    testId="summariser-workspace-select"
                  />
                </div>
              ) : null}

              {upload ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{upload.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] uppercase tabular-nums text-muted">
                        {upload.fileType} · {upload.pageCount} pages
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploading}
                      onClick={() => inputRef.current?.click()}
                    >
                      Replace
                    </Button>
                    <button
                      type="button"
                      onClick={clearUpload}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8 sm:rounded-lg"
                      aria-label="Remove uploaded file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleUpload(file);
                  }}
                  className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--input-border)] bg-[var(--panel-subtle)]/75 px-4 py-6 text-center transition hover:border-[var(--foreground)]/30 sm:px-5 sm:py-7"
                >
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    Drop a PDF, DOCX, PPTX, TXT, or image
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Use a file, workspace, or combine with pasted notes below
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-4 h-10 px-4 sm:h-8"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                  >
                    {uploading ? "Uploading…" : "Choose file"}
                  </Button>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-muted">Or paste notes</label>
                  {text.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setText("")}
                      className="inline-flex min-h-9 items-center px-2 text-xs text-muted transition hover:text-foreground sm:min-h-0 sm:px-0"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                <Textarea
                  className="min-h-[150px] resize-none leading-relaxed sm:min-h-[190px]"
                  placeholder="Paste lecture notes, textbook passages, or an outline…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            </div>

            <div className="shrink-0 border-t border-[var(--panel-divider)] p-3.5 sm:p-4">
              <Button className="w-full" onClick={() => void generate()} disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Distilling brief…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate study brief
                  </>
                )}
              </Button>
            </div>
          </section>

          <section
            className={cn(
              "glass-panel min-h-[300px] flex-col overflow-hidden rounded-3xl lg:flex lg:min-h-0",
              mobileTab === "brief" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-muted" />
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Study brief
                </h2>
              </div>
              {summary ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-10 gap-1.5 px-3 text-xs sm:h-8 sm:px-2.5"
                  onClick={() => void copySummary()}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy brief"}
                </Button>
              ) : null}
            </div>
            <div className="min-h-0 flex-1">
              <SummaryOutput summary={summary} format={format} />
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
