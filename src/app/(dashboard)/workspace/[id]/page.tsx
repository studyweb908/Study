"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarClock,
  Columns2,
  Download,
  Edit3,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  LayoutGrid,
  Trash2,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { DetailPanelSkeleton, SkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { SlidingTabContent } from "@/components/ui/sliding-tabs";
import { MOTION_FEEL } from "@/lib/motion-feel";
import { WorkspaceOverviewSection } from "@/components/workspace/workspace-overview-section";
import { workspacesApi } from "@/lib/api";

const WorkspaceCreateModal = dynamic(
  () =>
    import("@/components/workspace/workspace-create-modal").then(
      (m) => m.WorkspaceCreateModal
    ),
  { ssr: false }
);
const WorkspaceExportDrawer = dynamic(
  () =>
    import("@/components/workspace/workspace-export-drawer").then(
      (m) => m.WorkspaceExportDrawer
    ),
  { ssr: false }
);
const WorkspaceStudyDesk = dynamic(
  () =>
    import("@/components/workspace/workspace-study-desk").then(
      (m) => m.WorkspaceStudyDesk
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceSummariesSection = dynamic(
  () =>
    import("@/components/workspace/workspace-summaries-section").then(
      (m) => m.WorkspaceSummariesSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceQuizzesSection = dynamic(
  () =>
    import("@/components/workspace/workspace-quizzes-section").then(
      (m) => m.WorkspaceQuizzesSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceFlashcardsSection = dynamic(
  () =>
    import("@/components/workspace/workspace-flashcards-section").then(
      (m) => m.WorkspaceFlashcardsSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspacePlannerSection = dynamic(
  () =>
    import("@/components/workspace/workspace-planner-section").then(
      (m) => m.WorkspacePlannerSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceMindMapsSection = dynamic(
  () =>
    import("@/components/workspace/workspace-mindmaps-section").then(
      (m) => m.WorkspaceMindMapsSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceProgressSection = dynamic(
  () =>
    import("@/components/workspace/workspace-progress-section").then(
      (m) => m.WorkspaceProgressSection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
const WorkspaceHistorySection = dynamic(
  () =>
    import("@/components/workspace/workspace-history-section").then(
      (m) => m.WorkspaceHistorySection
    ),
  { loading: () => <DetailPanelSkeleton /> }
);
import { STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT } from "@/lib/workspace-uploads";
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
  { value: "study-desk", label: "Study Desk", icon: Columns2 },
  { value: "summaries", label: "Summaries", icon: BookOpen },
  { value: "quizzes", label: "Quizzes", icon: HelpCircle },
  { value: "flashcards", label: "Flashcards", icon: Layers },
  { value: "mind-maps", label: "Mind Maps", icon: GitBranch },
  { value: "planner", label: "Planner", icon: CalendarClock },
  { value: "progress", label: "Progress", icon: BarChart3 },
  { value: "history", label: "History", icon: History },
];

const VALID_TAB_VALUES = new Set<WorkspaceResourceSection>([
  "overview",
  "study-desk",
  "notes",
  "summaries",
  "quizzes",
  "flashcards",
  "mind-maps",
  "planner",
  "progress",
  "history",
]);

function WorkspaceDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as WorkspaceResourceSection | null;
  const itemParam = searchParams.get("item") || undefined;
  const materialParam = searchParams.get("material") || undefined;

  const [data, setData] = useState<WorkspaceDetailPayload | null>(() => workspacesApi.peekGet(id));
  const [loading, setLoading] = useState(() => !workspacesApi.peekGet(id));
  const [error, setError] = useState("");
  const [{ tab: activeTab, direction: tabDirection }, setTabState] = useState<{
    tab: WorkspaceResourceSection;
    direction: 1 | -1;
  }>(() => ({
    tab:
      tabParam && VALID_TAB_VALUES.has(tabParam)
        ? tabParam === "notes"
          ? "overview"
          : tabParam
        : "overview",
    direction: 1,
  }));

  const [selectedResourceId, setSelectedResourceId] = useState<string | undefined>(itemParam);
  const [urlMaterialId, setUrlMaterialId] = useState<string | undefined>(materialParam);
  const [prefillSource, setPrefillSource] = useState<{
    noteId?: string;
    summaryId?: string;
  } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setError("");
    const cached = workspacesApi.peekGet(id);
    if (cached) {
      setData(cached);
      setLoading(false);
    }
    try {
      const payload = await workspacesApi.get(id);
      setData(payload);
    } catch (e) {
      if (!cached) {
        setError(e instanceof Error ? e.message : "Could not load workspace");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    function handleUploadCompleted(event: Event) {
      const detail = (
        event as CustomEvent<{ workspaceId?: string }>
      ).detail;
      if (detail?.workspaceId === id) {
        void loadWorkspace();
      }
    }
    window.addEventListener(
      STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT,
      handleUploadCompleted
    );
    return () => {
      window.removeEventListener(
        STUDYWEB_WORKSPACE_UPLOAD_COMPLETED_EVENT,
        handleUploadCompleted
      );
    };
  }, [id, loadWorkspace]);

  useEffect(() => {
    if (!tabParam && !itemParam && !materialParam) return;
    queueMicrotask(() => {
      if (tabParam && VALID_TAB_VALUES.has(tabParam)) {
        const resolved = tabParam === "notes" ? "overview" : tabParam;
        setTabState((prev) => ({ ...prev, tab: resolved }));
      } else if (materialParam) {
        setTabState((prev) => ({ ...prev, tab: "overview" }));
      }
      if (itemParam) {
        setSelectedResourceId(itemParam);
      }
      if (materialParam) {
        setUrlMaterialId(materialParam);
      }
    });
  }, [tabParam, itemParam, materialParam]);

  const clearInitialMaterial = useCallback(() => {
    setUrlMaterialId(undefined);
    if (materialParam) {
      router.replace(`/workspace/${id}`, { scroll: false });
    }
  }, [id, materialParam, router]);

  const switchTab = useCallback(
    (next: WorkspaceResourceSection, resourceId?: string) => {
      const resolved: WorkspaceResourceSection = next === "notes" ? "overview" : next;
      setTabState((prev) => {
        if (prev.tab === resolved) return prev;
        const prevIdx = PRIMARY_TABS.findIndex((t) => t.value === prev.tab);
        const nextIdx = PRIMARY_TABS.findIndex((t) => t.value === resolved);
        const dir: 1 | -1 =
          prevIdx >= 0 && nextIdx >= 0 ? (nextIdx >= prevIdx ? 1 : -1) : prev.direction;
        return { tab: resolved, direction: dir };
      });
      if (resolved === "study-desk") {
        setUrlMaterialId(resourceId);
      }
      setSelectedResourceId(resourceId);
    },
    []
  );

  const handleDeleteWorkspace = useCallback(async () => {
    if (!data) return;
    setDeleting(true);
    setError("");
    try {
      await workspacesApi.remove(data.workspace.id);
      setDeleteOpen(false);
      router.push("/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete workspace.");
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }, [data, router]);

  if (loading) {
    return (
      <PageShell inset header={<TopBar title="Workspace" subtitle="Loading workspace…" />}>
        <SkeletonHandoff loading skeleton={<DetailPanelSkeleton />}>
          <div />
        </SkeletonHandoff>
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
    summaries: data.summaries.length,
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
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-3.5 pb-1 sm:space-y-5">
        {/* Clean Two-Row Responsive Toolbar: Actions on Row 1, Scrollable Section Tabs on Row 2 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 shrink-0 px-2.5 sm:min-h-10 sm:px-3"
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
                data-testid="workspace-export-trigger"
                className="min-h-11 sm:min-h-10"
                onClick={() => setExportOpen(true)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 sm:min-h-10"
                onClick={() => setEditOpen(true)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="workspace-delete-trigger"
                className="min-h-11 text-red-600 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 sm:min-h-10"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            </div>
          </div>

          {/* Mobile-Friendly Horizontal Scroll Rail with Gliding Spring Pill */}
          <div className="glass-card relative w-full min-w-0 overflow-hidden rounded-2xl p-1.5">
            <div
              role="tablist"
              aria-label="Workspace sections"
              data-testid="workspace-section-tabs"
              className="scrollbar-none flex w-full min-w-0 snap-x snap-mandatory items-center gap-1 overflow-x-auto overscroll-x-contain pr-6 sm:pr-0"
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
                    onClick={() => switchTab(tab.value)}
                    className={cn(
                      "relative inline-flex min-h-11 shrink-0 snap-start items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:text-sm",
                      active
                        ? "text-[var(--primary-fg)]"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="workspace-tab-pill"
                        transition={MOTION_FEEL.springSnappy}
                        className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-[0_4px_14px_-4px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.28)]"
                      />
                    ) : null}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                    <span className="relative z-10">{tab.label}</span>
                    {typeof count === "number" && count > 0 ? (
                      <span
                        className={cn(
                          "relative z-10 font-mono text-[11px] tabular-nums",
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
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
            {error}
          </div>
        ) : null}

        <SlidingTabContent activeKey={activeTab} direction={tabDirection}>
            <FeatureErrorBoundary
              key={`boundary-${activeTab}`}
              title="This workspace section encountered an error"
              description="Other workspace tabs and tools remain fully available. Try reloading this section or switching tabs."
            >
              {activeTab === "overview" ? (
                <WorkspaceOverviewSection
                  data={data}
                  initialMaterialId={urlMaterialId}
                  onClearInitialMaterial={clearInitialMaterial}
                  onNavigate={switchTab}
                  onWorkspaceMutated={loadWorkspace}
                />
              ) : null}

              {activeTab === "study-desk" ? (
                <WorkspaceStudyDesk
                  workspaceId={data.workspace.id}
                  workspaceName={data.workspace.name}
                  notes={data.notes}
                  initialMaterialId={urlMaterialId}
                  onClearInitialMaterial={clearInitialMaterial}
                  onWorkspaceMutated={loadWorkspace}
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
                  onOpenNote={() => switchTab("overview")}
                  onGenerateFromSummary={(target, summaryId) => {
                    setPrefillSource({ summaryId });
                    switchTab(target);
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
                  onOpenResource={switchTab}
                />
              ) : null}
            </FeatureErrorBoundary>
        </SlidingTabContent>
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

      <WorkspaceExportDrawer
        open={exportOpen}
        data={data}
        onClose={() => setExportOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete workspace?"
        description={`Permanently delete "${data.workspace.name}" and all its uploaded materials, summaries, quizzes, flashcards, and mind maps? This action cannot be undone.`}
        confirmLabel="Delete workspace"
        destructive
        confirming={deleting}
        onConfirm={handleDeleteWorkspace}
        onCancel={() => setDeleteOpen(false)}
      />
    </PageShell>
  );
}

export default function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <PageShell inset header={<TopBar title="Workspace" subtitle="Loading workspace…" />}>
          <SkeletonHandoff loading skeleton={<DetailPanelSkeleton />}>
            <div />
          </SkeletonHandoff>
        </PageShell>
      }
    >
      <WorkspaceDetailContent id={id} />
    </Suspense>
  );
}
