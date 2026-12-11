"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CalendarClock,
  ChevronRight,
  FileText,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  LayoutDashboard,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { WorkspaceCreateModal } from "@/components/workspace/workspace-create-modal";
import { WorkspaceFlashcardsSection } from "@/components/workspace/workspace-flashcards-section";
import { WorkspaceHistorySection } from "@/components/workspace/workspace-history-section";
import { WorkspaceMindMapsSection } from "@/components/workspace/workspace-mindmaps-section";
import { WorkspaceNotesSection } from "@/components/workspace/workspace-notes-section";
import { WorkspaceOverviewSection } from "@/components/workspace/workspace-overview-section";
import { WorkspacePlannerSection } from "@/components/workspace/workspace-planner-section";
import { WorkspaceProgressSection } from "@/components/workspace/workspace-progress-section";
import { WorkspaceQuizzesSection } from "@/components/workspace/workspace-quizzes-section";
import { WorkspaceSummariesSection } from "@/components/workspace/workspace-summaries-section";
import { getWorkspaceColor, getWorkspaceIcon } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";

const WORKSPACE_SECTIONS: {
  id: WorkspaceResourceSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "summaries", label: "Summaries", icon: Sparkles },
  { id: "quizzes", label: "Quizzes", icon: HelpCircle },
  { id: "flashcards", label: "Flashcards", icon: Layers },
  { id: "planner", label: "Planner", icon: CalendarClock },
  { id: "mind-maps", label: "Mind Maps", icon: GitBranch },
  { id: "progress", label: "Progress", icon: BarChart3 },
  { id: "history", label: "Recent History", icon: History },
];

const VALID_SECTIONS = new Set<WorkspaceResourceSection>(
  WORKSPACE_SECTIONS.map((s) => s.id)
);

export default function WorkspaceDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const workspaceId = String(params?.id || "");

  const initialTabParam = searchParams.get("tab") as WorkspaceResourceSection | null;
  const initialItemParam = searchParams.get("item") || undefined;

  const [activeSection, setActiveSection] = useState<WorkspaceResourceSection>(
    initialTabParam && VALID_SECTIONS.has(initialTabParam) ? initialTabParam : "overview"
  );
  const [selectedResourceId, setSelectedResourceId] = useState<string | undefined>(
    initialItemParam
  );
  const [data, setData] = useState<WorkspaceDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Cross-section triggers & prefills
  const [notesTrigger, setNotesTrigger] = useState<"new-note" | "upload-material" | null>(null);
  const [summaryPrefillNoteId, setSummaryPrefillNoteId] = useState<string | undefined>();
  const [quizPrefill, setQuizPrefill] = useState<{ noteId?: string; summaryId?: string } | null>(
    null
  );
  const [flashcardPrefill, setFlashcardPrefill] = useState<{
    noteId?: string;
    summaryId?: string;
  } | null>(null);
  const [mindMapPrefill, setMindMapPrefill] = useState<{
    noteId?: string;
    summaryId?: string;
  } | null>(null);

  const loadWorkspace = useCallback(
    async (silent = false) => {
      if (!workspaceId) return;
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const res = await workspacesApi.get(workspaceId);
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load workspace");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [workspaceId]
  );

  useEffect(() => {
    void loadWorkspace(false);
  }, [loadWorkspace]);

  const handleNavigate = useCallback(
    (section: WorkspaceResourceSection, resourceId?: string) => {
      setActiveSection(section);
      setSelectedResourceId(resourceId);
    },
    []
  );

  const handleQuickAction = useCallback(
    (
      action:
        | "new-note"
        | "upload-material"
        | "generate-summary"
        | "generate-quiz"
        | "generate-flashcards"
        | "generate-mindmap"
    ) => {
      if (action === "new-note" || action === "upload-material") {
        setActiveSection("notes");
        setNotesTrigger(action);
      } else if (action === "generate-summary") {
        setActiveSection("summaries");
      } else if (action === "generate-quiz") {
        setActiveSection("quizzes");
      } else if (action === "generate-flashcards") {
        setActiveSection("flashcards");
      } else if (action === "generate-mindmap") {
        setActiveSection("mind-maps");
      }
    },
    []
  );

  const handleStudyFromNote = useCallback(
    (target: "summaries" | "quizzes" | "flashcards" | "mind-maps", noteId: string) => {
      if (target === "summaries") setSummaryPrefillNoteId(noteId);
      if (target === "quizzes") setQuizPrefill({ noteId });
      if (target === "flashcards") setFlashcardPrefill({ noteId });
      if (target === "mind-maps") setMindMapPrefill({ noteId });
      setActiveSection(target);
    },
    []
  );

  const handleGenerateFromSummary = useCallback(
    (target: "quizzes" | "flashcards" | "mind-maps", summaryId: string) => {
      if (target === "quizzes") setQuizPrefill({ summaryId });
      if (target === "flashcards") setFlashcardPrefill({ summaryId });
      if (target === "mind-maps") setMindMapPrefill({ summaryId });
      setActiveSection(target);
    },
    []
  );

  const handleToggleTaskDone = useCallback(
    async (taskId: string, done: boolean) => {
      await workspacesApi.updateTask(workspaceId, taskId, {
        status: done ? "Completed" : "To Do",
      });
      await loadWorkspace(true);
    },
    [workspaceId, loadWorkspace]
  );

  const sectionCounts = useMemo(() => {
    if (!data) return {} as Record<WorkspaceResourceSection, number | undefined>;
    return {
      overview: undefined,
      notes: data.notes.length,
      summaries: data.summaries.length,
      quizzes: data.quizzes.length,
      flashcards: data.flashcardDecks.length,
      planner: data.plannerTasks.filter((t) => t.status !== "Completed").length,
      "mind-maps": data.mindMaps.length,
      progress: undefined,
      history: data.history.length,
    };
  }, [data]);

  const workspace = data?.workspace;
  const WorkspaceIcon = getWorkspaceIcon(workspace?.icon);
  const workspaceColor = getWorkspaceColor(workspace?.color);

  return (
    <PageShell>
      <TopBar
        title={workspace?.name || "Workspace"}
        subtitle={
          workspace
            ? `${workspace.subject || "General Study"}${workspace.topic ? ` · ${workspace.topic}` : ""}`
            : "Personal study workspace"
        }
      />

      {/* Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <nav aria-label="Workspace breadcrumb" className="flex min-w-0 items-center gap-1.5">
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Workspace
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
          <span className="truncate font-semibold text-foreground">
            {workspace?.name || "Loading..."}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
          <span className="shrink-0 text-muted">
            {WORKSPACE_SECTIONS.find((s) => s.id === activeSection)?.label}
          </span>
        </nav>

        {data ? (
          <div className="hidden items-center gap-2 text-xs sm:flex">
            <span className="rounded-lg bg-[var(--panel-subtle)] px-2.5 py-1 font-semibold tabular-nums text-foreground">
              {data.progress.overallProgress}% Mastery
            </span>
          </div>
        ) : null}
      </div>

      {loading ? (
        <GlassCard className="flex min-h-[340px] flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-muted" />
          <p className="text-sm text-muted">Loading workspace environment...</p>
        </GlassCard>
      ) : error || !data || !workspace ? (
        <GlassCard className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-center">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <h2 className="text-base font-semibold text-foreground">
            {error || "Workspace not found"}
          </h2>
          <p className="max-w-sm text-xs text-muted">
            This workspace may have been deleted or could not be reached right now.
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => void loadWorkspace(false)}>
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </Button>
            <Button asChild>
              <Link href="/workspace">Back to Workspaces</Link>
            </Button>
          </div>
        </GlassCard>
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
          {/* Desktop Internal Workspace Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-4 space-y-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-3 shadow-xs">
              <div className="flex items-center gap-2.5 border-b border-[var(--panel-divider)] pb-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${workspaceColor.badgeClass}`}
                >
                  <WorkspaceIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">{workspace.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    {workspace.subject || "General Study"}
                  </p>
                </div>
              </div>

              <nav aria-label="Workspace sections" className="space-y-1">
                {WORKSPACE_SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  const active = activeSection === sec.id;
                  const count = sectionCounts[sec.id];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => handleNavigate(sec.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                        active
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{sec.label}</span>
                      </span>
                      {typeof count === "number" ? (
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                            active
                              ? "bg-background/20 text-background"
                              : "bg-[var(--panel-subtle)] text-muted"
                          }`}
                        >
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Mobile / Tablet Compact Scrollable Section Tabs */}
          <div className="min-w-0 space-y-4">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
              {WORKSPACE_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeSection === sec.id;
                const count = sectionCounts[sec.id];
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleNavigate(sec.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.label}</span>
                    {typeof count === "number" && count > 0 ? (
                      <span className="text-[10px] opacity-75">({count})</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Active Workspace Section */}
            <div className="min-w-0">
              {activeSection === "overview" ? (
                <WorkspaceOverviewSection
                  data={data}
                  onNavigate={handleNavigate}
                  onQuickAction={handleQuickAction}
                  onEditWorkspace={() => setEditModalOpen(true)}
                  onToggleTaskDone={handleToggleTaskDone}
                />
              ) : null}

              {activeSection === "notes" ? (
                <WorkspaceNotesSection
                  workspaceId={workspaceId}
                  notes={data.notes}
                  initialSelectedNoteId={selectedResourceId}
                  pendingTrigger={notesTrigger}
                  onClearTrigger={() => setNotesTrigger(null)}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                  onStudyFromNote={handleStudyFromNote}
                />
              ) : null}

              {activeSection === "summaries" ? (
                <WorkspaceSummariesSection
                  workspaceId={workspaceId}
                  notes={data.notes}
                  summaries={data.summaries}
                  initialSelectedSummaryId={selectedResourceId}
                  prefillNoteId={summaryPrefillNoteId}
                  onClearPrefill={() => setSummaryPrefillNoteId(undefined)}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                  onOpenNote={(noteId) => handleNavigate("notes", noteId)}
                  onGenerateFromSummary={handleGenerateFromSummary}
                />
              ) : null}

              {activeSection === "quizzes" ? (
                <WorkspaceQuizzesSection
                  workspaceId={workspaceId}
                  notes={data.notes}
                  summaries={data.summaries}
                  quizzes={data.quizzes}
                  initialSelectedQuizId={selectedResourceId}
                  prefillSource={quizPrefill}
                  onClearPrefill={() => setQuizPrefill(null)}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                />
              ) : null}

              {activeSection === "flashcards" ? (
                <WorkspaceFlashcardsSection
                  workspaceId={workspaceId}
                  notes={data.notes}
                  summaries={data.summaries}
                  decks={data.flashcardDecks}
                  initialSelectedDeckId={selectedResourceId}
                  prefillSource={flashcardPrefill}
                  onClearPrefill={() => setFlashcardPrefill(null)}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                />
              ) : null}

              {activeSection === "planner" ? (
                <WorkspacePlannerSection
                  workspaceId={workspaceId}
                  tasks={data.plannerTasks}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                />
              ) : null}

              {activeSection === "mind-maps" ? (
                <WorkspaceMindMapsSection
                  workspaceId={workspaceId}
                  notes={data.notes}
                  summaries={data.summaries}
                  mindMaps={data.mindMaps}
                  initialSelectedMapId={selectedResourceId}
                  prefillSource={mindMapPrefill}
                  onClearPrefill={() => setMindMapPrefill(null)}
                  onWorkspaceMutated={() => loadWorkspace(true)}
                />
              ) : null}

              {activeSection === "progress" ? (
                <WorkspaceProgressSection
                  workspaceName={workspace.name}
                  progress={data.progress}
                />
              ) : null}

              {activeSection === "history" ? (
                <WorkspaceHistorySection
                  history={data.history}
                  onOpenResource={handleNavigate}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {workspace ? (
        <WorkspaceCreateModal
          open={editModalOpen}
          mode="edit"
          initial={workspace}
          onClose={() => setEditModalOpen(false)}
          onSaved={() => {
            setEditModalOpen(false);
            void loadWorkspace(true);
          }}
        />
      ) : null}
    </PageShell>
  );
}
