"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Link2,
  Loader2,
  RotateCcw,
  UploadCloud,
  X,
} from "lucide-react";
import { useNotifications } from "@/components/providers/notification-provider";
import { workspacesApi } from "@/lib/api";
import { saveLocalMediaBlob } from "@/lib/local-media-cache";
import { getAiSoundEnabled } from "@/lib/notification-sound";
import {
  STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT,
  createUploadJobId,
  formatUploadSize,
  getUploadStageLabel,
  summarizeUploadJobs,
  type WorkspaceUploadJob,
} from "@/lib/workspace-uploads";
import { cn } from "@/lib/utils";

type StartFileUploadInput = {
  workspaceId: string;
  workspaceName: string;
  file: File;
  title?: string;
};

type StartUrlImportInput = {
  workspaceId: string;
  workspaceName: string;
  url: string;
  title?: string;
};

type RetrySource =
  | { kind: "file"; input: StartFileUploadInput }
  | { kind: "url"; input: StartUrlImportInput };

type WorkspaceUploadContextValue = {
  jobs: WorkspaceUploadJob[];
  enqueueFileUpload: (input: StartFileUploadInput) => Promise<WorkspaceUploadJob>;
  enqueueUrlImport: (input: StartUrlImportInput) => Promise<WorkspaceUploadJob>;
  retryJob: (jobId: string) => void;
  cancelJob: (jobId: string) => void;
  dismissJob: (jobId: string) => void;
  clearFinished: () => void;
};

const WorkspaceUploadContext = createContext<WorkspaceUploadContextValue | null>(
  null
);

export function WorkspaceUploadProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { notify } = useNotifications();
  const [jobs, setJobs] = useState<WorkspaceUploadJob[]>([]);
  const retrySourcesRef = useRef<Map<string, RetrySource>>(new Map());
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const updateJob = useCallback(
    (jobId: string, updater: (prev: WorkspaceUploadJob) => WorkspaceUploadJob) => {
      if (!mountedRef.current) return;
      setJobs((prev) =>
        prev.map((job) => (job.id === jobId ? updater(job) : job))
      );
    },
    []
  );

  const runJob = useCallback(
    async (
      jobId: string,
      initialJob: WorkspaceUploadJob,
      source: RetrySource,
      replaceExisting: boolean
    ): Promise<WorkspaceUploadJob> => {
      const controller = new AbortController();
      controllersRef.current.set(jobId, controller);
      retrySourcesRef.current.set(jobId, source);

      setJobs((prev) =>
        replaceExisting
          ? prev.map((j) => (j.id === jobId ? initialJob : j))
          : [initialJob, ...prev].slice(0, 12)
      );

      const stageTimer = window.setTimeout(() => {
        if (!controller.signal.aborted) {
          updateJob(jobId, (prev) =>
            prev.status === "uploading"
              ? { ...prev, status: "analyzing" }
              : prev
          );
        }
      }, 700);

      try {
        const res =
          source.kind === "file"
            ? await workspacesApi.uploadMaterial(
                source.input.workspaceId,
                source.input.file,
                source.input.title,
                controller.signal
              )
            : await workspacesApi.uploadUrl(
                source.input.workspaceId,
                source.input.url,
                source.input.title,
                controller.signal
              );

        if (source.kind === "file") {
          void saveLocalMediaBlob(
            res.note.id,
            source.input.file,
            source.input.file.type
          );
        }

        const finishedJob: WorkspaceUploadJob = {
          ...initialJob,
          status: "completed",
          finishedAt: Date.now(),
          noteId: res.note.id,
          noteTitle: res.note.title,
          summaryCreated: Boolean(res.summary),
        };

        if (mountedRef.current) {
          setJobs((prev) =>
            prev.map((j) => (j.id === jobId ? finishedJob : j))
          );
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT, {
              detail: {
                workspaceId: initialJob.workspaceId,
                job: finishedJob,
              },
            })
          );
        }

        notify({
          action: source.kind === "url" ? "Link analyzed" : "Upload ready",
          subject: `${res.note.title} · ${initialJob.workspaceName}${res.summary ? " (AI summary saved)" : ""}`,
          href: `/workspace/${initialJob.workspaceId}`,
          kind: "ai",
          ctaLabel: "Open workspace",
          playSound: getAiSoundEnabled(),
        });

        return finishedJob;
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return {
            ...initialJob,
            status: "error",
            finishedAt: Date.now(),
            errorMessage: "Cancelled",
          };
        }

        const errorMessage =
          err instanceof Error
            ? err.message
            : source.kind === "url"
              ? "Failed to analyze link."
              : "Failed to upload and analyze file.";

        const failedJob: WorkspaceUploadJob = {
          ...initialJob,
          status: "error",
          finishedAt: Date.now(),
          errorMessage,
        };

        if (mountedRef.current) {
          setJobs((prev) => prev.map((j) => (j.id === jobId ? failedJob : j)));
        }

        notify({
          action: "Upload failed",
          subject: `${initialJob.workspaceName}: ${errorMessage}`,
          href: `/workspace/${initialJob.workspaceId}`,
          kind: "ai",
          ctaLabel: "Open workspace",
          playSound: false,
        });

        return failedJob;
      } finally {
        window.clearTimeout(stageTimer);
        controllersRef.current.delete(jobId);
      }
    },
    [notify, updateJob]
  );

  const enqueueFileUpload = useCallback(
    (input: StartFileUploadInput): Promise<WorkspaceUploadJob> => {
      const id = createUploadJobId();
      const job: WorkspaceUploadJob = {
        id,
        workspaceId: input.workspaceId,
        workspaceName: input.workspaceName || "Workspace",
        kind: "file",
        label: input.title?.trim() || input.file.name,
        sizeBytes: input.file.size,
        status: "uploading",
        startedAt: Date.now(),
      };
      return runJob(id, job, { kind: "file", input }, false);
    },
    [runJob]
  );

  const enqueueUrlImport = useCallback(
    (input: StartUrlImportInput): Promise<WorkspaceUploadJob> => {
      const id = createUploadJobId();
      const job: WorkspaceUploadJob = {
        id,
        workspaceId: input.workspaceId,
        workspaceName: input.workspaceName || "Workspace",
        kind: "url",
        label: input.title?.trim() || input.url,
        status: "uploading",
        startedAt: Date.now(),
      };
      return runJob(id, job, { kind: "url", input }, false);
    },
    [runJob]
  );

  const retryJob = useCallback(
    (jobId: string) => {
      const source = retrySourcesRef.current.get(jobId);
      if (!source) return;
      const retryJobPayload: WorkspaceUploadJob = {
        id: jobId,
        workspaceId: source.input.workspaceId,
        workspaceName: source.input.workspaceName || "Workspace",
        kind: source.kind,
        label:
          source.kind === "file"
            ? source.input.title?.trim() || source.input.file.name
            : source.input.title?.trim() || source.input.url,
        sizeBytes:
          source.kind === "file" ? source.input.file.size : undefined,
        status: "uploading",
        startedAt: Date.now(),
      };
      void runJob(jobId, retryJobPayload, source, true);
    },
    [runJob]
  );

  const cancelJob = useCallback((jobId: string) => {
    const controller = controllersRef.current.get(jobId);
    if (controller) {
      controller.abort();
      controllersRef.current.delete(jobId);
    }
    retrySourcesRef.current.delete(jobId);
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  const dismissJob = useCallback((jobId: string) => {
    retrySourcesRef.current.delete(jobId);
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  const clearFinished = useCallback(() => {
    setJobs((prev) => {
      const next = prev.filter(
        (j) => j.status === "uploading" || j.status === "analyzing"
      );
      const keepIds = new Set(next.map((j) => j.id));
      for (const key of retrySourcesRef.current.keys()) {
        if (!keepIds.has(key)) retrySourcesRef.current.delete(key);
      }
      return next;
    });
  }, []);

  const value = useMemo<WorkspaceUploadContextValue>(
    () => ({
      jobs,
      enqueueFileUpload,
      enqueueUrlImport,
      retryJob,
      cancelJob,
      dismissJob,
      clearFinished,
    }),
    [
      jobs,
      enqueueFileUpload,
      enqueueUrlImport,
      retryJob,
      cancelJob,
      dismissJob,
      clearFinished,
    ]
  );

  return (
    <WorkspaceUploadContext.Provider value={value}>
      {children}
    </WorkspaceUploadContext.Provider>
  );
}

export function useWorkspaceUploads() {
  const ctx = useContext(WorkspaceUploadContext);
  if (!ctx) {
    throw new Error(
      "useWorkspaceUploads must be used within WorkspaceUploadProvider"
    );
  }
  return ctx;
}

export function BackgroundUploadDock() {
  const pathname = usePathname();
  const { jobs, retryJob, cancelJob, dismissJob, clearFinished } =
    useWorkspaceUploads();
  const [minimized, setMinimized] = useState(false);

  const summary = useMemo(() => summarizeUploadJobs(jobs), [jobs]);

  if (jobs.length === 0) return null;

  return (
    <aside
      data-testid="background-upload-dock"
      aria-label="Background uploads"
      className="pointer-events-auto fixed bottom-28 right-3 z-40 w-[min(calc(100vw-1.5rem),23rem)] overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/95 shadow-2xl backdrop-blur-xl md:bottom-20 md:right-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)]">
            {summary.hasActive ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UploadCloud className="h-3.5 w-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">
              {summary.headline}
            </p>
            <p className="text-[10px] text-muted">
              {summary.hasActive
                ? "Safe to switch tabs — processing continues"
                : "Click a workspace to view saved materials"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!summary.hasActive ? (
            <button
              type="button"
              onClick={clearFinished}
              className="rounded-lg px-2 py-1 text-[10px] font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
            >
              Clear
            </button>
          ) : null}
          <button
            type="button"
            aria-label={
              minimized ? "Expand upload panel" : "Minimize upload panel"
            }
            onClick={() => setMinimized((v) => !v)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
          >
            {minimized ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {!minimized ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="max-h-64 divide-y divide-[var(--panel-divider)] overflow-y-auto"
          >
            {jobs.map((job) => {
              const isActive =
                job.status === "uploading" || job.status === "analyzing";
              const onWorkspacePage = pathname === `/workspace/${job.workspaceId}`;
              const sizeText = formatUploadSize(job.sizeBytes);
              const stageLabel = getUploadStageLabel(job);

              return (
                <div
                  key={job.id}
                  data-testid={`background-upload-job-${job.id}`}
                  data-upload-status={job.status}
                  className="space-y-1.5 px-3.5 py-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
                          job.status === "completed"
                            ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                            : job.status === "error"
                              ? "bg-red-500/12 text-red-600 dark:text-red-400"
                              : "bg-[var(--panel-subtle)] text-[var(--primary)]"
                        )}
                      >
                        {job.status === "completed" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : job.status === "error" ? (
                          <AlertCircle className="h-3.5 w-3.5" />
                        ) : job.kind === "url" ? (
                          <Link2 className="h-3.5 w-3.5" />
                        ) : (
                          <FileUp className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {job.noteTitle || job.label}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {job.workspaceName}
                          {sizeText ? ` · ${sizeText}` : ""}
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 text-[11px]",
                            job.status === "error"
                              ? "text-red-600 dark:text-red-400"
                              : job.status === "completed"
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-muted"
                          )}
                        >
                          {stageLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!onWorkspacePage && job.status === "completed" ? (
                        <Link
                          href={`/workspace/${job.workspaceId}`}
                          prefetch={false}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 text-[11px] font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
                        >
                          Open
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ) : null}
                      {job.status === "error" ? (
                        <button
                          type="button"
                          aria-label={`Retry ${job.label}`}
                          onClick={() => retryJob(job.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={
                          isActive
                            ? `Cancel ${job.label}`
                            : `Dismiss ${job.label}`
                        }
                        onClick={() =>
                          isActive ? cancelJob(job.id) : dismissJob(job.id)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isActive ? (
                    <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--rail-bg)]">
                      <motion.div
                        className="h-full w-1/2 rounded-full bg-[var(--primary)]"
                        initial={{ x: "-60%" }}
                        animate={{ x: "180%" }}
                        transition={{
                          duration: 1.2,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </aside>
  );
}
