"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  FileText,
  GitBranch,
  HelpCircle,
  Home,
  Layers,
  Loader2,
  Pencil,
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
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";
import { WorkspaceMindMapsSection } from "@/components/workspace/workspace-mindmaps-section";
import { WorkspaceNotesSection } from "@/components/workspace/workspace-notes-section";
import { WorkspaceOverviewSection } from "@/components/workspace/workspace-overview-section";
import { WorkspacePlannerSection } from "@/components/workspace/workspace-planner-section";
import { WorkspaceProgressSection } from "@/components/workspace/workspace-progress-section";
import { WorkspaceQuizzesSection } from "@/components/workspace/workspace-quizzes-section";
import { WorkspaceSummariesSection } from "@/components/workspace/workspace-summaries-section";
import { getWorkspaceColor } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

const PRIMARY_TABS: {
  id: WorkspaceResourceSection;
  label: string;
  icon: typeof Home;
}[] = [
  { id: "overview", label: "Home", icon: Home },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "summaries", label: "Summaries", icon: Sparkles },
  { id: "quizzes", label: "Quizzes", icon: HelpCircle },
  { id: "flashcards", label: "Flashcards", icon: Layers },
  { id: "mind-maps", label: "Mind Maps", icon: GitBranch },
  { id: "planner", label: "Planner", icon: CalendarClock },
];

const VALID_SECTIONS = new Set<WorkspaceResourceSection>([
  "overview",
  "notes",
  "summaries",
  "quizzes",
  "flashcards",
  "planner",
  "mind-maps",
  "progress",
  "history",
]);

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
  const workspaceColor = getWorkspaceColor(workspace?.color);

  const topHeader = useMemo(
    () => (
      <TopBar
        title={workspace?.name || "Workspace"}
        subtitle={workspace?.subject || "Personal study workspace"}
      />
    ),
    [workspace?.name, workspace?.subject]
  );

  return (
    <PageShell inset header={topHeader}>
      <div className="mx-auto max-w-6xl space-y-5 pb-8">
        {/* Clean Back Link + Workspace Title Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-[var(--panel-hover)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Workspaces
            </Link>

            {workspace ? (
              <div className="hidden min-w-0 items-center gap-2 sm:flex">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                    workspaceColor.bandClass
                  )}
                >
                  <WorkspaceIconGlyph icon={workspace.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-sm font-semibold text-foreground">
                  {workspace.name}
                </span>
                {workspace.subject ? (
                  <span className="truncate text-xs text-muted">· {workspace.subject}</span>
                ) : null}
              </div>
            ) : null}
          </div>

          {workspace ? (
            <div className="flex items-center gap-2">
              {data ? (
                <span className="hidden text-xs font-medium text-muted tabular-nums sm:inline">
                  {data.progress.overallProgress}% complete
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditModalOpen(true)}
                className="whitespace-nowrap shrink-0"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          ) : null}
        </div>

        {loading ? (
          <GlassCard className="flex min-h-[320px] flex-col items-center justify-center gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-muted" />
            <p className="text-sm text-muted">Loading workspace...</p>
          </GlassCard>
        ) : error || !data || !workspace ? (
          <GlassCard className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center">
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
          <>
            {/* Simple Single-Row Horizontal Navigation Tabs (No Double Sidebar) */}
            <nav
              aria-label="Workspace tools"
              className="scrollbar-none -mx-1 flex items-center gap-1.5 overflow-x-auto border-b border-[var(--panel-divider)] px-1 pb-3"
            >
              {PRIMARY_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeSection === tab.id;
                const count = sectionCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleNavigate(tab.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition sm:text-sm",
                      active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                        : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                    {typeof count === "number" && count > 0 ? (
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums",
                          active ? "opacity-85" : "text-muted"
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {/* Secondary banner when viewing optional Progress or History view */}
            {activeSection === "progress" || activeSection === "history" ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--rail-bg)] px-4 py-2.5 text-xs">
                <span className="font-medium text-foreground">
                  Viewing {activeSection === "progress" ? "Detailed Progress" : "Activity History"}
                </span>
                <button
                  type="button"
                  onClick={() => handleNavigate("overview")}
                  className="font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
                >
                  Back to Home
                </button>
              </div>
            ) : null}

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
          </>
        )}
      </div>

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
