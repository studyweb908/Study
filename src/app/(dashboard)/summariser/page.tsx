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
      <div className="scrollbar-thin flex h-full min-h-0 flex-col overflow-y-auto pb-2 pt-0.5 lg:overflow-hidden">
        {error ? (
          <div className="mb-2.5 shrink-0 rounded-xl border border-red-500/25 bg-red-500/8 px-3.5 py-2 text-xs text-red-600 sm:text-sm dark:text-red-400">
            {error}
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label="Summariser view"
          className="mb-2.5 grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-0.5 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "source"}
            onClick={() => setMobileTab("source")}
            className={cn(
              "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition",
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
              "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition",
              mobileTab === "brief"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Study brief
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2 lg:gap-4">
          <section
            className={cn(
              "glass-panel min-h-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl lg:flex",
              mobileTab === "source" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:px-5 sm:py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted" />
                <h2 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                  Source material
                </h2>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-muted sm:text-xs">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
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
                  <label className="mb-1 block text-xs font-medium text-muted">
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
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-2.5 sm:p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                        {upload.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tabular-nums text-muted sm:text-[11px]">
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
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
                      aria-label="Remove uploaded file"
                    >
                      <X className="h-3.5 w-3.5" />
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
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--input-border)] bg-[var(--panel-subtle)]/75 px-3 py-3.5 text-center transition hover:border-[var(--foreground)]/30 sm:rounded-2xl sm:px-4 sm:py-5"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/80 text-foreground">
                    <Upload className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium text-foreground sm:text-sm">
                    Drop a PDF, DOCX, PPTX, TXT, or image
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted sm:text-xs">
                    Use a file, workspace, or combine with pasted notes below
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-2.5 h-8 px-3"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                  >
                    {uploading ? "Uploading…" : "Choose file"}
                  </Button>
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-muted">Or paste notes</label>
                  {text.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setText("")}
                      className="inline-flex items-center px-1.5 text-xs text-muted transition hover:text-foreground"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                <Textarea
                  className="min-h-[104px] resize-none leading-relaxed sm:min-h-[160px]"
                  placeholder="Paste lecture notes, textbook passages, or an outline…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            </div>

            <div className="shrink-0 border-t border-[var(--panel-divider)] p-2.5 sm:p-3.5">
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
              "glass-panel min-h-[260px] flex-col overflow-hidden rounded-2xl sm:rounded-3xl lg:flex lg:min-h-0",
              mobileTab === "brief" ? "flex" : "hidden"
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5 sm:px-5 sm:py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-muted" />
                <h2 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                  Study brief
                </h2>
              </div>
              {summary ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1.5 px-2.5 text-xs"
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
