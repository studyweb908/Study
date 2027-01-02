"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FormEvent,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  FolderKanban,
  History,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { ChatMarkdown } from "@/components/chat/chat-markdown";
import {
  SlidingTabContent,
  SlidingTabs,
  useSlidingTabState,
  type SlidingTabItem,
} from "@/components/ui/sliding-tabs";
import { useRegisterStackSheet } from "@/components/ui/stack-recede-provider";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { aiApi, workspacesApi } from "@/lib/api";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import {
  createAiCompletionNotification,
  getAiSoundEnabled,
  primeNotificationAudio,
  setAiSoundEnabled,
} from "@/lib/notification-sound";
import { WorkspaceSelect } from "@/components/workspace/workspace-select";
import {
  WELCOME_MESSAGE,
  createThread,
  formatThreadTime,
  loadChatThreads,
  persistChatThreads,
  threadTitleFromMessages,
  type ChatMessage,
  type ChatSource,
  type ChatThread,
} from "@/lib/chat-history";
import { formatChatThreadForQuizContext } from "@/lib/quiz-chat-context";
import { cn } from "@/lib/utils";

const VoiceTutorPane = dynamic(
  () =>
    import("@/components/voice-tutor/voice-tutor-pane").then((m) => m.VoiceTutorPane),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading Voice Tutor…
      </div>
    ),
  }
);

const HISTORY_PREVIEW = 5;
const TUTOR_MODES = ["text", "voice"] as const;
type TutorMode = (typeof TUTOR_MODES)[number];

const TUTOR_MODE_ITEMS: SlidingTabItem<TutorMode>[] = [
  { value: "text", label: "Text", icon: MessageSquare, testId: "assistant-mode-text" },
  { value: "voice", label: "Voice", icon: Mic, testId: "assistant-mode-voice" },
];

const STARTER_PROMPTS = [
  "Summarize the main ideas from my workspace materials",
  "Quiz me with 3 short exam questions based on my uploaded files",
  "Explain the trickiest concept in this workspace simply",
];

const QUICK_ACTION_CHIPS = [
  { label: "Summarize", prompt: "Summarize the key points from our current context." },
  { label: "Explain simpler", prompt: "Explain this concept in simpler terms with a clear analogy." },
  { label: "Example", prompt: "Give me a concrete step-by-step example." },
  { label: "Quiz me (3 Qs)", prompt: "Ask me 3 quick practice questions based on this topic." },
];

const EMPTY_SUBSCRIBE = () => () => {};

type MessageListProps = {
  scrollRef: RefObject<HTMLDivElement | null>;
  messages: ChatMessage[];
  activeId: string | null;
  pending: boolean;
  isFreshConversation: boolean;
  userName?: string | null;
  userAvatar?: string | null;
  onSelectPrompt: (prompt: string) => void;
};

const AssistantMessageList = memo(function AssistantMessageList({
  scrollRef,
  messages,
  activeId,
  pending,
  isFreshConversation,
  userName,
  userAvatar,
  onSelectPrompt,
}: MessageListProps) {
  return (
    <div
      ref={scrollRef}
      className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 sm:space-y-5 sm:px-6 sm:py-5"
    >
      {messages.map((m, i) => (
        <div
          key={`${activeId}-${m.role}-${i}`}
          className={cn(
            "flex gap-2 sm:gap-3",
            m.role === "user" ? "justify-end" : "justify-start"
          )}
        >
          {m.role === "assistant" ? (
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground shadow-sm sm:h-8 sm:w-8 sm:rounded-xl">
              <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
          ) : null}
          <div
            className={cn(
              "min-w-0 max-w-[calc(100%-2.25rem)] sm:max-w-[min(100%,720px)]",
              m.role === "user"
                ? "rounded-2xl rounded-tr-sm bg-[var(--primary)] px-3.5 py-2.5 text-sm font-medium text-[var(--primary-fg)] shadow-sm sm:px-4"
                : "flex-1 rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-2.5 text-sm shadow-xs sm:bg-[var(--panel-subtle)] sm:px-4 sm:py-3 sm:backdrop-blur-md"
            )}
          >
            {m.role === "user" ? (
              <p className="whitespace-pre-wrap break-words leading-relaxed [overflow-wrap:anywhere]">
                {m.content}
              </p>
            ) : (
              <div className="space-y-2.5">
                <ChatMarkdown content={m.content} />
                {m.sources && m.sources.length > 0 ? (
                  <div className="border-t border-[var(--panel-divider)] pt-2">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[11px]">
                      <BookOpen className="h-3 w-3" />
                      Referenced from your workspace materials
                    </p>
                    <div className="space-y-1.5">
                      {m.sources.map((src, idx) => (
                        <div
                          key={`${src.title}-${idx}`}
                          className="rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/65 px-2.5 py-1.5 text-xs sm:px-3 sm:py-2"
                        >
                          <p className="font-medium text-foreground">{src.title}</p>
                          <p className="mt-0.5 line-clamp-2 leading-relaxed text-muted sm:line-clamp-3">
                            {src.excerpt}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
          {m.role === "user" ? (
            <UserAvatar
              name={userName ?? undefined}
              avatar={userAvatar ?? undefined}
              size="sm"
              className="mt-0.5"
            />
          ) : null}
        </div>
      ))}

      {isFreshConversation && !pending ? (
        <div className="mx-auto max-w-2xl pt-1">
          <p className="mb-2 text-xs font-medium text-muted sm:text-[11px] sm:uppercase sm:tracking-[0.12em]">
            Try asking
          </p>
          <div className="flex flex-col gap-2 sm:grid sm:grid-cols-3">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSelectPrompt(prompt)}
                className="glass-interactive min-h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-2.5 text-left text-xs leading-snug text-foreground/90 transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:rounded-2xl sm:bg-[var(--panel-subtle)] sm:leading-relaxed sm:shadow-xs"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {pending ? (
        <div className="flex items-center gap-2.5 text-xs text-muted sm:text-sm">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] sm:h-8 sm:w-8 sm:rounded-xl">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground sm:h-4 sm:w-4" />
          </div>
          <span>Analyzing workspace context &amp; composing response…</span>
        </div>
      ) : null}
    </div>
  );
});

type ThreadsSidebarProps = {
  threads: ChatThread[];
  visibleThreads: ChatThread[];
  activeId: string | null;
  showAllHistory: boolean;
  onToggleShowAll: () => void;
  onStartNewChat: () => void;
  onOpenThread: (thread: ChatThread) => void;
  onDeleteThread: (id: string, e: React.MouseEvent) => void;
};

const AssistantThreadsSidebar = memo(function AssistantThreadsSidebar({
  threads,
  visibleThreads,
  activeId,
  showAllHistory,
  onToggleShowAll,
  onStartNewChat,
  onOpenThread,
  onDeleteThread,
}: ThreadsSidebarProps) {
  return (
    <aside className="hidden min-h-0 flex-col bg-[var(--panel-subtle)]/55 lg:flex">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Threads
        </h2>
        <div className="flex items-center gap-1.5">
          {threads.length > HISTORY_PREVIEW ? (
            <button
              type="button"
              onClick={onToggleShowAll}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
              aria-label={showAllHistory ? "Show recent chats" : "View all chats"}
              title={showAllHistory ? "Show recent" : "View all"}
            >
              <ArrowUpRight
                className={cn("h-4 w-4 transition-transform", showAllHistory && "rotate-90")}
              />
            </button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 gap-1.5 px-2.5 text-xs"
            onClick={onStartNewChat}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>
      </div>
      <ul className="scrollbar-thin flex-1 space-y-1 overflow-y-auto p-2.5">
        {visibleThreads.length === 0 ? (
          <li className="px-2 py-4 text-sm text-muted">No conversations yet.</li>
        ) : (
          visibleThreads.map((t) => {
            const isActive = t.id === activeId;
            return (
              <li key={t.id} className="relative">
                <div className="group relative flex items-start gap-1 rounded-xl">
                  {isActive ? (
                    <motion.span
                      layoutId="assistant-active-thread"
                      transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.7 }}
                      className="pointer-events-none absolute inset-0 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]/90 shadow-sm"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onOpenThread(t)}
                    className={cn(
                      "relative z-10 min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left transition-colors",
                      isActive
                        ? "text-foreground"
                        : "text-foreground/75 hover:bg-[var(--panel-hover)] hover:text-foreground"
                    )}
                  >
                    <p className="line-clamp-2 text-sm font-medium leading-snug">{t.title}</p>
                    <p className="mt-1 font-mono text-[11px] tabular-nums text-muted">
                      {formatThreadTime(t.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteThread(t.id, e)}
                    className="relative z-10 mr-1.5 mt-2 shrink-0 rounded-lg p-1.5 text-muted opacity-0 transition hover:bg-red-500/12 hover:text-red-500 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })
        )}
      </ul>
      {showAllHistory && threads.length > HISTORY_PREVIEW ? (
        <p className="shrink-0 border-t border-[var(--panel-divider)] px-4 py-2 text-center font-mono text-[11px] tabular-nums text-muted">
          {threads.length} conversations
        </p>
      ) : null}
    </aside>
  );
});

function AssistantPageContent() {
  const { user, loading: authLoading } = useAuth();
  const { notify } = useNotifications();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();

  const queryWorkspaceId = searchParams.get("workspace") || "";
  const queryPrompt = searchParams.get("prompt") || "";
  const queryAutoAsk = searchParams.get("ask") === "1";
  const initialMode: TutorMode = searchParams.get("mode") === "voice" ? "voice" : "text";

  const userId = user?.id || "guest";
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resizeRafRef = useRef<number | null>(null);
  const sendingRef = useRef(false);
  const activeIdRef = useRef<string | null>(null);
  const handledQueryRef = useRef<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const [tutorMode, tutorDirection, setTutorMode] = useSlidingTabState<TutorMode>(
    initialMode,
    TUTOR_MODES
  );
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [workspaces, setWorkspaces] = useState<WorkspaceCardSummary[]>(
    () => workspacesApi.peekList({ archived: "active" })?.workspaces ?? []
  );
  const [workspaceId, setWorkspaceId] = useState(queryWorkspaceId);
  const [pending, setPending] = useState(false);
  const [quizGenerating, setQuizGenerating] = useState(false);
  const [error, setError] = useState("");
  const [failedRequest, setFailedRequest] = useState<{
    threadId: string | null;
    message: string;
    workspaceId?: string;
    history: { role: "user" | "assistant"; content: string }[];
    messagesWithUser: ChatMessage[];
  } | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => getAiSoundEnabled());

  const isClientMounted = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );

  const closeMobileHistory = useCallback(() => setMobileHistoryOpen(false), []);
  useRegisterStackSheet(mobileHistoryOpen);

  useEffect(() => {
    if (!mobileHistoryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileHistory();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileHistoryOpen, closeMobileHistory]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    return () => {
      if (resizeRafRef.current != null) {
        cancelAnimationFrame(resizeRafRef.current);
      }
    };
  }, []);

  const scheduleTextareaResize = useCallback(() => {
    if (resizeRafRef.current != null) {
      cancelAnimationFrame(resizeRafRef.current);
    }
    resizeRafRef.current = requestAnimationFrame(() => {
      resizeRafRef.current = null;
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    });
  }, []);

  const upsertThreads = useCallback(
    (next: ChatThread[]) => {
      const sorted = [...next].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      setThreads(sorted);
      persistChatThreads(String(userId), sorted);
    },
    [userId]
  );

  const saveThreadById = useCallback(
    (targetThreadId: string | null, nextMessages: ChatMessage[], nextWorkspaceId?: string) => {
      if (!targetThreadId) return;
      setThreads((prev) => {
        const next = prev.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                messages: nextMessages,
                workspaceId: nextWorkspaceId ?? t.workspaceId,
                title: threadTitleFromMessages(nextMessages),
                updatedAt: new Date().toISOString(),
              }
            : t
        );
        const sorted = [...next].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        persistChatThreads(String(userId), sorted);
        return sorted;
      });
    },
    [userId]
  );

  useEffect(() => {
    let active = true;
    workspacesApi
      .list({ archived: "active" })
      .then(({ workspaces: list }) => {
        if (!active) return;
        setWorkspaces(list);
        if (queryWorkspaceId && list.some((w) => w.id === queryWorkspaceId)) {
          setWorkspaceId(queryWorkspaceId);
        } else if (list.length > 0) {
          setWorkspaceId((prev) => {
            if (prev && list.some((w) => w.id === prev)) return prev;
            const withMaterials = list.find(
              (w) => (w.counts?.notes ?? 0) + (w.counts?.materials ?? 0) > 0
            );
            return withMaterials?.id || prev;
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [queryWorkspaceId]);

  useEffect(() => {
    // Avoid parsing guest threads first while user authentication is still settling.
    if (authLoading && !user) return;

    const uid = String(userId);
    const trimmedPrompt = queryPrompt.trim();
    const queryKey = trimmedPrompt
      ? `${uid}::${queryWorkspaceId}::${trimmedPrompt}::${queryAutoAsk ? "1" : "0"}`
      : null;

    if (!queryKey && loadedUserIdRef.current === uid) {
      return;
    }

    loadedUserIdRef.current = uid;
    const stored = loadChatThreads(uid);

    if (queryKey && handledQueryRef.current !== queryKey) {
      handledQueryRef.current = queryKey;
      const targetWs = queryWorkspaceId || undefined;
      const canReuseFirst = stored.length > 0 && stored[0].messages.length <= 1;
      const targetThread: ChatThread = canReuseFirst
        ? { ...stored[0], workspaceId: targetWs ?? stored[0].workspaceId }
        : createThread(targetWs);
      const nextThreads = canReuseFirst
        ? [targetThread, ...stored.slice(1)]
        : [targetThread, ...stored];

      activeIdRef.current = targetThread.id;
      setThreads(nextThreads);
      setActiveId(targetThread.id);
      setMessages(targetThread.messages);
      if (targetWs) {
        setWorkspaceId(targetWs);
      }
      persistChatThreads(uid, nextThreads);

      if (queryAutoAsk) {
        const message = trimmedPrompt;
        const priorHistory = targetThread.messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const withUser: ChatMessage[] = [...targetThread.messages, { role: "user", content: message }];
        setMessages(withUser);
        const updatedThreads = nextThreads.map((t) =>
          t.id === targetThread.id
            ? {
                ...t,
                messages: withUser,
                workspaceId: targetWs ?? t.workspaceId,
                title: threadTitleFromMessages(withUser),
                updatedAt: new Date().toISOString(),
              }
            : t
        );
        setThreads(updatedThreads);
        persistChatThreads(uid, updatedThreads);

        if (!sendingRef.current) {
          sendingRef.current = true;
          setPending(true);
          setError("");
          setFailedRequest(null);
          aiApi
            .chat(message, { workspaceId: targetWs ?? targetThread.workspaceId }, priorHistory)
            .then(({ reply, sources }) => {
              const assistantMessage: ChatMessage = {
                role: "assistant",
                content: reply,
                sources: sources?.length ? sources : undefined,
              };
              const withReply = [...withUser, assistantMessage];
              saveThreadById(
                targetThread.id,
                withReply,
                targetWs ?? targetThread.workspaceId
              );
              if (activeIdRef.current === targetThread.id) {
                setMessages(withReply);
              }
            })
            .catch((err) => {
              const messageText =
                err instanceof Error ? err.message : "Could not reach the AI Tutor. Please retry.";
              if (activeIdRef.current === targetThread.id) {
                setError(messageText);
                setFailedRequest({
                  threadId: targetThread.id,
                  message,
                  workspaceId: targetWs ?? targetThread.workspaceId,
                  history: priorHistory,
                  messagesWithUser: withUser,
                });
              }
            })
            .finally(() => {
              sendingRef.current = false;
              setPending(false);
            });
        }
      } else {
        setInput(trimmedPrompt);
        scheduleTextareaResize();
      }
      return;
    }

    if (stored.length > 0) {
      setThreads(stored);
      const latest = stored[0];
      setActiveId(latest.id);
      setMessages(latest.messages);
      if (queryWorkspaceId) {
        setWorkspaceId(queryWorkspaceId);
      } else if (latest.workspaceId) {
        setWorkspaceId(latest.workspaceId);
      }
      return;
    }
    const fresh = createThread(queryWorkspaceId || undefined);
    setThreads([fresh]);
    setActiveId(fresh.id);
    setMessages(fresh.messages);
    persistChatThreads(uid, [fresh]);
  }, [
    authLoading,
    user,
    userId,
    queryWorkspaceId,
    queryPrompt,
    queryAutoAsk,
    saveThreadById,
    scheduleTextareaResize,
  ]);

  useEffect(() => {
    if (tutorMode !== "text") return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: prefersReduced ? "auto" : "smooth" });
  }, [messages, pending, activeId, tutorMode, prefersReduced]);

  const startNewChat = useCallback(() => {
    const fresh = createThread(workspaceId || undefined);
    upsertThreads([fresh, ...threads]);
    setActiveId(fresh.id);
    setMessages(fresh.messages);
    setInput("");
    setError("");
    setFailedRequest(null);
    setShowAllHistory(false);
    setMobileHistoryOpen(false);
  }, [threads, upsertThreads, workspaceId]);

  const openThread = useCallback((thread: ChatThread) => {
    setActiveId(thread.id);
    setMessages(thread.messages);
    setWorkspaceId(thread.workspaceId || "");
    setError("");
    setFailedRequest(null);
    setShowAllHistory(false);
    setMobileHistoryOpen(false);
  }, []);

  const deleteThread = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const next = threads.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = createThread(workspaceId || undefined);
        upsertThreads([fresh]);
        setActiveId(fresh.id);
        setMessages(fresh.messages);
        setError("");
        setFailedRequest(null);
        return;
      }
      upsertThreads(next);
      if (activeId === id) {
        const fallback = next[0];
        setActiveId(fallback.id);
        setMessages(fallback.messages);
        setWorkspaceId(fallback.workspaceId || "");
        setError("");
        setFailedRequest(null);
        setShowAllHistory(false);
      }
    },
    [activeId, threads, upsertThreads, workspaceId]
  );

  const executeChatRequest = useCallback(
    async (params: {
      threadId: string | null;
      message: string;
      workspaceId?: string;
      history: { role: "user" | "assistant"; content: string }[];
      messagesWithUser: ChatMessage[];
    }) => {
      if (sendingRef.current) return;
      sendingRef.current = true;
      setPending(true);
      setError("");
      setFailedRequest(null);

      try {
        const { reply, sources } = await aiApi.chat(
          params.message,
          { workspaceId: params.workspaceId },
          params.history
        );
        const assistantMessage: ChatMessage = {
          role: "assistant",
          content: reply,
          sources: sources?.length ? sources : undefined,
        };
        const withReply = [...params.messagesWithUser, assistantMessage];
        saveThreadById(params.threadId, withReply, params.workspaceId);
        if (activeIdRef.current === params.threadId) {
          setMessages(withReply);
        }
        notify({
          ...createAiCompletionNotification(reply),
          playSound: soundEnabled,
        });
      } catch (err) {
        const messageText =
          err instanceof Error ? err.message : "Could not reach the AI Tutor. Please retry.";
        if (activeIdRef.current === params.threadId) {
          setError(messageText);
          setFailedRequest(params);
        }
      } finally {
        sendingRef.current = false;
        setPending(false);
      }
    },
    [notify, saveThreadById, soundEnabled]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || pending || sendingRef.current) return;
      if (soundEnabled) {
        primeNotificationAudio();
      }
      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";

      const currentThreadId = activeId;
      const currentWorkspaceId = workspaceId || undefined;
      const priorHistory = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const withUser: ChatMessage[] = [...messages, { role: "user", content: message }];
      setMessages(withUser);
      saveThreadById(currentThreadId, withUser, currentWorkspaceId);

      await executeChatRequest({
        threadId: currentThreadId,
        message,
        workspaceId: currentWorkspaceId,
        history: priorHistory,
        messagesWithUser: withUser,
      });
    },
    [activeId, executeChatRequest, messages, pending, saveThreadById, soundEnabled, workspaceId]
  );

  const handlePromptSelect = useCallback(
    (prompt: string) => {
      void sendMessage(prompt);
    },
    [sendMessage]
  );

  async function retryLastMessage() {
    if (!failedRequest || pending || sendingRef.current) return;
    await executeChatRequest(failedRequest);
  }

  async function onSend(e?: FormEvent) {
    e?.preventDefault();
    await sendMessage(input);
  }

  const onWorkspaceChange = useCallback(
    (nextId: string) => {
      setWorkspaceId(nextId);
      if (activeId) {
        upsertThreads(
          threads.map((t) =>
            t.id === activeId ? { ...t, workspaceId: nextId || undefined } : t
          )
        );
      }
    },
    [activeId, threads, upsertThreads]
  );

  const handleVoiceTurnComplete = useCallback(
    (turn: { question: string; reply: string; sources?: ChatSource[] }) => {
      const currentThreadId = activeIdRef.current;
      const nextWorkspaceId = workspaceId || undefined;
      setMessages((prev) => {
        const updated: ChatMessage[] = [
          ...prev,
          { role: "user", content: turn.question },
          {
            role: "assistant",
            content: turn.reply,
            sources: turn.sources?.length ? turn.sources : undefined,
          },
        ];
        saveThreadById(currentThreadId, updated, nextWorkspaceId);
        return updated;
      });
    },
    [saveThreadById, workspaceId]
  );

  async function handleQuizFromChat() {
    if (quizGenerating || pending) return;
    const meaningfulMessages = messages.filter(
      (m, idx) => !(idx === 0 && m.content === WELCOME_MESSAGE.content)
    );
    const activeThread = threads.find((t) => t.id === activeId);
    const summary = formatChatThreadForQuizContext(
      meaningfulMessages.length > 0
        ? {
            id: activeThread?.id || activeId || "current",
            title: activeThread?.title || threadTitleFromMessages(messages),
            messages: meaningfulMessages,
            workspaceId: workspaceId || undefined,
            updatedAt: activeThread?.updatedAt || new Date().toISOString(),
          }
        : null
    );

    if (!workspaceId && (!summary || summary.contextText.length < 20)) {
      setError("Ask a question or pick a workspace first to generate a quiz.");
      return;
    }

    setQuizGenerating(true);
    setError("");
    try {
      const { quiz } = await aiApi.generateQuiz({
        workspaceId: workspaceId || undefined,
        chatContext: summary?.contextText,
        chatThreadTitle: summary?.threadTitle,
        difficulty: "Medium",
        questionCount: 5,
      });
      router.push(`/quizzes/${quiz._id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate a quiz from this conversation."
      );
    } finally {
      setQuizGenerating(false);
    }
  }

  const visibleThreads = useMemo(
    () => (showAllHistory ? threads : threads.slice(0, HISTORY_PREVIEW)),
    [showAllHistory, threads]
  );
  const selectedWorkspace = workspaces.find((w) => w.id === workspaceId);
  const selectedMaterialCount = selectedWorkspace
    ? (selectedWorkspace.counts?.notes ?? 0) + (selectedWorkspace.counts?.materials ?? 0)
    : 0;
  const isFreshConversation = messages.length <= 1;
  const canQuizMe = !pending && !quizGenerating && (Boolean(workspaceId) || messages.length >= 3);
  const toggleShowAll = useCallback(() => setShowAllHistory((v) => !v), []);

  return (
    <PageShell
      scrollBody={false}
      bodyClassName="p-2 sm:px-5 sm:py-3"
      header={
        <TopBar
          title="AI Tutor"
          subtitle="Text & voice tutoring grounded in your workspace materials"
        />
      }
    >
      <FeatureErrorBoundary
        title="AI Tutor encountered a display issue"
        description="Your other StudyWeb tools are unaffected. Reload the tutor panel to continue."
        resetLabel="Reload AI Tutor"
      >
        <div className="glass-panel flex h-full min-h-0 flex-col overflow-hidden rounded-3xl">
          {error ? (
            <div
              role="alert"
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-red-500/20 bg-red-500/8 px-4 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              <span className="min-w-0 flex-1">{error}</span>
              <div className="flex shrink-0 items-center gap-1.5">
                {failedRequest ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-11 gap-1 px-3 text-xs sm:h-8 sm:px-2.5"
                    disabled={pending}
                    onClick={() => void retryLastMessage()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setFailedRequest(null);
                  }}
                  aria-label="Dismiss error"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600/80 transition hover:bg-red-500/10 hover:text-red-700 sm:h-8 sm:w-8 dark:text-red-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[1fr_284px] xl:grid-cols-[1fr_308px]">
            <div className="flex min-h-0 min-w-0 flex-col lg:border-r lg:border-[var(--panel-divider)]">
              <div className="flex shrink-0 flex-col gap-2 border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)] px-3 py-2 sm:px-5 sm:py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground sm:flex">
                      <FolderKanban className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="hidden text-[10px] font-medium uppercase tracking-[0.12em] text-muted sm:block">
                        Workspace context
                      </p>
                      {workspaces.length === 0 ? (
                        <p className="text-xs leading-snug text-muted sm:truncate sm:text-sm">
                          No workspaces yet —{" "}
                          <Link
                            href="/workspace"
                            prefetch={false}
                            className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                          >
                            create a workspace
                          </Link>
                        </p>
                      ) : (
                        <WorkspaceSelect
                          workspaces={workspaces}
                          value={workspaceId}
                          onChange={onWorkspaceChange}
                          placeholder="General study mode"
                          triggerClassName="h-11 sm:h-9"
                          className="sm:mt-0.5 md:max-w-sm"
                          testId="assistant-workspace-select"
                        />
                      )}
                    </div>
                  </div>

                  <SlidingTabs
                    items={TUTOR_MODE_ITEMS}
                    value={tutorMode}
                    onChange={setTutorMode}
                    layoutId="assistant-tutor-mode-pill"
                    ariaLabel="AI Tutor mode"
                    size="sm"
                    className="shrink-0"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedWorkspace ? (
                      <Link
                        href={`/workspace/${selectedWorkspace.id}`}
                        prefetch={false}
                        className="hidden h-9 items-center gap-1 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2.5 font-mono text-[11px] text-muted transition hover:text-foreground sm:inline-flex"
                      >
                        <span>
                          {selectedMaterialCount}{" "}
                          {selectedMaterialCount === 1 ? "file" : "files"}
                        </span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-11 gap-1 px-2.5 text-xs sm:h-9 sm:gap-1.5 sm:px-3"
                      disabled={!canQuizMe}
                      onClick={() => void handleQuizFromChat()}
                      title={
                        messages.length >= 3
                          ? "Generate a 5-question quiz from this conversation"
                          : workspaceId
                            ? "Generate a 5-question quiz from this workspace"
                            : "Ask a question or pick a workspace first"
                      }
                      data-testid="assistant-quiz-me-button"
                    >
                      {quizGenerating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>{quizGenerating ? "Building…" : "Quiz me"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-11 min-w-11 gap-1.5 px-2.5 text-xs text-muted hover:text-foreground sm:h-9 sm:px-3"
                      aria-label={soundEnabled ? "Mute answer sound" : "Enable answer sound"}
                      aria-pressed={soundEnabled}
                      title={soundEnabled ? "Answer sound on" : "Answer sound muted"}
                      onClick={() => {
                        const next = !soundEnabled;
                        setSoundEnabled(next);
                        setAiSoundEnabled(next);
                        if (next) primeNotificationAudio();
                      }}
                    >
                      {soundEnabled ? (
                        <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      ) : (
                        <VolumeX className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      )}
                      <span className="hidden min-[400px]:inline sm:inline">
                        {soundEnabled ? "Sound" : "Muted"}
                      </span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-1.5 lg:hidden">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-11 gap-1 px-2.5 text-xs"
                      onClick={() => setMobileHistoryOpen((v) => !v)}
                      aria-expanded={mobileHistoryOpen}
                      data-testid="assistant-mobile-threads-button"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>Threads</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-11 gap-1 px-2.5 text-xs"
                      onClick={startNewChat}
                      data-testid="assistant-mobile-new-button"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>New</span>
                    </Button>
                  </div>
                </div>
              </div>

              {isClientMounted && typeof document !== "undefined"
                ? createPortal(
                    <AnimatePresence>
                      {mobileHistoryOpen ? (
                        <motion.div
                          key="mobile-threads-backdrop"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          onClick={closeMobileHistory}
                          className="fixed inset-0 z-[120] flex items-end bg-slate-950/60 backdrop-blur-xs lg:hidden"
                        >
                          <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Conversation threads"
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "100%" }}
                            transition={
                              prefersReduced
                                ? { duration: 0.15 }
                                : { type: "spring", stiffness: 320, damping: 32 }
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="max-h-[80dvh] w-full overflow-hidden rounded-t-3xl border-t border-[var(--panel-border)] bg-[var(--surface-solid)] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
                          >
                            <div className="flex justify-center pt-2.5 pb-1">
                              <span className="h-1 w-10 rounded-full bg-[var(--panel-border)]" />
                            </div>
                            <div className="flex items-center justify-between border-b border-[var(--panel-divider)] px-4 py-2.5">
                              <div>
                                <p className="text-sm font-bold text-foreground">
                                  Threads
                                </p>
                                <p className="text-xs text-muted">
                                  {threads.length} saved{" "}
                                  {threads.length === 1 ? "conversation" : "conversations"}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-11 gap-1.5 rounded-xl px-3.5 text-xs"
                                  onClick={() => {
                                    startNewChat();
                                    closeMobileHistory();
                                  }}
                                >
                                  <MessageSquarePlus className="h-3.5 w-3.5" />
                                  New
                                </Button>
                                <button
                                  type="button"
                                  onClick={closeMobileHistory}
                                  aria-label="Close chat history"
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                            <ul className="scrollbar-thin max-h-[58dvh] space-y-1.5 overflow-y-auto p-3">
                              {threads.map((t) => (
                                <li key={t.id} className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openThread(t)}
                                    className={cn(
                                      "min-h-12 min-w-0 flex-1 rounded-2xl border px-3.5 py-2.5 text-left transition",
                                      t.id === activeId
                                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                                    )}
                                  >
                                    <p className="truncate text-sm font-semibold">{t.title}</p>
                                    <p
                                      className={cn(
                                        "mt-0.5 text-xs",
                                        t.id === activeId
                                          ? "text-[var(--primary-fg)]/80"
                                          : "text-muted"
                                      )}
                                    >
                                      {formatThreadTime(t.updatedAt)}
                                    </p>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => deleteThread(t.id, e)}
                                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:bg-red-500/10 hover:text-red-500"
                                    aria-label="Delete conversation"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </motion.div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>,
                    document.body
                  )
                : null}

              <SlidingTabContent
                activeKey={tutorMode}
                direction={tutorDirection}
                className="flex min-h-0 flex-1 flex-col [&>div]:flex [&>div]:min-h-0 [&>div]:flex-1 [&>div]:flex-col"
              >
                {tutorMode === "voice" ? (
                  <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2 sm:p-4">
                    <VoiceTutorPane
                      embedded
                      hideWorkspaceSelector
                      workspaces={workspaces}
                      workspaceId={workspaceId}
                      onWorkspaceChange={onWorkspaceChange}
                      history={messages}
                      onTurnComplete={handleVoiceTurnComplete}
                      onSwitchToText={() => setTutorMode("text")}
                    />
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col">
                    <AssistantMessageList
                      scrollRef={scrollRef}
                      messages={messages}
                      activeId={activeId}
                      pending={pending}
                      isFreshConversation={isFreshConversation}
                      userName={user?.name}
                      userAvatar={user?.avatar}
                      onSelectPrompt={handlePromptSelect}
                    />

                    <div className="shrink-0 border-t border-[var(--panel-divider)] bg-[var(--surface-solid)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:bg-[var(--panel-subtle)] sm:p-3">
                      <div
                        className="scrollbar-none mx-auto mb-1.5 flex max-w-3xl items-center gap-1.5 overflow-x-auto pb-0.5"
                        aria-label="Quick tutor actions"
                      >
                        {QUICK_ACTION_CHIPS.map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            disabled={pending}
                            onClick={() => void sendMessage(chip.prompt)}
                            data-testid={`assistant-chip-${chip.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                            className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 text-xs font-medium text-foreground/85 transition hover:bg-[var(--panel-hover)] hover:text-foreground disabled:opacity-50 sm:h-8 sm:px-3"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      <form
                        className="mx-auto flex max-w-3xl items-end gap-1.5 rounded-2xl border border-[var(--input-border)] bg-[var(--input-bg)] p-1.5 pl-3 transition focus-within:border-[var(--foreground)]/35 sm:gap-2 sm:pl-4 sm:backdrop-blur-xl"
                        onSubmit={onSend}
                      >
                        <textarea
                          ref={textareaRef}
                          rows={1}
                          aria-label="Message AI Tutor"
                          placeholder={
                            selectedWorkspace ? "Ask a question…" : "Ask your notes…"
                          }
                          value={input}
                          onChange={(e) => {
                            setInput(e.target.value);
                            scheduleTextareaResize();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void onSend();
                            }
                          }}
                          className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base leading-snug text-foreground outline-none placeholder:text-muted sm:min-h-[36px] sm:py-1.5 sm:text-sm"
                        />
                        <Button
                          size="icon"
                          type="button"
                          variant="ghost"
                          onClick={() => setTutorMode("voice")}
                          className="h-11 w-11 shrink-0 rounded-xl sm:h-9 sm:w-9 sm:rounded-lg"
                          title="Switch to Voice Tutor"
                          aria-label="Switch to Voice Tutor"
                          data-testid="assistant-composer-voice-button"
                        >
                          <Mic className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          type="submit"
                          disabled={pending || !input.trim()}
                          className="h-11 w-11 shrink-0 rounded-xl sm:h-9 sm:w-9 sm:rounded-lg"
                          aria-label="Send message"
                          data-testid="assistant-send-button"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </form>
                    </div>
                  </div>
                )}
              </SlidingTabContent>
            </div>

            <AssistantThreadsSidebar
              threads={threads}
              visibleThreads={visibleThreads}
              activeId={activeId}
              showAllHistory={showAllHistory}
              onToggleShowAll={toggleShowAll}
              onStartNewChat={startNewChat}
              onOpenThread={openThread}
              onDeleteThread={deleteThread}
            />
          </div>
        </div>
      </FeatureErrorBoundary>
    </PageShell>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={null}>
      <AssistantPageContent />
    </Suspense>
  );
}
