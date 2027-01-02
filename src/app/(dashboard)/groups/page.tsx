"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, KeyRound, Loader2, Plus, Users } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GroupListSection } from "@/components/groups/group-list-card";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { groupsApi, type StudyGroupRecord } from "@/lib/api";

type GroupFilter = "all" | "active" | "quiet";

function sortGroups(groups: StudyGroupRecord[]) {
  return [...groups].sort((a, b) => {
    const aLive = a.sessionStatus === "running" || (a.onlineCount ?? 0) > 0 ? 1 : 0;
    const bLive = b.sessionStatus === "running" || (b.onlineCount ?? 0) > 0 ? 1 : 0;
    if (bLive !== aLive) return bLive - aLive;
    const aActive = a.isActive ? 1 : 0;
    const bActive = b.isActive ? 1 : 0;
    if (bActive !== aActive) return bActive - aActive;
    const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return bTime - aTime;
  });
}

function GroupsSkeleton() {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-36 animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]"
        />
      ))}
    </div>
  );
}

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<StudyGroupRecord[]>(() => {
    const cached = groupsApi.peekList();
    return cached?.groups ? sortGroups(cached.groups) : [];
  });
  const [loadingList, setLoadingList] = useState(() => !groupsApi.peekList());
  const [filter, setFilter] = useState<GroupFilter>("all");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const [inviteCode, setInviteCode] = useState("");
  const [joiningCode, setJoiningCode] = useState(false);

  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<StudyGroupRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { groups: data } = await groupsApi.list();
      setGroups(sortGroups(data));
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const joinCode = new URLSearchParams(window.location.search).get("join");
      if (joinCode && joinCode.trim()) {
        router.replace(`/groups/join?code=${encodeURIComponent(joinCode.trim())}`);
        return;
      }
    }
    load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load groups"));
  }, [load, router]);

  const activeGroups = useMemo(() => groups.filter((g) => g.isActive), [groups]);
  const otherGroups = useMemo(() => groups.filter((g) => !g.isActive), [groups]);

  async function createGroup() {
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");
    try {
      const { group } = await groupsApi.create({
        name: name.trim(),
        description: desc.trim(),
      });
      router.push(`/groups/${group._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
      setCreating(false);
    }
  }

  async function joinViaCode() {
    const clean = inviteCode.trim().toUpperCase();
    if (!clean || joiningCode) return;
    setJoiningCode(true);
    setError("");
    try {
      const { group } = await groupsApi.join(clean);
      router.push(`/groups/${group._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid invite code");
      setJoiningCode(false);
    }
  }

  async function confirmRemoveGroup() {
    if (!confirmDeleteTarget) return;
    const target = confirmDeleteTarget;
    setDeletingId(target._id);
    setError("");
    try {
      await groupsApi.delete(target._id);
      setGroups((prev) => prev.filter((g) => g._id !== target._id));
      setConfirmDeleteTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove group");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Study Groups"
          subtitle="Live study rooms, synchronized focus timers, and cohort quiz challenges"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-5 pb-3 sm:pb-2">
        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setError("");
                setLoadingList(true);
                void load().catch((e) =>
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Could not load study groups",
                  ),
                );
              }}
            >
              Retry
            </Button>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-12">
          <GlassCard className="p-4 sm:p-5 lg:col-span-8">
            <div className="mb-4 flex items-center gap-3 border-b border-[var(--panel-divider)] pb-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                <Plus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">
                  Start a live study room
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Create a room for shared focus sprints, quiz challenges, and notes.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Group name
                </label>
                <Input
                  data-testid="create-group-name-input"
                  placeholder="e.g. Organic Chemistry Midterm Cohort"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void createGroup()}
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Description (optional)
                </label>
                <Textarea
                  data-testid="create-group-desc-input"
                  className="min-h-[68px] text-base sm:text-sm"
                  placeholder="Topics, exam dates, or weekly sprint schedule"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-3.5 flex justify-end">
              <Button
                data-testid="create-group-submit-btn"
                onClick={() => void createGroup()}
                disabled={creating || !name.trim()}
                className="h-11 w-full sm:h-10 sm:w-auto"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create group"
                )}
              </Button>
            </div>
          </GlassCard>

          <GlassCard className="justify-between p-4 sm:p-5 lg:col-span-4">
            <div>
              <div className="flex items-center gap-3 border-b border-[var(--panel-divider)] pb-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-foreground">
                    Join with invite code
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Enter a classmate&apos;s room code to jump straight in.
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Invite code
                </label>
                <Input
                  data-testid="join-group-code-input"
                  className="font-mono text-base uppercase tracking-widest sm:text-sm"
                  placeholder="E.G. A9B2C3D4"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && void joinViaCode()}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              data-testid="join-group-code-btn"
              disabled={joiningCode || !inviteCode.trim()}
              onClick={() => void joinViaCode()}
              className="mt-4 h-11 w-full sm:h-10"
            >
              {joiningCode ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Joining…
                </>
              ) : (
                <>
                  Join study room
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </GlassCard>
        </div>

        {loadingList && groups.length === 0 ? (
          <GroupsSkeleton />
        ) : groups.length === 0 ? (
          <GlassCard className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              No study groups yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Create your first live room above or paste an invite code from a classmate.
            </p>
          </GlassCard>
        ) : (
          <div className="space-y-5">
            <SlidingTabs<GroupFilter>
              layoutId="groups-filter-pill"
              value={filter}
              onChange={setFilter}
              size="sm"
              ariaLabel="Filter study groups"
              items={[
                { value: "all", label: "All groups", count: groups.length },
                { value: "active", label: "Active", count: activeGroups.length },
                { value: "quiet", label: "Quiet", count: otherGroups.length },
              ]}
            />

            {filter !== "quiet" ? (
              <GroupListSection
                title="Active rooms"
                subtitle="Live sprints, online peers, challenges, or open tasks"
                groups={activeGroups}
                onDelete={(g) => setConfirmDeleteTarget(g)}
                deletingId={deletingId}
                emptyMessage="No active rooms right now. Open a group or start a sprint to bring it here."
              />
            ) : null}

            {filter !== "active" && otherGroups.length > 0 ? (
              <GroupListSection
                title="Quiet rooms"
                subtitle="Open any room to start a focus sprint or launch a quiz challenge"
                groups={otherGroups}
                onDelete={(g) => setConfirmDeleteTarget(g)}
                deletingId={deletingId}
              />
            ) : filter === "quiet" ? (
              <GroupListSection
                title="Quiet rooms"
                groups={otherGroups}
                onDelete={(g) => setConfirmDeleteTarget(g)}
                deletingId={deletingId}
                emptyMessage="All of your rooms are currently active."
              />
            ) : null}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteTarget)}
        title={
          confirmDeleteTarget?.role === "admin"
            ? `Delete "${confirmDeleteTarget.name}"?`
            : `Leave "${confirmDeleteTarget?.name || "study group"}"?`
        }
        description={
          confirmDeleteTarget?.role === "admin"
            ? "This permanently deletes the study group, shared notes, tasks, and challenge leaderboards."
            : "You will leave this study group and stop receiving its live updates."
        }
        confirmLabel={
          confirmDeleteTarget?.role === "admin" ? "Delete group" : "Leave group"
        }
        confirming={Boolean(deletingId)}
        onCancel={() => setConfirmDeleteTarget(null)}
        onConfirm={confirmRemoveGroup}
      />
    </PageShell>
  );
}
