"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Plus, Users } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GroupListSection } from "@/components/groups/group-list-card";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { groupsApi, type StudyGroupRecord } from "@/lib/api";

type GroupFilter = "all" | "active" | "quiet";

function sortGroups(groups: StudyGroupRecord[]) {
  return [...groups].sort((a, b) => {
    const aActive = a.isActive ? 1 : 0;
    const bActive = b.isActive ? 1 : 0;
    if (bActive !== aActive) return bActive - aActive;
    const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return bTime - aTime;
  });
}

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<StudyGroupRecord[]>([]);
  const [filter, setFilter] = useState<GroupFilter>("all");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { groups: data } = await groupsApi.list();
    setGroups(sortGroups(data));
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load groups"));
  }, [load]);

  const activeGroups = useMemo(() => groups.filter((g) => g.isActive), [groups]);
  const otherGroups = useMemo(() => groups.filter((g) => !g.isActive), [groups]);

  async function createGroup() {
    if (!name.trim()) return;
    setCreating(true);
    setError("");
    try {
      const { group } = await groupsApi.create({ name: name.trim(), description: desc.trim() });
      router.push(`/groups/${group._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setCreating(false);
    }
  }

  async function removeGroup(group: StudyGroupRecord) {
    setDeletingId(group._id);
    setError("");
    try {
      await groupsApi.delete(group._id);
      setGroups((prev) => prev.filter((g) => g._id !== group._id));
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
          subtitle="Shared notes, collaborative tasks, and peer accountability"
        />
      }
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-5 pb-3 sm:pb-2">
        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        {/* Groups Studio Header Stats */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Total groups
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {groups.length}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {groups.length === 1 ? "group" : "groups"}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-600">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {activeGroups.length} active · {otherGroups.length} quiet
            </p>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Active groups
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {activeGroups.length}
                  </span>
                  <span className="text-sm font-medium text-muted">discussing now</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-600">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Quiet groups
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {otherGroups.length}
                  </span>
                  <span className="text-sm font-medium text-muted">resume anytime</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/12 text-amber-600">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Shared materials
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                    {groups.reduce((sum, g) => sum + (g.materialCount ?? 0), 0)}
                  </span>
                  <span className="text-sm font-medium text-muted">across groups</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/12 text-blue-600">
                <FileText className="h-5 w-5" />
              </div>
            </div>
          </GlassCard>
        </div>

        <GlassCard className="p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 border-b border-[var(--panel-divider)] pb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
              <Plus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">Start a study group</h2>
              <p className="mt-0.5 text-xs text-muted">
                Give your workspace a name and a short focus summary for classmates.
              </p>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-muted">Group name</label>
              <Input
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
                className="min-h-[72px] text-base sm:text-sm"
                placeholder="Topics, exam dates, or weekly cadence"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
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

        {groups.length === 0 ? (
          <GlassCard className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">No study groups yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Create your first group above to share notes, tasks, and quizzes with classmates.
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
                title="Active groups"
                subtitle="Recent discussions, shared files, or open tasks in the last 7 days"
                groups={activeGroups}
                onDelete={(g) => void removeGroup(g)}
                deletingId={deletingId}
                emptyMessage="No active groups right now. Open a group or add tasks to bring it here."
              />
            ) : null}

            {filter !== "active" && otherGroups.length > 0 ? (
              <GroupListSection
                title="Quiet groups"
                subtitle="Open any group to pick up where you left off"
                groups={otherGroups}
                onDelete={(g) => void removeGroup(g)}
                deletingId={deletingId}
              />
            ) : filter === "quiet" ? (
              <GroupListSection
                title="Quiet groups"
                groups={otherGroups}
                onDelete={(g) => void removeGroup(g)}
                deletingId={deletingId}
                emptyMessage="All of your groups are currently active."
              />
            ) : null}
          </div>
        )}
      </div>
    </PageShell>
  );
}
