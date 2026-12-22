export type WorkspaceUploadKind = "file" | "url";

export type WorkspaceUploadStatus =
  | "uploading"
  | "analyzing"
  | "completed"
  | "error";

export type WorkspaceUploadJob = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  kind: WorkspaceUploadKind;
  label: string;
  sizeBytes?: number;
  status: WorkspaceUploadStatus;
  startedAt: number;
  finishedAt?: number;
  noteId?: string;
  noteTitle?: string;
  summaryCreated?: boolean;
  errorMessage?: string;
};

export const STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT =
  "studyweb:workspace-upload-completed";

export function createUploadJobId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `upload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatUploadSize(bytes?: number): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
    return "";
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getUploadStageLabel(job: WorkspaceUploadJob): string {
  switch (job.status) {
    case "uploading":
      return job.kind === "url" ? "Fetching link content…" : "Uploading file…";
    case "analyzing":
      return "Analyzing & generating summary…";
    case "completed":
      return job.summaryCreated
        ? "Saved with AI summary"
        : "Saved to workspace";
    case "error":
      return job.errorMessage || "Upload failed";
  }
}

export function summarizeUploadJobs(jobs: WorkspaceUploadJob[]): {
  activeCount: number;
  completedCount: number;
  errorCount: number;
  hasActive: boolean;
  headline: string;
} {
  let activeCount = 0;
  let completedCount = 0;
  let errorCount = 0;

  for (const job of jobs) {
    if (job.status === "uploading" || job.status === "analyzing") {
      activeCount += 1;
    } else if (job.status === "completed") {
      completedCount += 1;
    } else if (job.status === "error") {
      errorCount += 1;
    }
  }

  let headline = "Background uploads";
  if (activeCount > 0) {
    headline =
      activeCount === 1
        ? "1 upload running in background"
        : `${activeCount} uploads running in background`;
  } else if (errorCount > 0 && completedCount === 0) {
    headline =
      errorCount === 1 ? "1 upload failed" : `${errorCount} uploads failed`;
  } else if (completedCount > 0) {
    headline =
      completedCount === 1
        ? "1 upload completed"
        : `${completedCount} uploads completed`;
  }

  return {
    activeCount,
    completedCount,
    errorCount,
    hasActive: activeCount > 0,
    headline,
  };
}
