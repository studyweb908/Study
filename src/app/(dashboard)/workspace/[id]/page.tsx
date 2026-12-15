"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  Download,
  Edit3,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  LayoutGrid,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { WorkspaceCreateModal } from "@/components/workspace/workspace-create-modal";
import { WorkspaceOverviewSection } from "@/components/workspace/workspace-overview-section";
import { WorkspaceNotesSection } from "@/components/workspace/workspace-notes-section";
import { WorkspaceSummariesSection } from "@/components/workspace/workspace-summaries-section";
import { WorkspaceQuizzesSection } from "@/components/workspace/workspace-quizzes-section";
import { WorkspaceFlashcardsSection } from "@/components/workspace/workspace-flashcards-section";
import { WorkspacePlannerSection } from "@/components/workspace/workspace-planner-section";
import { WorkspaceMindMapsSection } from "@/components/workspace/workspace-mindmaps-section";
import { WorkspaceProgressSection } from "@/components/workspace/workspace-progress-section";
import { WorkspaceHistorySection } from "@/components/workspace/workspace-history-section";
import { workspacesApi } from "@/lib/api";
import type {
  WorkspaceDetailPayload,
  WorkspaceResourceSection,
} from "@/lib/workspace-types";
import { cn } from "@/lib/utils";

const PRIMARY_TABS: {
  value: WorkspaceResourceSection;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { value: "overview", label: "Workspace", icon: LayoutGrid },
  { value: "quizzes", label: "Quizzes", icon: HelpCircle },
  { value: "flashcards", label: "Flashcards", icon: Layers },
  { value: "mind-maps", label: "Mind Maps", icon: GitBranch },
  { value: "planner", label: "Planner", icon: CalendarClock },
  { value: "progress", label: "Progress", icon: BarChart3 },
  { value: "history", label: "History", icon: History },
];

export default function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [data, setData] = useState<WorkspaceDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<WorkspaceResourceSection>("overview");
  const [selectedResourceId, setSelectedResourceId] = useState<string | undefined>(undefined);
  const [prefillSource, setPrefillSource] = useState<{
    noteId?: string;
    summaryId?: string;
  } | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setError("");
    try {
      const payload = await workspacesApi.get(id);
      setData(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load workspace");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleNavigate = useCallback(
    (section: WorkspaceResourceSection, resourceId?: string) => {
      setActiveTab(section);
      setSelectedResourceId(resourceId);
    },
    []
  );

  const handleExport = async () => {
    if (!data) return;
    try {
      await workspacesApi.exportWorkspace(data.workspace.id, data.workspace.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export workspace ZIP.");
    }
  };

  if (loading) {
    return (
      <PageShell inset header={<TopBar title="Workspace" subtitle="Loading workspace…" />}>
        <div className="py-16 text-center text-sm text-muted">Loading workspace…</div>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell inset header={<TopBar title="Workspace" subtitle="Not found" />}>
        <div className="mx-auto max-w-lg py-16 text-center">
          <p className="text-sm font-medium text-foreground">
            {error || "This workspace could not be found."}
          </p>
          <Button className="mt-4" onClick={() => router.push("/workspace")}>
            <ArrowLeft className="h-4 w-4" /> Back to Workspaces
          </Button>
        </div>
      </PageShell>
    );
  }

  const activePrimaryTab = PRIMARY_TABS.some((t) => t.value === activeTab)
    ? activeTab
    : "overview";

  const tabCounts: Partial<Record<WorkspaceResourceSection, number>> = {
    quizzes: data.quizzes.length,
    flashcards: data.flashcardDecks.length,
    "mind-maps": data.mindMaps.length,
    planner: data.plannerTasks.length,
  };

  return (
    <PageShell
      inset
      header={
        <TopBar
          title={data.workspace.name}
          subtitle={data.workspace.subject || "Study workspace"}
        />
      }
    >
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-4 pb-8 sm:space-y-5">
        {/* Clean Two-Row Responsive Toolbar: Actions on Row 1, Scrollable Section Tabs on Row 2 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 shrink-0 px-2.5 sm:px-3"
              onClick={() => router.push("/workspace")}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">All Workspaces</span>
              <span className="sm:hidden">Workspaces</span>
            </Button>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                onClick={() => void handleExport()}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export ZIP</span>
                <span className="sm:hidden">Export</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                onClick={() => setEditOpen(true)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>

          {/* Mobile-Friendly Horizontal Scroll Rail — Zero Overlapping or Overflow */}
          <div className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-1.5 shadow-xs">
            <div
              role="tablist"
              aria-label="Workspace sections"
              data-testid="workspace-section-tabs"
              className="scrollbar-none flex w-full min-w-0 snap-x snap-mandatory items-center gap-1.5 overflow-x-auto overscroll-x-contain pr-6 sm:pr-0"
            >
              {PRIMARY_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activePrimaryTab === tab.value;
                const count = tabCounts[tab.value];
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.value);
                      setSelectedResourceId(undefined);
                    }}
                    className={cn(
                      "inline-flex min-h-10 shrink-0 snap-start items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:text-[13px]",
                      active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                        : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {typeof count === "number" && count > 0 ? (
                      <span
                        className={cn(
                          "font-mono text-[11px] tabular-nums",
                          active ? "opacity-85" : "opacity-65"
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1.5 right-1.5 w-8 bg-gradient-to-l from-[var(--surface-solid)] to-transparent sm:hidden"
            />
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {activeTab === "overview" ? (
          <WorkspaceOverviewSection
            data={data}
            onNavigate={handleNavigate}
            onWorkspaceMutated={loadWorkspace}
          />
        ) : null}

        {activeTab === "notes" ? (
          <WorkspaceNotesSection
            workspaceId={data.workspace.id}
            notes={data.notes}
            initialSelectedNoteId={selectedResourceId}
            onWorkspaceMutated={loadWorkspace}
            onStudyFromNote={(target, noteId) => {
              setPrefillSource({ noteId });
              setActiveTab(target);
            }}
          />
        ) : null}

        {activeTab === "summaries" ? (
          <WorkspaceSummariesSection
            workspaceId={data.workspace.id}
            notes={data.notes}
            summaries={data.summaries}
            initialSelectedSummaryId={selectedResourceId}
            prefillNoteId={prefillSource?.noteId}
            onClearPrefill={() => setPrefillSource(null)}
            onWorkspaceMutated={loadWorkspace}
            onOpenNote={(noteId) => handleNavigate("notes", noteId)}
            onGenerateFromSummary={(target, summaryId) => {
              setPrefillSource({ summaryId });
              setActiveTab(target);
            }}
          />
        ) : null}

        {activeTab === "quizzes" ? (
          <WorkspaceQuizzesSection
            workspaceId={data.workspace.id}
            notes={data.notes}
            summaries={data.summaries}
            quizzes={data.quizzes}
            initialSelectedQuizId={selectedResourceId}
            prefillSource={prefillSource}
            onClearPrefill={() => setPrefillSource(null)}
            onWorkspaceMutated={loadWorkspace}
          />
        ) : null}

        {activeTab === "flashcards" ? (
          <WorkspaceFlashcardsSection
            workspaceId={data.workspace.id}
            notes={data.notes}
            summaries={data.summaries}
            decks={data.flashcardDecks}
            initialSelectedDeckId={selectedResourceId}
            prefillSource={prefillSource}
            onClearPrefill={() => setPrefillSource(null)}
            onWorkspaceMutated={loadWorkspace}
          />
        ) : null}

        {activeTab === "mind-maps" ? (
          <WorkspaceMindMapsSection
            workspaceId={data.workspace.id}
            notes={data.notes}
            summaries={data.summaries}
            mindMaps={data.mindMaps}
            initialSelectedMapId={selectedResourceId}
            prefillSource={prefillSource}
            onClearPrefill={() => setPrefillSource(null)}
            onWorkspaceMutated={loadWorkspace}
          />
        ) : null}

        {activeTab === "planner" ? (
          <WorkspacePlannerSection
            workspaceId={data.workspace.id}
            tasks={data.plannerTasks}
            onWorkspaceMutated={loadWorkspace}
          />
        ) : null}

        {activeTab === "progress" ? (
          <WorkspaceProgressSection
            workspaceName={data.workspace.name}
            progress={data.progress}
          />
        ) : null}

        {activeTab === "history" ? (
          <WorkspaceHistorySection
            history={data.history}
            onOpenResource={handleNavigate}
          />
        ) : null}
      </div>

      <WorkspaceCreateModal
        open={editOpen}
        mode="edit"
        initial={data.workspace}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void loadWorkspace();
        }}
      />
    </PageShell>
  );
}
