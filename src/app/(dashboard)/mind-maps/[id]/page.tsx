"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailPanelSkeleton, SkeletonHandoff } from "@/components/ui/skeleton-handoff";
import { MindMapViewer } from "@/components/mind-map/mind-map-viewer";
import { mindMapsApi, type MindMapRecord } from "@/lib/api";

export default function MindMapDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [map, setMap] = useState<MindMapRecord | null>(
    () => mindMapsApi.peekGet(id)?.map ?? null
  );
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const cached = mindMapsApi.peekGet(id)?.map;
    if (cached) setMap(cached);
    mindMapsApi
      .get(id)
      .then(({ map: data }) => setMap(data))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load mind map"));
  }, [id]);

  async function handleDelete() {
    if (!map) return;
    setDeleting(true);
    setError("");
    try {
      await mindMapsApi.delete(map._id);
      setDeleteOpen(false);
      router.push("/mind-maps");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete mind map");
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (error && !map) {
    return (
      <PageShell inset header={<TopBarMini title="Mind map" />}>
        <Link href="/mind-maps" prefetch={false} className="text-sm text-[var(--primary)] hover:underline">
          ← Back to mind maps
        </Link>
        <p className="mt-3 text-sm text-red-400">{error}</p>
      </PageShell>
    );
  }

  if (!map) {
    return (
      <PageShell inset>
        <SkeletonHandoff loading skeleton={<DetailPanelSkeleton />}>
          <div />
        </SkeletonHandoff>
      </PageShell>
    );
  }

  return (
    <PageShell
      scrollBody={false}
      inset
      bodyClassName="min-h-0"
      header={<TopBarMini title={map.title} onDelete={() => setDeleteOpen(true)} />}
    >
      {error ? (
        <div className="mb-2 rounded-xl border border-red-500/25 bg-red-500/8 px-3 py-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : null}
      <MindMapViewer map={map} hideTopActions />
      <ConfirmDialog
        open={deleteOpen}
        title="Delete mind map?"
        description={`Permanently delete "${map.title}"? This action cannot be undone.`}
        confirmLabel="Delete mind map"
        destructive
        confirming={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </PageShell>
  );
}

function TopBarMini({
  title,
  onDelete,
}: {
  title: string;
  onDelete?: () => void;
}) {
  return (
    <div className="flex w-full min-w-0 items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <Link
          href="/mind-maps"
          prefetch={false}
          className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap text-xs font-medium text-muted transition hover:text-foreground sm:min-h-0"
        >
          <ArrowLeft className="mr-1 inline h-3.5 w-3.5" />
          Mind maps
        </Link>
        <span className="shrink-0 text-muted">/</span>
        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
      </div>
      {onDelete ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="mindmap-detail-delete-button"
          aria-label="Delete mind map"
          onClick={onDelete}
          className="min-h-9 shrink-0 px-2.5 text-red-600 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 sm:min-h-8 sm:px-3 dark:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Delete</span>
        </Button>
      ) : null}
    </div>
  );
}
