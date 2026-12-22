import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatUploadSize,
  getUploadStageLabel,
  summarizeUploadJobs,
  type WorkspaceUploadJob,
} from "./workspace-uploads";

function makeJob(overrides: Partial<WorkspaceUploadJob> = {}): WorkspaceUploadJob {
  return {
    id: "job-1",
    workspaceId: "ws-1",
    workspaceName: "Biology",
    kind: "file",
    label: "lecture-notes.pdf",
    status: "uploading",
    startedAt: 1000,
    ...overrides,
  };
}

describe("workspace-uploads helpers", () => {
  it("formats upload file sizes cleanly", () => {
    assert.equal(formatUploadSize(undefined), "");
    assert.equal(formatUploadSize(0), "");
    assert.equal(formatUploadSize(512), "512 B");
    assert.equal(formatUploadSize(2048), "2 KB");
    assert.equal(formatUploadSize(2.5 * 1024 * 1024), "2.5 MB");
  });

  it("returns readable stage labels for each job status", () => {
    assert.equal(
      getUploadStageLabel(makeJob({ status: "uploading", kind: "file" })),
      "Uploading file…"
    );
    assert.equal(
      getUploadStageLabel(makeJob({ status: "uploading", kind: "url" })),
      "Fetching link content…"
    );
    assert.equal(
      getUploadStageLabel(makeJob({ status: "analyzing" })),
      "Analyzing & generating summary…"
    );
    assert.equal(
      getUploadStageLabel(makeJob({ status: "completed", summaryCreated: true })),
      "Saved with AI summary"
    );
    assert.equal(
      getUploadStageLabel(
        makeJob({ status: "error", errorMessage: "Network timeout" })
      ),
      "Network timeout"
    );
  });

  it("summarizes active, completed, and failed background jobs", () => {
    const summary = summarizeUploadJobs([
      makeJob({ id: "1", status: "uploading" }),
      makeJob({ id: "2", status: "analyzing" }),
      makeJob({ id: "3", status: "completed" }),
      makeJob({ id: "4", status: "error" }),
    ]);

    assert.equal(summary.activeCount, 2);
    assert.equal(summary.completedCount, 1);
    assert.equal(summary.errorCount, 1);
    assert.equal(summary.hasActive, true);
    assert.equal(summary.headline, "2 uploads running in background");

    const doneSummary = summarizeUploadJobs([
      makeJob({ id: "1", status: "completed" }),
    ]);
    assert.equal(doneSummary.hasActive, false);
    assert.equal(doneSummary.headline, "1 upload completed");
  });
});
