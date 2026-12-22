"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  FolderOpen,
  GitBranch,
  Layers,
  Megaphone,
  Send,
  Settings2,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { GroupProgressOverview, MiniSparkline } from "@/components/charts/lazy-charts";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { groupsApi, type GroupDetail } from "@/lib/api";
import { buildInviteJoinUrl } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
}) {
  return (
    <GlassCard className="min-h-[88px] justify-center px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
            {label}
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums leading-tight text-foreground">
            {value}
          </p>
        </div>
      </div>
    </GlassCard>
  );
}

function memberInitials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function taskBadge(status: string) {
  if (status === "Done") {
    return "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
  }
  if (status === "In Progress") {
    return "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300";
  }
  return "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted";
}

function taskBadgeLabel(status: string) {
  if (status === "Done") return "Completed";
  return status;
}

function timeAgo(iso: string) {
  if (typeof window === "undefined") return "";
  const d = Date.now() - new Date(iso).getTime();
  const h = Math.floor(d / 3600000);
  if (h < 1) return "Just now";
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function isGroupDetailActive(g: GroupDetail) {
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const since = Date.now() - weekMs;
  if (g.updatedAt && new Date(g.updatedAt).getTime() >= since) return true;
  if (g.tasks.some((t) => t.status !== "Done")) return true;
  if (g.messages.some((m) => new Date(m.createdAt).getTime() >= since)) return true;
  return false;
}

function formatFileSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GroupDashboard({ groupId }: { groupId: string }) {
  const { user } = useAuth();
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [error, setError] = useState("");
  const [chat, setChat] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [announceTitle, setAnnounceTitle] = useState("");
  const [announceBody, setAnnounceBody] = useState("");
  const [plannerTitle, setPlannerTitle] = useState("");
  const [plannerWhen, setPlannerWhen] = useState("");
  const [showAllActivity, setShowAllActivity] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { group: data } = await groupsApi.get(groupId);
    setGroup(data);
    if (data.inviteCode) {
      setInviteUrl(buildInviteJoinUrl(data.inviteCode));
      return;
    }
    try {
      const inv = await groupsApi.invite(groupId);
      setInviteUrl(buildInviteJoinUrl(inv.inviteCode) || inv.inviteUrl);
    } catch {
      setInviteUrl("");
    }
  }, [groupId]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load group"));
  }, [load]);

  const isAdmin = group?.members.find((m) => m.userId === user?.id)?.role === "admin";

  async function sendChat() {
    if (!chat.trim()) return;
    const { messages } = await groupsApi.sendMessage(groupId, chat.trim());
    setGroup((g) => (g ? { ...g, messages } : g));
    setChat("");
  }

  async function copyInvite() {
    const url = inviteUrl || (group?.inviteCode ? buildInviteJoinUrl(group.inviteCode) : "");
    if (!url) {
      setError("Invite link is not ready yet. Refresh the page and try again.");
      return;
    }
    const shareTitle = group?.name ? `Study group: ${group.name}` : "StudyWeb";
    const shareText = group?.name
      ? `Join my study group on StudyWeb: ${group.name}`
      : "Join my study group on StudyWeb";

    try {
      const nav = navigator as Navigator & {
        share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
      };
      if (typeof nav.share === "function") {
        await nav.share({ title: shareTitle, text: shareText, url });
        return;
      }
    } catch {}

    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard");
    }
  }

  if (error) {
    return (
      <p className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    );
  }
  if (!group) return <p className="px-0.5 text-sm text-muted">Loading group…</p>;

  const g = group;
  const groupIsActive = isGroupDetailActive(g);
  const sparkData = [
    Math.max(0, g.stats.progress - 18),
    Math.max(0, g.stats.progress - 12),
    Math.max(0, g.stats.progress - 6),
    g.stats.progress,
    Math.min(100, g.stats.progress + 4),
  ];

  return (
    <div className="mx-auto w-full max-w-[1680px] space-y-5 px-0 pb-3 sm:px-1">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
            <Settings2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-xl font-semibold tracking-tight text-foreground sm:text-2xl md:text-[1.65rem]">
                {g.name}
              </h1>
              {groupIsActive ? (
                <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Active
                </span>
              ) : null}
            </div>
            <p className="mt-1 max-w-3xl break-words text-sm leading-relaxed text-muted">
              {g.description || "Shared workspace for notes, discussions, and exam prep."}
            </p>
          </div>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-2 min-[380px]:flex-row sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            className="h-10 flex-1 px-4 sm:h-9 sm:flex-initial"
            onClick={() => void copyInvite()}
          >
            <Users className="h-4 w-4" />
            {inviteCopied ? "Copied link" : "Invite members"}
          </Button>
          <Button
            size="sm"
            className="h-10 flex-1 px-4 sm:h-9 sm:flex-initial"
            onClick={() => {
              setTaskTitle("");
              setTaskDue("");
              document.getElementById("group-task-panel")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            Create task
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-3.5 xl:grid-cols-12">
        <div className="xl:col-span-2">
          <StatCard label="Members" value={g.stats.members} icon={Users} />
        </div>
        <div className="xl:col-span-2">
          <StatCard label="Files shared" value={g.stats.files} icon={FolderOpen} />
        </div>
        <div className="xl:col-span-2">
          <StatCard label="Tasks done" value={g.stats.tasksDone} icon={CheckCircle2} />
        </div>
        <div className="xl:col-span-2">
          <StatCard label="Quizzes" value={g.stats.quizzes} icon={ClipboardList} />
        </div>
        <GlassCard className="min-h-[92px] justify-center px-4 py-3 min-[360px]:col-span-2 xl:col-span-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
                Group progress
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {g.stats.progress}%
              </p>
            </div>
            <MiniSparkline data={sparkData} />
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--panel-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
              style={{ width: `${Math.min(100, g.stats.progress)}%` }}
            />
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-9">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="glass-panel flex flex-col overflow-hidden rounded-3xl">
              <PanelHeader title="Group chat" subtitle="Discussions & questions" />
              <div className="max-h-[360px] flex-1 space-y-3 overflow-y-auto px-4 py-3 lg:max-h-[420px]">
                {g.messages.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">
                    No messages yet. Start the discussion below.
                  </p>
                ) : (
                  g.messages.map((m, i) => {
                    const self = m.userId === user?.id;
                    return (
                      <div
                        key={`${m.createdAt}-${i}`}
                        className={cn("flex gap-2", self && "flex-row-reverse")}
                      >
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-[10px] font-semibold",
                            self
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground"
                          )}
                        >
                          {memberInitials(m.userName || "?")}
                        </div>
                        <div className={cn("max-w-[85%] min-w-0", self && "text-right")}>
                          <div
                            className={cn(
                              "flex flex-wrap items-center gap-1.5 text-[11px] text-muted",
                              self && "justify-end"
                            )}
                          >
                            <span className="font-semibold text-foreground/90">{m.userName}</span>
                            {m.role === "admin" ? (
                              <span className="rounded border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1.5 py-0.5 text-[10px] text-muted">
                                Admin
                              </span>
                            ) : null}
                            <span className="font-mono">{timeAgo(m.createdAt)}</span>
                          </div>
                          <p
                            className={cn(
                              "mt-1 inline-block break-words [overflow-wrap:anywhere] rounded-2xl px-3 py-2 text-sm leading-relaxed",
                              self
                                ? "bg-[var(--primary)] text-left text-[var(--primary-fg)]"
                                : "border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground"
                            )}
                          >
                            {m.text}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="flex shrink-0 gap-2 border-t border-[var(--panel-divider)] p-3">
                <Input
                  className="h-11 text-base sm:h-10 sm:text-sm"
                  placeholder="Write a message…"
                  value={chat}
                  onChange={(e) => setChat(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void sendChat()}
                />
                <Button
                  size="icon"
                  aria-label="Send message"
                  className="h-11 w-11 shrink-0 sm:h-10 sm:w-10"
                  onClick={() => void sendChat()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </section>

            <section className="glass-panel flex flex-col overflow-hidden rounded-3xl">
              <PanelHeader
                title="Shared notes"
                subtitle="PDF, DOCX, PPT, images"
                action={
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-9 sm:h-8"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload
                    </Button>
                    <input
                      ref={fileRef}
                      type="file"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        void groupsApi.uploadFile(groupId, f).then(({ files }) => {
                          setGroup((prev) =>
                            prev
                              ? { ...prev, files, stats: { ...prev.stats, files: files.length } }
                              : prev
                          );
                        });
                        e.target.value = "";
                      }}
                    />
                  </>
                }
              />
              <ul className="max-h-[360px] divide-y divide-[var(--panel-divider)] overflow-y-auto px-4 py-2 lg:max-h-[420px]">
                {g.files.length === 0 ? (
                  <li className="py-6 text-center text-xs text-muted">
                    No files yet. Share notes with the group.
                  </li>
                ) : (
                  g.files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-3 py-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <a
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline"
                        >
                          {f.name}
                        </a>
                        <p className="truncate text-[11px] text-muted">
                          {f.uploaderName}
                          {f.size ? ` · ${formatFileSize(f.size)}` : ""}
                        </p>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </section>

            <section
              id="group-task-panel"
              className="glass-panel flex flex-col overflow-hidden rounded-3xl"
            >
              <PanelHeader title="Upcoming tasks" subtitle="Assignments & deadlines" />
              <ul className="max-h-[300px] flex-1 divide-y divide-[var(--panel-divider)] overflow-y-auto px-4 py-2 lg:max-h-[340px]">
                {g.tasks.length === 0 ? (
                  <li className="py-6 text-center text-xs text-muted">
                    No tasks yet. Create one below.
                  </li>
                ) : (
                  g.tasks.map((t) => (
                    <li key={t._id} className="flex items-start gap-2.5 py-2.5 sm:gap-3">
                      <button
                        type="button"
                        aria-label={`Toggle ${t.title}`}
                        className="-ml-2 -mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--panel-hover)] sm:ml-0 sm:mt-0 sm:h-7 sm:w-7"
                        onClick={() =>
                          void groupsApi
                            .updateTask(groupId, t._id, {
                              status: t.status === "Done" ? "Pending" : "Done",
                            })
                            .then(({ tasks }) => setGroup((prev) => (prev ? { ...prev, tasks } : prev)))
                        }
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full border-2 transition",
                            t.status === "Done"
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                              : "border-[var(--input-border)] bg-transparent"
                          )}
                        >
                          {t.status === "Done" ? <CheckCircle2 className="h-3 w-3" /> : null}
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              "break-words [overflow-wrap:anywhere] text-sm font-medium text-foreground",
                              t.status === "Done" && "text-muted line-through"
                            )}
                          >
                            {t.title}
                          </p>
                          <span
                            className={cn(
                              "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                              taskBadge(t.status)
                            )}
                          >
                            {taskBadgeLabel(t.status)}
                          </span>
                        </div>
                        {t.dueDate ? (
                          <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-muted">
                            <Clock className="h-3 w-3" />
                            {t.dueDate}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ))
                )}
              </ul>
              <div className="shrink-0 space-y-2 border-t border-[var(--panel-divider)] p-3">
                <Input
                  placeholder="Task title"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Input
                  placeholder="Due date (e.g. Fri 7 PM)"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Button
                  size="sm"
                  className="h-10 w-full sm:h-9"
                  disabled={!taskTitle.trim()}
                  onClick={() =>
                    void groupsApi
                      .createTask(groupId, { title: taskTitle, dueDate: taskDue })
                      .then(({ tasks }) => {
                        setGroup((prev) => (prev ? { ...prev, tasks } : prev));
                        setTaskTitle("");
                        setTaskDue("");
                      })
                  }
                >
                  Add task
                </Button>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-3.5 xl:grid-cols-4">
            {[
              {
                href: `/assistant?group=${groupId}`,
                label: "AI chat on group notes",
                icon: Bot,
                btn: "Start chat",
              },
              {
                href: `/quizzes?group=${groupId}`,
                label: "Group quiz",
                icon: ClipboardList,
                btn: "Start quiz",
              },
              {
                href: `/flashcards?group=${groupId}`,
                label: "Flashcards",
                icon: Layers,
                btn: "Open decks",
              },
              {
                href: `/mind-maps?group=${groupId}`,
                label: "Mind maps",
                icon: GitBranch,
                btn: "View maps",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="glass-panel glass-interactive flex min-h-[136px] flex-col rounded-3xl p-4 sm:h-[156px]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground">
                  <item.icon className="h-5 w-5" />
                </div>
                <p className="mt-3 line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                  {item.label}
                </p>
                <span className="mt-auto inline-flex items-center justify-between text-xs font-medium text-muted">
                  <span>{item.btn}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <GlassCard className="p-4 sm:p-5 lg:col-span-7">
              <p className="text-sm font-semibold text-foreground">Group study planner</p>
              <p className="text-xs text-muted">Scheduled sessions &amp; review blocks</p>
              <ul className="mt-4 divide-y divide-[var(--panel-divider)]">
                {g.plannerItems.length === 0 ? (
                  <li className="py-3 text-xs text-muted">Add upcoming study sessions below.</li>
                ) : (
                  g.plannerItems.slice(0, 6).map((p, i) => (
                    <li
                      key={i}
                      className="flex flex-wrap items-center gap-2 py-2.5 text-sm first:pt-0 last:pb-0"
                    >
                      <CalendarDays className="h-4 w-4 shrink-0 text-muted" />
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {p.scheduledAt || "TBD"}
                      </span>
                      <span className="break-words text-muted">— {p.title}</span>
                    </li>
                  ))
                )}
              </ul>
              <div className="mt-4 flex flex-col gap-2 border-t border-[var(--panel-divider)] pt-4 sm:flex-row">
                <Input
                  placeholder="Session title"
                  value={plannerTitle}
                  onChange={(e) => setPlannerTitle(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Input
                  placeholder="When"
                  value={plannerWhen}
                  onChange={(e) => setPlannerWhen(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Button
                  size="sm"
                  className="h-10 w-full shrink-0 sm:h-9 sm:w-auto sm:px-6"
                  disabled={!plannerTitle.trim()}
                  onClick={() =>
                    void groupsApi
                      .addPlannerItem(groupId, { title: plannerTitle, scheduledAt: plannerWhen })
                      .then(({ plannerItems }) => {
                        setGroup((prev) => (prev ? { ...prev, plannerItems } : prev));
                        setPlannerTitle("");
                        setPlannerWhen("");
                      })
                  }
                >
                  Add
                </Button>
              </div>
            </GlassCard>

            <GlassCard className="p-4 sm:p-5 lg:col-span-5">
              <p className="text-sm font-semibold text-foreground">Group progress overview</p>
              <p className="text-xs text-muted">Tasks, quizzes, notes &amp; members</p>
              <div className="mt-3">
                <GroupProgressOverview
                  progress={g.stats.progress}
                  tasksDone={g.stats.tasksDone}
                  tasksTotal={g.stats.tasksTotal}
                  quizzes={g.stats.quizzes}
                  files={g.stats.files}
                  members={g.stats.members}
                />
              </div>
            </GlassCard>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 xl:col-span-3">
          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                Members ({g.stats.members})
              </p>
              {isAdmin ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 text-xs sm:h-7"
                  onClick={() => void copyInvite()}
                >
                  Invite
                </Button>
              ) : null}
            </div>
            <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
              {g.members.map((m) => (
                <li key={m.userId} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-xs font-semibold text-foreground">
                    {memberInitials(m.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{m.name}</p>
                    <p className="text-[11px] capitalize text-muted">
                      {m.role === "admin" ? "Group admin" : m.role}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </GlassCard>

          <GlassCard className="p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-muted" />
              <p className="text-sm font-semibold text-foreground">Announcements</p>
            </div>
            <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
              {g.announcements.length === 0 ? (
                <li className="py-2 text-xs text-muted">No announcements yet.</li>
              ) : (
                g.announcements.slice(0, 3).map((a, i) => (
                  <li key={i} className="py-3 first:pt-0 last:pb-0">
                    <p className="break-words text-sm font-semibold text-foreground">{a.title}</p>
                    <p className="mt-1 break-words text-xs leading-relaxed text-muted">{a.body}</p>
                    <p className="mt-1.5 font-mono text-[10px] text-muted">
                      {a.authorName} · {timeAgo(a.createdAt)}
                    </p>
                  </li>
                ))
              )}
            </ul>
            {isAdmin ? (
              <div className="mt-3 space-y-2 border-t border-[var(--panel-divider)] pt-3">
                <Input
                  placeholder="Title"
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Textarea
                  placeholder="Message"
                  value={announceBody}
                  onChange={(e) => setAnnounceBody(e.target.value)}
                  className="text-base sm:text-sm"
                />
                <Button
                  size="sm"
                  className="h-10 w-full sm:h-9"
                  disabled={!announceTitle.trim()}
                  onClick={() =>
                    void groupsApi
                      .addAnnouncement(groupId, { title: announceTitle, body: announceBody })
                      .then(({ announcements }) => {
                        setGroup((prev) => (prev ? { ...prev, announcements } : prev));
                        setAnnounceTitle("");
                        setAnnounceBody("");
                      })
                  }
                >
                  Post announcement
                </Button>
              </div>
            ) : null}
          </GlassCard>

          <GlassCard className="min-h-[220px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">Activity feed</p>
              {g.activities.length > 5 ? (
                <button
                  type="button"
                  onClick={() => setShowAllActivity((v) => !v)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8"
                  aria-label={showAllActivity ? "Show less activity" : "View all activity"}
                  title={showAllActivity ? "Show less" : "View all activity"}
                >
                  <ArrowUpRight className={cn("h-4 w-4 transition", showAllActivity && "rotate-90")} />
                </button>
              ) : null}
            </div>
            <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
              {g.activities.length === 0 ? (
                <li className="py-2 text-xs text-muted">No recent activity.</li>
              ) : (
                (showAllActivity ? g.activities : g.activities.slice(0, 5)).map((a, i) => (
                  <li key={i} className="py-2.5 text-xs first:pt-0 last:pb-0">
                    <p className="break-words">
                      <span className="font-semibold text-foreground">{a.userName}</span>{" "}
                      <span className="text-muted">{a.action}</span>
                    </p>
                    <p className="mt-0.5 break-words text-foreground/80">{a.subject}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {timeAgo(a.createdAt)}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </GlassCard>
        </aside>
      </div>
    </div>
  );
}
