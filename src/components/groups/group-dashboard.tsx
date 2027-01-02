"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  LogOut,
  Megaphone,
  MoreHorizontal,
  Plus,
  Send,
  Trash2,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { MobileActionSheet, type MobileActionSheetItem } from "@/components/ui/mobile-action-sheet";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  LiveRoomFocusBar,
  type StreamConnectionState,
} from "@/components/groups/live-room-focus-bar";
import { RoomPresenceBar } from "@/components/groups/room-presence-bar";
import { GroupChallengesPanel } from "@/components/groups/group-challenges-panel";

const ChallengeLauncherModal = dynamic(
  () =>
    import("@/components/groups/challenge-launcher-modal").then(
      (m) => m.ChallengeLauncherModal
    ),
  { ssr: false }
);
import {
  groupsApi,
  type GroupDetail,
  type GroupLiveSessionMode,
  type GroupPresenceStatus,
  type GroupQuizChallenge,
  type GroupSessionAction,
} from "@/lib/api";
import { buildInviteJoinUrl } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

type RoomTab = "challenges" | "tasks" | "notes";
type MobileRoomPane = "study" | "chat";

function memberInitials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function timeAgo(iso: string) {
  if (typeof window === "undefined") return "";
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function formatFileSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function RoomSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1680px] space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]" />
      <div className="h-20 animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="h-[460px] animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] xl:col-span-8" />
        <div className="h-[460px] animate-pulse rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] xl:col-span-4" />
      </div>
    </div>
  );
}

export function GroupDashboard({ groupId }: { groupId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const [group, setGroup] = useState<GroupDetail | null>(() => {
    const cached = groupsApi.peekGet(groupId);
    return cached?.group ?? null;
  });
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [streamStatus, setStreamStatus] = useState<StreamConnectionState>("connecting");
  const [activeTab, setActiveTab] = useState<RoomTab>("challenges");
  const [mobileRoomPane, setMobileRoomPane] = useState<MobileRoomPane>("study");
  const [roomActionSheetOpen, setRoomActionSheetOpen] = useState(false);
  const [error, setError] = useState("");

  const [chat, setChat] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [plannerTitle, setPlannerTitle] = useState("");
  const [plannerWhen, setPlannerWhen] = useState("");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [sharingNote, setSharingNote] = useState(false);
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [announceTitle, setAnnounceTitle] = useState("");
  const [announceBody, setAnnounceBody] = useState("");
  const [showAllActivity, setShowAllActivity] = useState(false);

  const [pendingSessionAction, setPendingSessionAction] = useState<string | null>(null);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [deleteChallengeTarget, setDeleteChallengeTarget] =
    useState<GroupQuizChallenge | null>(null);
  const [deletingChallengeId, setDeletingChallengeId] = useState<string | null>(null);
  const [confirmGroupDeleteOpen, setConfirmGroupDeleteOpen] = useState(false);
  const [deletingGroup, setDeletingGroup] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const currentPresenceRef = useRef<GroupPresenceStatus>("online");

  const syncServerClock = useCallback((serverNow?: number) => {
    if (typeof serverNow === "number" && Number.isFinite(serverNow)) {
      setClockOffsetMs(serverNow - Date.now());
    }
  }, []);

  const load = useCallback(async () => {
    const { group: data } = await groupsApi.get(groupId);
    setGroup(data);
    syncServerClock(data.serverNow);
    if (data.inviteCode) {
      setInviteUrl(buildInviteJoinUrl(data.inviteCode));
    }
    if (user?.id) {
      const myEntry = data.presence.find((p) => p.userId === user.id);
      const inRunningSprint =
        data.liveSession.status === "running" &&
        data.liveSession.participantIds.includes(user.id);
      const desiredStatus: GroupPresenceStatus = inRunningSprint
        ? data.liveSession.mode === "break"
          ? "break"
          : "studying"
        : myEntry?.status === "in_quiz"
          ? "online"
          : myEntry?.status || "online";
      currentPresenceRef.current = desiredStatus;
      if (!myEntry || myEntry.status !== desiredStatus) {
        void groupsApi
          .heartbeatPresence(groupId, desiredStatus, "heartbeat")
          .then(({ presence, serverNow }) => {
            syncServerClock(serverNow);
            setGroup((prev) => (prev ? { ...prev, presence } : prev));
          })
          .catch(() => {});
      }
    }
  }, [groupId, syncServerClock, user]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load study room")
    );
  }, [load]);

  // Real-time SSE stream + periodic presence heartbeat + visibility/exit cleanup
  useEffect(() => {
    if (typeof window === "undefined") return;
    let source: EventSource | null = null;
    try {
      source = new EventSource(groupsApi.streamUrl(groupId));
      source.onopen = () => {
        setStreamStatus("live");
      };
      source.onmessage = (ev) => {
        try {
          const event = JSON.parse(ev.data) as {
            type: string;
            serverNow?: number;
            presence?: GroupDetail["presence"];
            liveSession?: GroupDetail["liveSession"];
            messages?: GroupDetail["messages"];
            tasks?: GroupDetail["tasks"];
            files?: GroupDetail["files"];
            plannerItems?: GroupDetail["plannerItems"];
            announcements?: GroupDetail["announcements"];
            challenge?: GroupQuizChallenge;
            challengeId?: string;
            submissions?: GroupQuizChallenge["submissions"];
          };
          syncServerClock(event.serverNow);
          setStreamStatus("live");

          if (event.type === "presence:updated" && event.presence) {
            setGroup((prev) => (prev ? { ...prev, presence: event.presence! } : prev));
          } else if (event.type === "session:updated" && event.liveSession) {
            setGroup((prev) =>
              prev ? { ...prev, liveSession: event.liveSession! } : prev
            );
          } else if (event.type === "chat:message" && event.messages) {
            setGroup((prev) => (prev ? { ...prev, messages: event.messages! } : prev));
          } else if (event.type === "tasks:updated" && event.tasks) {
            const tasksDone = event.tasks.filter((t) => t.status === "Done").length;
            setGroup((prev) =>
              prev
                ? {
                    ...prev,
                    tasks: event.tasks!,
                    stats: {
                      ...prev.stats,
                      tasksDone,
                      tasksTotal: event.tasks!.length,
                    },
                  }
                : prev
            );
          } else if (event.type === "files:updated" && event.files) {
            setGroup((prev) =>
              prev
                ? {
                    ...prev,
                    files: event.files!,
                    stats: { ...prev.stats, files: event.files!.length },
                  }
                : prev
            );
          } else if (event.type === "planner:updated" && event.plannerItems) {
            setGroup((prev) =>
              prev ? { ...prev, plannerItems: event.plannerItems! } : prev
            );
          } else if (event.type === "announcements:updated" && event.announcements) {
            setGroup((prev) =>
              prev ? { ...prev, announcements: event.announcements! } : prev
            );
          } else if (event.type === "challenge:created" && event.challenge) {
            setGroup((prev) => {
              if (!prev) return prev;
              const filtered = prev.challenges.filter(
                (c) => c.id !== event.challenge!.id
              );
              const nextChallenges = [event.challenge!, ...filtered];
              return {
                ...prev,
                challenges: nextChallenges,
                stats: {
                  ...prev.stats,
                  activeChallenges: nextChallenges.length,
                },
              };
            });
          } else if (
            event.type === "challenge:submitted" &&
            event.challengeId &&
            event.submissions
          ) {
            setGroup((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                challenges: prev.challenges.map((c) =>
                  c.id === event.challengeId
                    ? { ...c, submissions: event.submissions! }
                    : c
                ),
              };
            });
          } else if (event.type === "challenge:deleted" && event.challengeId) {
            setGroup((prev) => {
              if (!prev) return prev;
              const nextChallenges = prev.challenges.filter(
                (c) => c.id !== event.challengeId
              );
              return {
                ...prev,
                challenges: nextChallenges,
                stats: {
                  ...prev.stats,
                  activeChallenges: nextChallenges.length,
                },
              };
            });
          }
        } catch {
          // Ignore malformed SSE frame
        }
      };
      source.onerror = () => {
        setStreamStatus("reconnecting");
      };
    } catch {
      setStreamStatus("reconnecting");
    }

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void groupsApi
          .heartbeatPresence(groupId, currentPresenceRef.current, "heartbeat")
          .then(({ presence, serverNow }) => {
            syncServerClock(serverNow);
            setGroup((prev) => (prev ? { ...prev, presence } : prev));
          })
          .catch(() => {});
      }
    }, 25_000);

    // Fallback full-room resync when single-node SSE disconnects (e.g. multi-worker or edge timeout)
    const fallbackSyncTimer = window.setInterval(() => {
      const sseOpen =
        typeof EventSource !== "undefined" &&
        source?.readyState === EventSource.OPEN;
      if (document.visibilityState === "visible" && !sseOpen) {
        void loadRef.current().catch(() => {});
      }
    }, 8_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadRef.current().catch(() => {});
      }
    };
    const onFocus = () => {
      void loadRef.current().catch(() => {});
    };
    const onPageHide = () => {
      void groupsApi
        .heartbeatPresence(groupId, "online", "leave")
        .catch(() => {});
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.clearInterval(fallbackSyncTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      if (source) source.close();
      void groupsApi
        .heartbeatPresence(groupId, "online", "leave")
        .catch(() => {});
    };
  }, [groupId, syncServerClock]);

  const isAdmin = Boolean(
    group &&
      user?.id &&
      (group.createdBy === user.id ||
        group.members.some((m) => m.userId === user.id && m.role === "admin"))
  );

  async function handleSessionAction(
    action: GroupSessionAction,
    opts?: { mode?: GroupLiveSessionMode; durationMinutes?: number }
  ) {
    setPendingSessionAction(action);
    setError("");
    try {
      const { liveSession, presence, serverNow } = await groupsApi.updateLiveSession(
        groupId,
        {
          action,
          mode: opts?.mode,
          durationMinutes: opts?.durationMinutes,
        }
      );
      syncServerClock(serverNow);
      if (user?.id) {
        const activeInSprint =
          liveSession.status === "running" &&
          liveSession.participantIds.includes(user.id);
        currentPresenceRef.current = activeInSprint
          ? liveSession.mode === "break"
            ? "break"
            : "studying"
          : "online";
      }
      setGroup((prev) => (prev ? { ...prev, liveSession, presence } : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update room timer");
    } finally {
      setPendingSessionAction(null);
    }
  }

  async function sendChat() {
    if (!chat.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      const { messages } = await groupsApi.sendMessage(groupId, chat.trim());
      setGroup((g) => (g ? { ...g, messages } : g));
      setChat("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send message");
    } finally {
      setSendingChat(false);
    }
  }

  async function copyInvite() {
    const url =
      inviteUrl || (group?.inviteCode ? buildInviteJoinUrl(group.inviteCode) : "");
    if (!url) {
      setError("Invite link is not ready yet. Refresh the page and try again.");
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard");
    }
  }

  async function handleShareNote() {
    if (!noteTitle.trim() || !noteContent.trim() || sharingNote) return;
    setSharingNote(true);
    setError("");
    try {
      const { files } = await groupsApi.shareTextNote(groupId, {
        name: noteTitle.trim(),
        content: noteContent.trim(),
      });
      setGroup((prev) =>
        prev
          ? { ...prev, files, stats: { ...prev.stats, files: files.length } }
          : prev
      );
      setNoteTitle("");
      setNoteContent("");
      setShowNoteComposer(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not share note");
    } finally {
      setSharingNote(false);
    }
  }

  async function handleToggleTask(taskId: string, currentStatus: string) {
    const nextStatus = currentStatus === "Done" ? "Pending" : "Done";
    setGroup((prev) => {
      if (!prev) return prev;
      const nextTasks = prev.tasks.map((t) =>
        t._id === taskId ? { ...t, status: nextStatus as "Pending" | "Done" } : t
      );
      const tasksDone = nextTasks.filter((t) => t.status === "Done").length;
      return {
        ...prev,
        tasks: nextTasks,
        stats: { ...prev.stats, tasksDone, tasksTotal: nextTasks.length },
      };
    });
    try {
      const { tasks } = await groupsApi.updateTask(groupId, taskId, {
        status: nextStatus,
      });
      setGroup((prev) => {
        if (!prev) return prev;
        const tasksDone = tasks.filter((t) => t.status === "Done").length;
        return {
          ...prev,
          tasks,
          stats: { ...prev.stats, tasksDone, tasksTotal: tasks.length },
        };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update task");
      void load();
    }
  }

  async function handleConfirmDeleteChallenge() {
    if (!deleteChallengeTarget) return;
    setDeletingChallengeId(deleteChallengeTarget.id);
    try {
      const { challenges } = await groupsApi.deleteChallenge(
        groupId,
        deleteChallengeTarget.id
      );
      setGroup((prev) =>
        prev
          ? {
              ...prev,
              challenges,
              stats: { ...prev.stats, activeChallenges: challenges.length },
            }
          : prev
      );
      setDeleteChallengeTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove challenge");
    } finally {
      setDeletingChallengeId(null);
    }
  }

  async function handleConfirmDeleteOrLeaveGroup() {
    setDeletingGroup(true);
    try {
      await groupsApi.delete(groupId);
      setConfirmGroupDeleteOpen(false);
      router.push("/groups");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update group membership");
      setDeletingGroup(false);
    }
  }

  if (error && !group) {
    return (
      <p className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    );
  }
  if (!group && error) {
    return (
      <div className="mx-auto w-full max-w-[1680px] space-y-4 px-0 pb-6 sm:px-1">
        <GlassCard className="p-6 text-center">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setError("");
                void load().catch((e) =>
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Could not load study group",
                  ),
                );
              }}
            >
              Retry
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/groups" prefetch={false}>
                Back to Study Groups
              </Link>
            </Button>
          </div>
        </GlassCard>
      </div>
    );
  }
  if (!group) return <RoomSkeleton />;

  const g = group;
  const openTasksCount = g.tasks.filter((t) => t.status !== "Done").length;

  return (
    <div className="mx-auto w-full max-w-[1680px] space-y-4 px-0 pb-6 sm:px-1">
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
          <span>{error}</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setError("");
              void load().catch((e) =>
                setError(
                  e instanceof Error ? e.message : "Could not refresh group",
                ),
              );
            }}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {g.name}
            </h1>
            <span className="text-xs font-medium text-muted">
              {g.isActive ? "Active" : "Quiet"} ·{" "}
              <span className="font-mono tabular-nums">{g.presence.length}</span> online ·{" "}
              <span className="font-mono tabular-nums">{g.stats.members}</span> member
              {g.stats.members === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
            {g.description || "Shared study room for live focus sprints, quiz challenges, and notes."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="copy-invite-btn"
            className="hidden h-9 px-3.5 sm:inline-flex"
            onClick={() => void copyInvite()}
          >
            <Users className="h-3.5 w-3.5" />
            {inviteCopied ? "Copied link" : "Invite link"}
          </Button>
          <Button
            type="button"
            size="sm"
            data-testid="launch-challenge-btn"
            className="h-11 flex-1 px-4 sm:h-9 sm:flex-none"
            onClick={() => setLauncherOpen(true)}
          >
            <Trophy className="h-3.5 w-3.5" />
            Launch challenge
          </Button>
          <button
            type="button"
            aria-label="Room actions"
            data-testid="group-room-actions-trigger"
            onClick={() => setRoomActionSheetOpen(true)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground transition hover:bg-[var(--panel-hover)] sm:hidden"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="group-leave-delete-btn"
            className="hidden h-9 px-3 text-red-600 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 sm:inline-flex"
            onClick={() => setConfirmGroupDeleteOpen(true)}
            aria-label={isAdmin ? "Delete group" : "Leave group"}
          >
            {isAdmin ? <Trash2 className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
            <span>{isAdmin ? "Delete" : "Leave"}</span>
          </Button>
        </div>
      </header>

      <div className="space-y-2.5">
        <LiveRoomFocusBar
          session={g.liveSession}
          clockOffsetMs={clockOffsetMs}
          streamStatus={streamStatus}
          currentUserId={user?.id}
          members={g.members}
          pendingAction={pendingSessionAction}
          onAction={(action, opts) => void handleSessionAction(action, opts)}
        />
        <RoomPresenceBar
          presence={g.presence}
          currentUserId={user?.id}
          streamStatus={streamStatus}
        />
      </div>

      {/* < 1024px Room Switcher: Study & Quests vs Chat & Members */}
      <div className="lg:hidden">
        <SlidingTabs<MobileRoomPane>
          layoutId="group-room-mobile-pane"
          value={mobileRoomPane}
          onChange={setMobileRoomPane}
          size="sm"
          ariaLabel="Group room view"
          className="w-full [&>button]:flex-1"
          items={[
            { value: "study", label: "Study & Quests", testId: "group-mobile-pane-study" },
            {
              value: "chat",
              label: "Chat & Members",
              count: g.messages.length,
              testId: "group-mobile-pane-chat",
            },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          data-testid="group-study-pane"
          className={cn(
            "min-w-0 flex-col gap-4 lg:col-span-7 xl:col-span-8",
            mobileRoomPane === "chat" ? "hidden lg:flex" : "flex"
          )}
        >
          <section className="glass-panel overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--panel-divider)] px-4 py-3">
              <SlidingTabs<RoomTab>
                layoutId="group-room-primary-tabs"
                value={activeTab}
                onChange={setActiveTab}
                size="sm"
                ariaLabel="Study room sections"
                items={[
                  {
                    value: "challenges",
                    label: "Challenges",
                    count: g.challenges.length,
                  },
                  {
                    value: "tasks",
                    label: "Tasks & Schedule",
                    count: openTasksCount + g.plannerItems.length,
                  },
                  {
                    value: "notes",
                    label: "Shared Notes",
                    count: g.files.length,
                  },
                ]}
              />

              {activeTab === "challenges" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setLauncherOpen(true)}
                  className="h-11 text-xs sm:h-8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Challenge
                </Button>
              ) : activeTab === "notes" ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="toggle-share-note-btn"
                    onClick={() => setShowNoteComposer((v) => !v)}
                    className="h-11 text-xs sm:h-8"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Write Note
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploadingFile}
                    onClick={() => fileRef.current?.click()}
                    className="h-11 text-xs sm:h-8"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingFile ? "Uploading…" : "Upload File"}
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.md,.txt,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      if (f.size > 1_500_000) {
                        setError(
                          "Group file uploads are limited to 1.5 MB. Paste key excerpts as a quick Markdown note."
                        );
                        return;
                      }
                      setUploadingFile(true);
                      setError("");
                      void groupsApi
                        .uploadFile(groupId, f)
                        .then(({ files }) => {
                          setGroup((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  files,
                                  stats: { ...prev.stats, files: files.length },
                                }
                              : prev
                          );
                        })
                        .catch((err) =>
                          setError(
                            err instanceof Error ? err.message : "Could not upload file"
                          )
                        )
                        .finally(() => setUploadingFile(false));
                    }}
                  />
                </div>
              ) : null}
            </div>

            {activeTab === "challenges" ? (
              <GroupChallengesPanel
                groupId={groupId}
                challenges={g.challenges}
                currentUserId={user?.id}
                isAdmin={isAdmin}
                deletingChallengeId={deletingChallengeId}
                onLaunchChallenge={() => setLauncherOpen(true)}
                onRequestDeleteChallenge={(c) => setDeleteChallengeTarget(c)}
              />
            ) : null}

            {activeTab === "tasks" ? (
              <div className="grid divide-y divide-[var(--panel-divider)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                <div className="flex flex-col p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">Shared Tasks</p>
                    <span className="font-mono text-xs tabular-nums text-muted">
                      {g.stats.tasksDone}/{g.stats.tasksTotal} done
                    </span>
                  </div>
                  <ul className="mt-3 max-h-[320px] flex-1 divide-y divide-[var(--panel-divider)] overflow-y-auto">
                    {g.tasks.length === 0 ? (
                      <li className="py-6 text-center text-xs text-muted">
                        No shared tasks yet. Add the next milestone below.
                      </li>
                    ) : (
                      g.tasks.map((t) => (
                        <li
                          key={t._id}
                          className="flex items-start gap-2.5 py-2.5 first:pt-0"
                        >
                          <button
                            type="button"
                            aria-label={`Toggle ${t.title}`}
                            data-testid={`group-task-toggle-${t._id}`}
                            onClick={() => void handleToggleTask(t._id, t.status)}
                            className="-ml-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--panel-hover)] sm:ml-0 sm:mt-0.5 sm:h-6 sm:w-6 sm:rounded-lg"
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 items-center justify-center rounded-full border-2 transition",
                                t.status === "Done"
                                  ? "border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                                  : "border-[var(--input-border)]"
                              )}
                            >
                              {t.status === "Done" ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : null}
                            </span>
                          </button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                "text-sm font-medium text-foreground",
                                t.status === "Done" && "text-muted line-through"
                              )}
                            >
                              {t.title}
                            </p>
                            {t.dueDate ? (
                              <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-muted">
                                <Clock className="h-3 w-3" />
                                {t.dueDate}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))
                    )}
                  </ul>

                  <form
                    className="mt-4 space-y-2 border-t border-[var(--panel-divider)] pt-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!taskTitle.trim()) return;
                      void groupsApi
                        .createTask(groupId, {
                          title: taskTitle.trim(),
                          dueDate: taskDue.trim(),
                        })
                        .then(({ tasks }) => {
                          setGroup((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  tasks,
                                  stats: {
                                    ...prev.stats,
                                    tasksDone: tasks.filter(
                                      (t) => t.status === "Done"
                                    ).length,
                                    tasksTotal: tasks.length,
                                  },
                                }
                              : prev
                          );
                          setTaskTitle("");
                          setTaskDue("");
                        });
                    }}
                  >
                    <Input
                      data-testid="group-task-title-input"
                      placeholder="New shared task"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Input
                        placeholder="Due (optional, e.g. Fri 7 PM)"
                        value={taskDue}
                        onChange={(e) => setTaskDue(e.target.value)}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        data-testid="group-add-task-btn"
                        disabled={!taskTitle.trim()}
                        className="h-11 shrink-0 sm:h-9"
                      >
                        Add
                      </Button>
                    </div>
                  </form>
                </div>

                <div className="flex flex-col p-4 sm:p-5">
                  <p className="text-sm font-semibold text-foreground">Study Schedule</p>
                  <p className="text-xs text-muted">Upcoming group sessions</p>
                  <ul className="mt-3 max-h-[320px] flex-1 divide-y divide-[var(--panel-divider)] overflow-y-auto">
                    {g.plannerItems.length === 0 ? (
                      <li className="py-6 text-center text-xs text-muted">
                        No sessions scheduled yet.
                      </li>
                    ) : (
                      g.plannerItems.map((p, i) => (
                        <li
                          key={i}
                          className="flex items-center gap-2.5 py-2.5 text-sm first:pt-0"
                        >
                          <CalendarDays className="h-4 w-4 shrink-0 text-muted" />
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {p.scheduledAt || "TBD"}
                          </span>
                          <span className="truncate text-muted">· {p.title}</span>
                        </li>
                      ))
                    )}
                  </ul>

                  <div className="mt-4 space-y-2 border-t border-[var(--panel-divider)] pt-3">
                    <Input
                      placeholder="Session title (e.g. Mock Exam Review)"
                      value={plannerTitle}
                      onChange={(e) => setPlannerTitle(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Input
                        placeholder="When (e.g. Sun 4 PM)"
                        value={plannerWhen}
                        onChange={(e) => setPlannerWhen(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={!plannerTitle.trim()}
                        onClick={() =>
                          void groupsApi
                            .addPlannerItem(groupId, {
                              title: plannerTitle.trim(),
                              scheduledAt: plannerWhen.trim(),
                            })
                            .then(({ plannerItems }) => {
                              setGroup((prev) =>
                                prev ? { ...prev, plannerItems } : prev
                              );
                              setPlannerTitle("");
                              setPlannerWhen("");
                            })
                        }
                        className="h-11 shrink-0 sm:h-9"
                      >
                        Schedule
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "notes" ? (
              <div className="space-y-4 p-4 sm:p-5">
                {showNoteComposer ? (
                  <div
                    data-testid="quick-note-composer"
                    className="space-y-2.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 p-3.5"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      Share Quick Markdown Note
                    </p>
                    <Input
                      data-testid="share-note-title-input"
                      placeholder="Note title (e.g. Glycolysis Formula Sheet)"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                    />
                    <Textarea
                      data-testid="share-note-content-input"
                      placeholder="Paste key formulas, definitions, or lecture takeaways…"
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      className="min-h-[100px]"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-11 sm:h-9"
                        onClick={() => setShowNoteComposer(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        data-testid="submit-share-note-btn"
                        className="h-11 sm:h-9"
                        disabled={
                          sharingNote || !noteTitle.trim() || !noteContent.trim()
                        }
                        onClick={() => void handleShareNote()}
                      >
                        {sharingNote ? "Sharing…" : "Share Note"}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {g.files.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted">
                    No shared files or notes yet. Write a quick note or upload a file (up to 1.5 MB).
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--panel-divider)]">
                    {g.files.map((f, i) => {
                      const downloadHref = groupsApi.fileDownloadUrl(
                        groupId,
                        f._id || f.name
                      );
                      return (
                        <li key={`${f._id || f.name}-${i}`} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-3">
                              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <a
                                  href={downloadHref}
                                  download={f.name}
                                  className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline"
                                >
                                  {f.name}
                                </a>
                                <p className="text-xs text-muted">
                                  {f.uploaderName}
                                  {f.size ? ` · ${formatFileSize(f.size)}` : ""}
                                  {f.createdAt ? ` · ${timeAgo(f.createdAt)}` : ""}
                                </p>
                                {f.contentPreview ? (
                                  <p className="mt-1.5 line-clamp-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 px-3 py-2 text-xs text-muted">
                                    {f.contentPreview}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <Button asChild size="sm" variant="outline" className="h-11 shrink-0 text-xs sm:h-8">
                              <a href={downloadHref} download={f.name}>
                                Download
                              </a>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="border-t border-[var(--panel-divider)] pt-4">
                  <div className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-muted" />
                    <p className="text-sm font-semibold text-foreground">Announcements</p>
                  </div>
                  <ul className="mt-2.5 divide-y divide-[var(--panel-divider)]">
                    {g.announcements.length === 0 ? (
                      <li className="py-2 text-xs text-muted">No announcements yet.</li>
                    ) : (
                      g.announcements.slice(0, 4).map((a, i) => (
                        <li key={i} className="py-2.5 first:pt-0 last:pb-0">
                          <p className="text-sm font-semibold text-foreground">{a.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted">
                            {a.body}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-muted">
                            {a.authorName} · {timeAgo(a.createdAt)}
                          </p>
                        </li>
                      ))
                    )}
                  </ul>
                  {isAdmin ? (
                    <div className="mt-3 space-y-2 border-t border-[var(--panel-divider)] pt-3">
                      <Input
                        placeholder="Announcement title"
                        value={announceTitle}
                        onChange={(e) => setAnnounceTitle(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Input
                          placeholder="Short message for members"
                          value={announceBody}
                          onChange={(e) => setAnnounceBody(e.target.value)}
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={!announceTitle.trim()}
                          onClick={() =>
                            void groupsApi
                              .addAnnouncement(groupId, {
                                title: announceTitle.trim(),
                                body: announceBody.trim(),
                              })
                              .then(({ announcements }) => {
                                setGroup((prev) =>
                                  prev ? { ...prev, announcements } : prev
                                );
                                setAnnounceTitle("");
                                setAnnounceBody("");
                              })
                          }
                          className="h-11 shrink-0 sm:h-9"
                        >
                          Post
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <aside
          data-testid="group-chat-pane"
          className={cn(
            "min-w-0 flex-col gap-4 lg:col-span-5 xl:col-span-4",
            mobileRoomPane === "study" ? "hidden lg:flex" : "flex"
          )}
        >
          <section className="glass-panel flex flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Room Chat</p>
                <p className="text-xs text-muted">Live discussion & check-ins</p>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted">
                {g.messages.length}
              </span>
            </div>

            <div className="max-h-[340px] flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {g.messages.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  Say hello or share what topic you are focusing on today.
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
                      <div className={cn("max-w-[84%] min-w-0", self && "text-right")}>
                        <div
                          className={cn(
                            "flex flex-wrap items-center gap-1.5 text-[11px] text-muted",
                            self && "justify-end"
                          )}
                        >
                          <span className="font-semibold text-foreground/90">
                            {m.userName}
                          </span>
                          <span>·</span>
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
                data-testid="room-chat-input"
                className="h-11 text-base sm:h-10 sm:text-sm"
                placeholder="Write a message…"
                value={chat}
                onChange={(e) => setChat(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void sendChat()}
              />
              <Button
                type="button"
                size="icon"
                data-testid="room-chat-send-btn"
                aria-label="Send message"
                disabled={sendingChat || !chat.trim()}
                className="h-11 w-11 shrink-0 sm:h-10 sm:w-10"
                onClick={() => void sendChat()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </section>

          <GlassCard className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                Members ({g.stats.members})
              </p>
              <Link
                href={`/quizzes?group=${groupId}`}
                prefetch={false}
                className="inline-flex min-h-11 items-center text-xs font-medium text-muted underline-offset-4 hover:text-foreground hover:underline sm:min-h-0"
              >
                Practice solo
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
              {g.members.map((m) => {
                const liveEntry = g.presence.find((p) => p.userId === m.userId);
                return (
                  <li
                    key={m.userId}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] text-[11px] font-semibold text-foreground">
                        {memberInitials(m.name)}
                        {liveEntry ? (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-[var(--surface-solid)]"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {m.role === "admin" ? "Admin" : "Member"}
                          {liveEntry ? ` · ${liveEntry.status.replace("_", " ")}` : ""}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">Recent Activity</p>
              {g.activities.length > 4 ? (
                <button
                  type="button"
                  onClick={() => setShowAllActivity((v) => !v)}
                  aria-label={showAllActivity ? "Show less activity" : "Show all activity"}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] text-muted transition hover:text-foreground sm:h-8 sm:w-8 sm:rounded-lg"
                >
                  <ArrowUpRight
                    className={cn("h-4 w-4 transition", showAllActivity && "rotate-90")}
                  />
                </button>
              ) : null}
            </div>
            <ul className="mt-3 divide-y divide-[var(--panel-divider)]">
              {g.activities.length === 0 ? (
                <li className="py-2 text-xs text-muted">No recent activity yet.</li>
              ) : (
                (showAllActivity ? g.activities : g.activities.slice(0, 4)).map((a, i) => (
                  <li key={i} className="py-2 text-xs first:pt-0 last:pb-0">
                    <p>
                      <span className="font-semibold text-foreground">{a.userName}</span>{" "}
                      <span className="text-muted">{a.action}</span>
                    </p>
                    <p className="mt-0.5 truncate text-foreground/80">{a.subject}</p>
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

      <MobileActionSheet
        open={roomActionSheetOpen}
        title={g.name}
        subtitle={`${g.stats.members} ${g.stats.members === 1 ? "member" : "members"} · Study room`}
        onClose={() => setRoomActionSheetOpen(false)}
        testId="group-room-action-sheet"
        items={
          [
            {
              id: "copy-invite",
              label: inviteCopied ? "Invite link copied" : "Copy invite link",
              description: "Share room link with classmates",
              icon: Users,
              onSelect: () => void copyInvite(),
            },
            {
              id: "launch-challenge",
              label: "Launch challenge",
              description: "Create a cohort leaderboard quiz",
              icon: Trophy,
              tone: "primary",
              onSelect: () => setLauncherOpen(true),
            },
            {
              id: "leave-or-delete",
              label: isAdmin ? "Delete study group" : "Leave study group",
              icon: isAdmin ? Trash2 : LogOut,
              tone: "danger",
              onSelect: () => setConfirmGroupDeleteOpen(true),
            },
          ] satisfies MobileActionSheetItem[]
        }
      />

      <ChallengeLauncherModal
        open={launcherOpen}
        groupId={groupId}
        onClose={() => setLauncherOpen(false)}
        onCreated={(challenges) => {
          setGroup((prev) =>
            prev
              ? {
                  ...prev,
                  challenges,
                  stats: { ...prev.stats, activeChallenges: challenges.length },
                }
              : prev
          );
          setActiveTab("challenges");
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteChallengeTarget)}
        title="Delete shared challenge?"
        description={
          deleteChallengeTarget
            ? `Remove "${deleteChallengeTarget.title}" and its leaderboard scores from this room?`
            : ""
        }
        confirmLabel="Delete challenge"
        confirming={Boolean(deletingChallengeId)}
        onCancel={() => setDeleteChallengeTarget(null)}
        onConfirm={handleConfirmDeleteChallenge}
      />

      <ConfirmDialog
        open={confirmGroupDeleteOpen}
        title={isAdmin ? `Delete "${g.name}"?` : `Leave "${g.name}"?`}
        description={
          isAdmin
            ? "This permanently deletes the study group, shared notes, tasks, and challenge leaderboards for all members."
            : "You will be removed from this study group and lose access to its chat and shared notes unless invited again."
        }
        confirmLabel={isAdmin ? "Delete group" : "Leave group"}
        confirming={deletingGroup}
        onCancel={() => setConfirmGroupDeleteOpen(false)}
        onConfirm={handleConfirmDeleteOrLeaveGroup}
      />
    </div>
  );
}
