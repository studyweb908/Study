import type {
  QuizQuestionType,
  SummaryFormat,
  WorkspaceAnalysisRecord,
  WorkspaceCardSummary,
  WorkspaceColorKey,
  WorkspaceDashboardOverview,
  WorkspaceDetailPayload,
  WorkspaceFlashcardDeck,
  WorkspaceFlashcardItem,
  WorkspaceIconKey,
  WorkspaceMaterialHighlight,
  WorkspaceMindMapNode,
  WorkspaceMindMapRecord,
  WorkspaceNoteRecord,
  WorkspacePlannerTask,
  WorkspaceQuizAttempt,
  WorkspaceQuizQuestion,
  WorkspaceQuizRecord,
  WorkspaceRecord,
  WorkspaceSummaryRecord,
  WorkspaceTaskPriority,
  WorkspaceTaskStatus,
} from "@/lib/workspace-types";
import type { GlobalSearchHit, GlobalSearchHitKind } from "@/lib/global-search";

export type { GlobalSearchHit, GlobalSearchHitKind };

import type { MobileNavCustomization } from "@/lib/mobile-nav";
import type {
  NotificationKind,
  NotificationPreferences,
  PushSubscriptionPayload,
  StoredNotificationRecord,
} from "@/lib/notifications";
import type {
  DueFlashcardQueueItem,
  UnifiedStudyQueue,
} from "@/lib/spaced-repetition";
import type {
  OnboardingFormValues,
  StudentStudyProfile,
} from "@/lib/onboarding-profile";
import type {
  BillingCadence,
  PlanTier,
  PlanUsageSummary,
  QuotaKind,
  UpiUpgradeRequest,
} from "@/lib/plan-usage";
import type { SavedAiSummaryItem } from "@/lib/summariser-history";
import {
  resolveAffectedCacheDomains,
  shouldInvalidateCacheKey,
} from "@/lib/api-cache";
import type {
  GroupChallengeQuestion,
  GroupChallengeSubmission,
  GroupLiveSession,
  GroupLiveSessionMode,
  GroupLiveSessionStatus,
  GroupPresenceStatus,
  GroupQuizChallenge,
  GroupRoomPresenceEntry,
  GroupSessionAction,
} from "@/lib/group-room";

export type {
  DueFlashcardQueueItem,
  UnifiedStudyQueue,
  NotificationKind,
  NotificationPreferences,
  PushSubscriptionPayload,
  StoredNotificationRecord,
  OnboardingFormValues,
  StudentStudyProfile,
  BillingCadence,
  PlanTier,
  PlanUsageSummary,
  QuotaKind,
  UpiUpgradeRequest,
  SavedAiSummaryItem,
  GroupChallengeQuestion,
  GroupChallengeSubmission,
  GroupLiveSession,
  GroupLiveSessionMode,
  GroupLiveSessionStatus,
  GroupPresenceStatus,
  GroupQuizChallenge,
  GroupRoomPresenceEntry,
  GroupSessionAction,
};
export type StudyQueueResponse = UnifiedStudyQueue;

export type WorkspaceStudyPackResult = {
  success: boolean;
  noteId?: string;
  noteTitle: string;
  summary: WorkspaceSummaryRecord | null;
  quiz: WorkspaceQuizRecord | null;
  deck: WorkspaceFlashcardDeck | null;
  partialErrors?: string[];
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  bio?: string;
  isAdmin?: boolean;
  suspended?: boolean;
  authProvider?: "google" | "local";
  preferences?: {
    language?: string;
    theme?: string;
    aiResponseLength?: string;
    plan?: PlanTier;
    demoTestTier?: PlanTier | null;
    mobileNavRoutes?: string[];
    mobileCustomization?: Partial<MobileNavCustomization>;
    notificationPrefs?: Partial<NotificationPreferences>;
    onboardingCompleted?: boolean;
    studyProfile?: StudentStudyProfile;
    dailyStudyGoalMinutes?: number;
    studyTimeByDate?: Record<string, number>;
    streakCompletedDates?: string[];
  };
};

export type NoteRecord = {
  _id: string;
  title: string;
  fileType: string;
  fileUrl: string;
  pageCount: number;
  extractedText?: string;
  createdAt: string;
};

export type QuizQuestion = {
  type: string;
  prompt: string;
  options?: string[];
  matchPairs?: { left: string; right: string }[];
  answer: string;
  explanation?: string;
};

export type QuizRecord = {
  _id: string;
  title: string;
  difficulty: string;
  noteId?: string;
  workspaceId?: string;
  questions: QuizQuestion[];
  attempts?: { score: number; takenAt: string }[];
};

export type StudySummary = {
  title?: string;
  quickOverview?: string;
  keyPoints?: string[];
  definitions?: { term: string; meaning: string }[];
  examTips?: string[];
  rememberThis?: string;
};

export type FlashcardSetRecord = {
  _id: string;
  name: string;
  cards: { question: string; answer: string; difficulty: string }[];
};

export type PlannerTaskRecord = {
  _id: string;
  title: string;
  status: "Pending" | "In Progress" | "Done";
  scheduledTime: string;
  dueDate?: string;
};

export type MindMapRecord = {
  _id: string;
  title: string;
  nodes: {
    id: string;
    label: string;
    parentId: string | null;
    detail?: string;
    keyPoints?: string[];
    examples?: string[];
  }[];
  createdAt?: string;
  updatedAt?: string;
};

export type StudyGroupRecord = {
  _id: string;
  name: string;
  description?: string;
  members: number;
  unread: number;
  role?: "admin" | "member";
  progress?: number;
  files?: number;
  tasksDone?: number;
  tasksTotal?: number;
  isActive?: boolean;
  onlineCount?: number;
  activeChallengeCount?: number;
  sessionStatus?: GroupLiveSessionStatus;
  updatedAt?: string;
};

export type GroupMember = {
  userId: string;
  name: string;
  email?: string;
  avatar?: string;
  role: "admin" | "member";
  joinedAt?: string;
};

export type GroupDetail = {
  _id: string;
  name: string;
  description: string;
  inviteCode: string;
  createdBy: string;
  isActive?: boolean;
  serverNow?: number;
  members: GroupMember[];
  stats: {
    members: number;
    files: number;
    tasksDone: number;
    tasksTotal: number;
    quizzes: number;
    activeChallenges: number;
    progress: number;
  };
  messages: {
    userId?: string;
    userName: string;
    role?: string;
    text: string;
    createdAt: string;
  }[];
  announcements: {
    title: string;
    body: string;
    authorName: string;
    createdAt: string;
  }[];
  files: {
    _id?: string;
    name: string;
    fileType: string;
    mimeType?: string;
    size: number;
    url: string;
    contentPreview?: string;
    uploaderName: string;
    createdAt: string;
  }[];
  tasks: {
    _id: string;
    title: string;
    dueDate: string;
    status: "Pending" | "In Progress" | "Done";
    assignedTo?: string;
  }[];
  plannerItems: { title: string; topic: string; scheduledAt: string }[];
  activities: { action: string; subject: string; userName: string; createdAt: string }[];
  leaderboard: { userName: string; quizTitle: string; score: number; createdAt: string }[];
  liveSession: GroupLiveSession;
  presence: GroupRoomPresenceEntry[];
  challenges: GroupQuizChallenge[];
  updatedAt?: string;
  createdAt?: string;
};

export type ProgressPayload = {
  stats: {
    studyHours: number;
    quizzesCompleted: number;
    flashcardsStudied: number;
    averageScore: number;
    notesCount: number;
    weakTopics: number;
    overallProgress: number;
  };
  recentActivity: { id?: string; action: string; subject: string; time: string }[];
  activityDates?: string[];
  weakTopicDetails: {
    quizId: string;
    topic: string;
    score: number;
    attemptCount?: number;
    difficulty?: "Easy" | "Medium" | "Hard";
    workspaceId?: string;
    workspaceName?: string;
    lastAttemptAt?: string;
  }[];
  trends: {
    studyHours: { day: string; value: number }[];
    quizzesCompleted: { day: string; value: number }[];
    flashcardsStudied: { day: string; value: number }[];
    averageScore: { day: string; value: number }[];
    activity: { day: string; value: number }[];
    studyTime: { day: string; value: number }[];
  };
  overviewBreakdown: { name: string; value: number; color: string }[];
};

const TOKEN_KEY = "studymind_token";
export const AUTH_UNAUTHORIZED_EVENT = "studyweb:unauthorized";
export const STUDYWEB_CONTENT_CREATED_EVENT = "studyweb:created";
export const STUDYWEB_STREAK_EXTENDED_EVENT = "studyweb:streak-extended";

export class ApiError extends Error {
  status: number;
  quotaExceeded?: boolean;
  quotaKind?: QuotaKind;
  usage?: PlanUsageSummary;
  constructor(
    status: number,
    message: string,
    extra?: {
      quotaExceeded?: boolean;
      quotaKind?: QuotaKind;
      usage?: PlanUsageSummary;
    }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.quotaExceeded = extra?.quotaExceeded;
    this.quotaKind = extra?.quotaKind;
    this.usage = extra?.usage;
  }
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

const inFlightGetRequests = new Map<string, Promise<unknown>>();
const shortGetCache = new Map<string, { expiresAt: number; data: unknown }>();
const swrMemoryCache = new Map<string, unknown>();
const SHORT_CACHE_TTL_MS = 3500;
const SWR_SESSION_PREFIX = "sw_api_swr_v1::";

function isCacheableGetPath(path: string): boolean {
  if (path.startsWith("/workspaces/search")) return false;
  return (
    path === "/auth/me" ||
    path === "/progress" ||
    path === "/study-queue" ||
    path === "/planner" ||
    path === "/planner/week" ||
    path === "/notes" ||
    path === "/quizzes" ||
    path.startsWith("/quizzes/") ||
    path === "/flashcards" ||
    path.startsWith("/flashcards/") ||
    path === "/mind-maps" ||
    path.startsWith("/mind-maps/") ||
    path === "/groups" ||
    /^\/groups\/[^/?]+$/.test(path) ||
    path === "/workspaces" ||
    path.startsWith("/workspaces?") ||
    /^\/workspaces\/[^/?]+$/.test(path)
  );
}

function buildCacheKey(path: string, tokenOverride?: string | null): string {
  const token = tokenOverride !== undefined ? tokenOverride : getToken();
  return `${token || "anon"}::${path}`;
}

function readSwrSession<T>(cacheKey: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${SWR_SESSION_PREFIX}${cacheKey}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSwrSession(cacheKey: string, data: unknown): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(data);
    if (serialized.length > 450_000) return;
    window.sessionStorage.setItem(`${SWR_SESSION_PREFIX}${cacheKey}`, serialized);
  } catch {
    // Ignore sessionStorage quota limits
  }
}

function clearAllApiCaches(): void {
  shortGetCache.clear();
  swrMemoryCache.clear();
  if (typeof window !== "undefined") {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(SWR_SESSION_PREFIX)) toRemove.push(k);
      }
      for (const k of toRemove) window.sessionStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
  }
}

function invalidateCachesForMutation(mutationPath: string): void {
  if (resolveAffectedCacheDomains(mutationPath) === "all") {
    clearAllApiCaches();
    return;
  }
  for (const key of shortGetCache.keys()) {
    if (shouldInvalidateCacheKey(key, mutationPath)) {
      shortGetCache.delete(key);
    }
  }
  for (const key of swrMemoryCache.keys()) {
    if (shouldInvalidateCacheKey(key, mutationPath)) {
      swrMemoryCache.delete(key);
    }
  }
  if (typeof window !== "undefined") {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(SWR_SESSION_PREFIX)) {
          const cacheKey = k.slice(SWR_SESSION_PREFIX.length);
          if (shouldInvalidateCacheKey(cacheKey, mutationPath)) {
            toRemove.push(k);
          }
        }
      }
      for (const k of toRemove) window.sessionStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
  }
}

export function invalidateApiCache(pathPrefix: string): void {
  invalidateCachesForMutation(pathPrefix);
}

export function peekCachedApi<T>(path: string): T | null {
  if (typeof window === "undefined" || !isCacheableGetPath(path)) return null;
  const cacheKey = buildCacheKey(path);
  if (swrMemoryCache.has(cacheKey)) {
    return swrMemoryCache.get(cacheKey) as T;
  }
  const fromSession = readSwrSession<T>(cacheKey);
  if (fromSession !== null) {
    swrMemoryCache.set(cacheKey, fromSession);
    return fromSession;
  }
  return null;
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  inFlightGetRequests.clear();
  clearAllApiCaches();
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const token = getToken();
  const cacheKey = buildCacheKey(path, token);

  if (method !== "GET" && method !== "HEAD") {
    invalidateCachesForMutation(path);
  } else if (typeof window !== "undefined") {
    const cached = shortGetCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    const existing = inFlightGetRequests.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const runRequest = async (): Promise<T> => {
    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch {
      throw new Error(
        "Cannot reach the StudyWeb API right now. Please refresh the page and try again."
      );
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (
        res.status === 401 &&
        typeof window !== "undefined" &&
        !path.startsWith("/auth/login") &&
        !path.startsWith("/auth/register") &&
        !path.startsWith("/auth/google") &&
        !path.startsWith("/auth/demo")
      ) {
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
      }
      throw new ApiError(res.status, data.message || "Request failed", {
        quotaExceeded: Boolean(data.quotaExceeded),
        quotaKind:
          data.quotaKind === "voice" || data.quotaKind === "ai"
            ? data.quotaKind
            : undefined,
        usage:
          data.usage && typeof data.usage === "object"
            ? (data.usage as PlanUsageSummary)
            : undefined,
      });
    }

    if (
      method === "POST" &&
      typeof window !== "undefined" &&
      (path.startsWith("/notes/upload") ||
        path.startsWith("/ai/summarise") ||
        path.startsWith("/ai/generate-") ||
        path.startsWith("/ai/practice-weak-topic") ||
        path === "/workspaces" ||
        /^\/workspaces\/[^/]+\/(study-pack|notes|summaries\/generate|quizzes|flashcards|mind-maps)/.test(
          path
        ))
    ) {
      window.dispatchEvent(
        new CustomEvent(STUDYWEB_CONTENT_CREATED_EVENT, { detail: { path } })
      );
    }

    if (
      method === "GET" &&
      typeof window !== "undefined" &&
      isCacheableGetPath(path)
    ) {
      shortGetCache.set(cacheKey, {
        expiresAt: Date.now() + SHORT_CACHE_TTL_MS,
        data,
      });
      swrMemoryCache.set(cacheKey, data);
      writeSwrSession(cacheKey, data);
    }
    return data as T;
  };

  if (method === "GET" && typeof window !== "undefined") {
    const promise = runRequest().finally(() => {
      inFlightGetRequests.delete(cacheKey);
    });
    inFlightGetRequests.set(cacheKey, promise);
    return promise;
  }

  return runRequest();
}

export const authApi = {
  demo: () =>
    api<{ token: string; user: ApiUser; demo?: boolean }>("/auth/demo", {
      method: "POST",
    }),
  register: (body: { name: string; email: string; password: string }) =>
    api<{ token: string; user: ApiUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    api<{ token: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  google: (credential: string) =>
    api<{ token: string; user: ApiUser }>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),
  me: () => api<{ user: ApiUser }>("/auth/me"),
  updateProfile: (body: Record<string, unknown>) =>
    api<{ user: ApiUser; goalNewlyCompleted?: boolean }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  completeOnboarding: (body: OnboardingFormValues) =>
    api<{ user: ApiUser }>("/auth/onboarding", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteAccount: () =>
    api<{ success: boolean; message?: string }>("/auth/me", {
      method: "DELETE",
    }),
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append("avatar", file);
    return api<{ user: ApiUser }>("/auth/me/avatar", { method: "POST", body: form });
  },
  forgotPassword: (email: string) =>
    api<{
      message: string;
      emailDeliveryConfigured: boolean;
      resetPath?: string;
    }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (body: { token: string; password: string }) =>
    api<{ success: boolean; message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

export const notesApi = {
  list: () => api<{ notes: NoteRecord[] }>("/notes"),
  upload: (file: File, title?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (title) form.append("title", title);
    return api<{ note: NoteRecord }>("/notes/upload", { method: "POST", body: form });
  },
  remove: (id: string) => api<{ success: boolean }>(`/notes/${id}`, { method: "DELETE" }),
};

export const aiApi = {
  chat: (
    message: string,
    context?: string | { workspaceId?: string; noteId?: string },
    history?: { role: "user" | "assistant"; content: string }[]
  ) => {
    const payload =
      typeof context === "object" && context !== null
        ? {
            message,
            workspaceId: context.workspaceId || undefined,
            noteId: context.noteId || undefined,
            history,
          }
        : {
            message,
            noteId: context || undefined,
            history,
          };
    return api<{
      reply: string;
      sources: { title: string; excerpt: string }[];
      model?: string;
      workspaceName?: string;
      materialCount?: number;
    }>("/ai/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  explain: (payload: {
    message: string;
    workspaceId?: string;
    history?: { role: "user" | "assistant"; content: string }[];
  }) =>
    api<{
      reply: string;
      mode: "ai" | "local";
      model?: string;
    }>("/ai/explain", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  transcribe: (audio: Blob) => {
    const form = new FormData();
    const type = (audio.type || "audio/webm").split(";")[0] || "audio/webm";
    const ext = type.includes("wav")
      ? "wav"
      : type.includes("mp4")
        ? "mp4"
        : type.includes("ogg")
          ? "ogg"
          : "webm";
    form.append("audio", new Blob([audio], { type }), `speech.${ext}`);
    return api<{ text: string }>("/ai/transcribe", { method: "POST", body: form });
  },
  summarise: (payload: { text?: string; noteId?: string; workspaceId?: string }) =>
    api<{ summary: StudySummary; format: "structured" | "text"; usage?: PlanUsageSummary }>(
      "/ai/summarise",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  generateQuiz: (
    noteIdOrOptions?:
      | string
      | {
          workspaceId?: string;
          noteId?: string;
          difficulty?: string;
          questionCount?: number;
          questionTypes?: QuizQuestionType[];
          chatContext?: string;
          chatThreadTitle?: string;
        },
    difficulty?: string,
    options?: {
      questionCount?: number;
      questionTypes?: QuizQuestionType[];
      chatContext?: string;
      chatThreadTitle?: string;
    }
  ) => {
    const payload =
      typeof noteIdOrOptions === "object" && noteIdOrOptions !== null
        ? {
            workspaceId: noteIdOrOptions.workspaceId || undefined,
            noteId: noteIdOrOptions.noteId || undefined,
            difficulty: noteIdOrOptions.difficulty,
            questionCount: noteIdOrOptions.questionCount,
            questionTypes: noteIdOrOptions.questionTypes,
            chatContext: noteIdOrOptions.chatContext,
            chatThreadTitle: noteIdOrOptions.chatThreadTitle,
          }
        : {
            noteId: noteIdOrOptions || undefined,
            difficulty,
            questionCount: options?.questionCount,
            questionTypes: options?.questionTypes,
            chatContext: options?.chatContext,
            chatThreadTitle: options?.chatThreadTitle,
          };
    return api<{ quiz: QuizRecord }>("/ai/generate-quiz", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  generateFlashcards: (
    noteIdOrOptions: string | { workspaceId?: string; noteId?: string; cardCount?: number }
  ) => {
    const payload =
      typeof noteIdOrOptions === "string"
        ? { noteId: noteIdOrOptions }
        : {
            workspaceId: noteIdOrOptions.workspaceId || undefined,
            noteId: noteIdOrOptions.noteId || undefined,
            cardCount: noteIdOrOptions.cardCount,
          };
    return api<{ set: FlashcardSetRecord }>("/ai/generate-flashcards", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  generateMindMap: (
    noteIdOrOptions:
      | string
      | {
          workspaceId?: string;
          noteId?: string;
          title?: string;
          focusTopic?: string;
          text?: string;
        }
  ) => {
    const payload =
      typeof noteIdOrOptions === "string"
        ? { noteId: noteIdOrOptions }
        : {
            workspaceId: noteIdOrOptions.workspaceId || undefined,
            noteId: noteIdOrOptions.noteId || undefined,
            title: noteIdOrOptions.title || undefined,
            focusTopic: noteIdOrOptions.focusTopic || undefined,
            text: noteIdOrOptions.text || undefined,
          };
    return api<{ map: MindMapRecord }>("/ai/generate-mind-map", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  practiceWeakTopic: (payload: {
    quizId?: string;
    topic: string;
    workspaceId?: string;
    score?: number;
    missedItems?: { prompt: string; userAnswer?: string; expectedAnswer?: string }[];
  }) =>
    api<{ quiz: QuizRecord }>("/ai/practice-weak-topic", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const quizzesApi = {
  peekList: () => peekCachedApi<{ quizzes: QuizRecord[] }>("/quizzes"),
  peekGet: (id: string) => peekCachedApi<{ quiz: QuizRecord }>(`/quizzes/${id}`),
  list: () => api<{ quizzes: QuizRecord[] }>("/quizzes"),
  get: (id: string) => api<{ quiz: QuizRecord }>(`/quizzes/${id}`),
  submit: (id: string, answers: string[]) =>
    api<{
      score: number;
      results: {
        index: number;
        correct: boolean;
        points: number;
        expected: string;
        explanation?: string;
      }[];
    }>(`/quizzes/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  regenerate: (id: string) =>
    api<{ quiz: QuizRecord }>(`/quizzes/${id}/regenerate`, { method: "POST" }),
  delete: (id: string) =>
    api<{ success: boolean }>(`/quizzes/${id}`, { method: "DELETE" }),
};

export const flashcardsApi = {
  peekList: () => peekCachedApi<{ sets: FlashcardSetRecord[] }>("/flashcards"),
  peekGet: (id: string) => peekCachedApi<{ set: FlashcardSetRecord }>(`/flashcards/${id}`),
  list: () => api<{ sets: FlashcardSetRecord[] }>("/flashcards"),
  get: (id: string) => api<{ set: FlashcardSetRecord }>(`/flashcards/${id}`),
  delete: (id: string) =>
    api<{ success: boolean }>(`/flashcards/${id}`, { method: "DELETE" }),
};

export const studyQueueApi = {
  peek: () => peekCachedApi<UnifiedStudyQueue>("/study-queue"),
  get: () => api<UnifiedStudyQueue>("/study-queue"),
};

export type StudyTimeSyncResponse = {
  dateKey: string;
  studiedSeconds: number;
  goalMinutes: number;
  goalCompleted: boolean;
  newlyCompleted: boolean;
  user: ApiUser;
};

export const progressApi = {
  peek: () => peekCachedApi<ProgressPayload>("/progress"),
  get: () => api<ProgressPayload>("/progress"),
  recordStudyTime: (body: { dateKey: string; deltaSeconds: number }) =>
    api<StudyTimeSyncResponse>("/progress/study-time", {
      method: "POST",
      body: JSON.stringify(body),
      keepalive: true,
    }),
  clearActivities: () =>
    api<{ success: boolean }>("/progress/activities", { method: "DELETE" }),
};

export const billingApi = {
  peekUsage: () => peekCachedApi<{ usage: PlanUsageSummary }>("/billing/usage"),
  getUsage: () => api<{ usage: PlanUsageSummary }>("/billing/usage"),
  submitUpiRequest: (body: {
    utr: string;
    planId: "pro" | "squad";
    billingCycle: BillingCadence;
    note?: string;
    idempotencyKey?: string;
  }) =>
    api<{ request: UpiUpgradeRequest; usage: PlanUsageSummary }>(
      "/billing/upi-request",
      {
        method: "POST",
        headers: body.idempotencyKey
          ? { "Idempotency-Key": body.idempotencyKey }
          : undefined,
        body: JSON.stringify(body),
      }
    ),
  setDemoTier: (tier: PlanTier | null) =>
    api<{ usage: PlanUsageSummary; user: ApiUser }>("/billing/demo-tier", {
      method: "POST",
      body: JSON.stringify({ tier }),
    }),
  consumeVoiceSession: () =>
    api<{ usage: PlanUsageSummary }>("/billing/consume-voice", {
      method: "POST",
    }),
};

export const summariesApi = {
  peekList: () => peekCachedApi<{ summaries: SavedAiSummaryItem[] }>("/summaries"),
  list: () => api<{ summaries: SavedAiSummaryItem[] }>("/summaries"),
  save: (item: SavedAiSummaryItem) =>
    api<{ summary: SavedAiSummaryItem; summaries: SavedAiSummaryItem[] }>(
      "/summaries",
      {
        method: "POST",
        body: JSON.stringify({ item }),
      }
    ),
  remove: (id: string) =>
    api<{ success: boolean; summaries: SavedAiSummaryItem[] }>(
      `/summaries/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    ),
};

export const plannerApi = {
  peekToday: () => peekCachedApi<{ tasks: PlannerTaskRecord[] }>("/planner"),
  peekWeek: () => peekCachedApi<{ tasks: PlannerTaskRecord[] }>("/planner/week"),
  listToday: () => api<{ tasks: PlannerTaskRecord[] }>("/planner"),
  listWeek: () => api<{ tasks: PlannerTaskRecord[] }>("/planner/week"),
  create: (body: Partial<PlannerTaskRecord>) =>
    api<{ task: PlannerTaskRecord }>("/planner", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  update: (id: string, body: Partial<PlannerTaskRecord>) =>
    api<{ task: PlannerTaskRecord }>(`/planner/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    api<{ success: boolean }>(`/planner/${id}`, { method: "DELETE" }),
};

export const notificationsApi = {
  getVapidPublicKey: () =>
    api<{ publicKey: string }>("/notifications/vapid-public-key"),
  subscribe: (subscription: PushSubscriptionPayload) =>
    api<{ subscribed: boolean; count: number }>("/notifications/subscribe", {
      method: "POST",
      body: JSON.stringify({
        subscription,
        timezoneOffsetMinutes:
          typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0,
      }),
    }),
  unsubscribe: (endpoint?: string) =>
    api<{ subscribed: boolean; count: number }>("/notifications/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    }),
  sync: () =>
    api<{
      notifications: StoredNotificationRecord[];
      todayTasks: PlannerTaskRecord[];
      newlyTriggeredCount: number;
      pushSubscriptionCount: number;
    }>("/notifications/sync", {
      method: "POST",
      body: JSON.stringify({
        timezoneOffsetMinutes:
          typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0,
      }),
    }),
  send: (body: {
    action: string;
    subject: string;
    href?: string;
    kind?: NotificationKind;
    ctaLabel?: string;
  }) =>
    api<{
      notification: StoredNotificationRecord;
      sentPushCount: number;
      totalSubscriptions: number;
    }>("/notifications/send", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  testPush: () =>
    api<{
      ok: boolean;
      notification: StoredNotificationRecord;
      sentPushCount: number;
      totalSubscriptions: number;
    }>("/notifications/test", { method: "POST" }),
  clearAll: () =>
    api<{ success: boolean }>("/notifications", { method: "DELETE" }),
};

export const mindMapsApi = {
  peekList: () => peekCachedApi<{ maps: MindMapRecord[] }>("/mind-maps"),
  peekGet: (id: string) => peekCachedApi<{ map: MindMapRecord }>(`/mind-maps/${id}`),
  list: () => api<{ maps: MindMapRecord[] }>("/mind-maps"),
  get: (id: string) => api<{ map: MindMapRecord }>(`/mind-maps/${id}`),
  update: (id: string, body: { nodes?: MindMapRecord["nodes"]; title?: string }) =>
    api<{ map: MindMapRecord }>(`/mind-maps/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    api<{ success: boolean }>(`/mind-maps/${id}`, { method: "DELETE" }),
};

export const groupsApi = {
  peekList: () => peekCachedApi<{ groups: StudyGroupRecord[] }>("/groups"),
  peekGet: (id: string) => peekCachedApi<{ group: GroupDetail }>(`/groups/${id}`),
  list: () => api<{ groups: StudyGroupRecord[] }>("/groups"),
  get: (id: string) => api<{ group: GroupDetail }>(`/groups/${id}`),
  streamUrl: (id: string) => {
    const token = getToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : "";
    return `${API_URL}/groups/${id}/stream${qs}`;
  },
  fileDownloadUrl: (groupId: string, fileId: string) => {
    const token = getToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : "";
    return `${API_URL}/groups/${groupId}/files/${encodeURIComponent(fileId)}/download${qs}`;
  },
  delete: (id: string) =>
    api<{ removed: "group" | "membership" }>(`/groups/${id}`, { method: "DELETE" }),
  create: (body: { name: string; description?: string }) =>
    api<{ group: GroupDetail }>("/groups", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  join: (inviteCode: string) =>
    api<{ group: GroupDetail }>("/groups/join", {
      method: "POST",
      body: JSON.stringify({ inviteCode }),
    }),
  invite: (id: string) =>
    api<{ inviteCode: string; inviteUrl: string }>(`/groups/${id}/invite`),
  heartbeatPresence: (
    id: string,
    status: GroupPresenceStatus = "online",
    action: "heartbeat" | "leave" = "heartbeat"
  ) =>
    api<{ presence: GroupRoomPresenceEntry[]; serverNow: number }>(
      `/groups/${id}/presence`,
      {
        method: "POST",
        body: JSON.stringify({ status, action }),
        keepalive: action === "leave",
      }
    ),
  updateLiveSession: (
    id: string,
    body: {
      action: GroupSessionAction;
      mode?: GroupLiveSessionMode;
      durationMinutes?: number;
    }
  ) =>
    api<{
      liveSession: GroupLiveSession;
      presence: GroupRoomPresenceEntry[];
      serverNow: number;
    }>(`/groups/${id}/session`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  sendMessage: (id: string, text: string) =>
    api<{ messages: GroupDetail["messages"] }>(`/groups/${id}/messages`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  addAnnouncement: (id: string, body: { title: string; body: string }) =>
    api<{ announcements: GroupDetail["announcements"] }>(`/groups/${id}/announcements`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  uploadFile: (id: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<{ files: GroupDetail["files"] }>(`/groups/${id}/files`, {
      method: "POST",
      body: fd,
    });
  },
  shareTextNote: (id: string, body: { name: string; content: string }) =>
    api<{ files: GroupDetail["files"] }>(`/groups/${id}/files`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createTask: (
    id: string,
    body: { title: string; dueDate?: string; status?: string; assignedTo?: string }
  ) =>
    api<{ tasks: GroupDetail["tasks"] }>(`/groups/${id}/tasks`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateTask: (
    id: string,
    taskId: string,
    body: Partial<{ title: string; dueDate: string; status: string; assignedTo: string }>
  ) =>
    api<{ tasks: GroupDetail["tasks"] }>(`/groups/${id}/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  addPlannerItem: (id: string, body: { title: string; topic?: string; scheduledAt?: string }) =>
    api<{ plannerItems: GroupDetail["plannerItems"] }>(`/groups/${id}/planner`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  recordQuizScore: (id: string, body: { quizTitle: string; score: number }) =>
    api<{ leaderboard: GroupDetail["leaderboard"] }>(`/groups/${id}/quiz-scores`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createChallenge: (
    id: string,
    body: {
      mode: "quiz" | "template" | "custom" | "ai_topic";
      title?: string;
      difficulty?: "Easy" | "Medium" | "Hard";
      sourceQuizId?: string;
      templateId?: string;
      topic?: string;
      questions?: {
        type?: string;
        prompt: string;
        options?: string[];
        answer: string;
        explanation?: string;
      }[];
    }
  ) =>
    api<{ challenge: GroupQuizChallenge; challenges: GroupQuizChallenge[] }>(
      `/groups/${id}/challenges`,
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    ),
  getChallenge: (groupId: string, challengeId: string) =>
    api<{
      groupName: string;
      challenge: GroupQuizChallenge;
      mySubmission: GroupChallengeSubmission | null;
      serverNow: number;
    }>(`/groups/${groupId}/challenges/${challengeId}`),
  submitChallenge: (
    groupId: string,
    challengeId: string,
    body: { answers: string[]; durationSeconds: number }
  ) =>
    api<{
      score: number;
      correctCount: number;
      totalQuestions: number;
      durationSeconds: number;
      results: {
        index: number;
        correct: boolean;
        points: number;
        expected: string;
        explanation?: string;
      }[];
      leaderboard: GroupChallengeSubmission[];
      challenge: GroupQuizChallenge;
    }>(`/groups/${groupId}/challenges/${challengeId}/submit`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteChallenge: (groupId: string, challengeId: string) =>
    api<{ challenges: GroupQuizChallenge[] }>(
      `/groups/${groupId}/challenges/${challengeId}`,
      { method: "DELETE" }
    ),
};

export const workspacesApi = {
  peekList: (params?: {
    search?: string;
    archived?: "active" | "archived" | "all";
    subject?: string;
    sort?: "modified" | "created" | "alpha";
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.archived) qs.set("archived", params.archived);
    if (params?.subject) qs.set("subject", params.subject);
    if (params?.sort) qs.set("sort", params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return peekCachedApi<{
      overview: WorkspaceDashboardOverview;
      workspaces: WorkspaceCardSummary[];
      subjects: string[];
    }>(`/workspaces${suffix}`);
  },
  peekGet: (id: string) => peekCachedApi<WorkspaceDetailPayload>(`/workspaces/${id}`),
  list: (params?: {
    search?: string;
    archived?: "active" | "archived" | "all";
    subject?: string;
    sort?: "modified" | "created" | "alpha";
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.archived) qs.set("archived", params.archived);
    if (params?.subject) qs.set("subject", params.subject);
    if (params?.sort) qs.set("sort", params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return api<{
      overview: WorkspaceDashboardOverview;
      workspaces: WorkspaceCardSummary[];
      subjects: string[];
    }>(`/workspaces${suffix}`);
  },
  get: (id: string) => api<WorkspaceDetailPayload>(`/workspaces/${id}`),
  search: (query: string) =>
    api<{ success: boolean; query: string; total: number; results: GlobalSearchHit[] }>(
      `/workspaces/search?q=${encodeURIComponent(query)}`
    ),
  analyze: (workspaceId: string, body?: { force?: boolean }) =>
    api<{ analysis: WorkspaceAnalysisRecord; workspace: WorkspaceRecord }>(
      `/workspaces/${workspaceId}/analyze`,
      {
        method: "POST",
        body: JSON.stringify(body || {}),
      }
    ),
  generateStudyPack: (
    workspaceId: string,
    body: {
      noteId?: string;
      format?: SummaryFormat;
      difficulty?: "Easy" | "Medium" | "Hard";
      questionCount?: number;
      cardCount?: number;
    }
  ) =>
    api<WorkspaceStudyPackResult>(`/workspaces/${workspaceId}/study-pack`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  exportWorkspace: async (workspaceId: string, workspaceName: string) => {
    const token = getToken();
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${API_URL}/workspaces/${workspaceId}/export`, { headers });
    if (!res.ok) throw new Error("Failed to export workspace");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${workspaceName.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_study_pack.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
  importWorkspace: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ workspace: WorkspaceRecord }>("/workspaces/import", {
      method: "POST",
      body: form,
    });
  },
  create: (input: {
    name: string;
    subject?: string;
    topic?: string;
    description?: string;
    icon?: WorkspaceIconKey;
    color?: WorkspaceColorKey;
    coverImage?: string;
    file?: File | null;
    materialText?: string;
    existingNoteIds?: string[];
  }) => {
    if (input.file) {
      const form = new FormData();
      form.append("name", input.name);
      if (input.subject) form.append("subject", input.subject);
      if (input.topic) form.append("topic", input.topic);
      if (input.description) form.append("description", input.description);
      if (input.icon) form.append("icon", input.icon);
      if (input.color) form.append("color", input.color);
      if (input.coverImage) form.append("coverImage", input.coverImage);
      if (input.materialText) form.append("materialText", input.materialText);
      if (input.existingNoteIds?.length) {
        form.append("existingNoteIds", JSON.stringify(input.existingNoteIds));
      }
      form.append("file", input.file);
      return api<{ workspace: WorkspaceRecord }>("/workspaces", {
        method: "POST",
        body: form,
      });
    }
    return api<{ workspace: WorkspaceRecord }>("/workspaces", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  update: (
    id: string,
    patch: Partial<{
      name: string;
      subject: string;
      topic: string;
      description: string;
      icon: WorkspaceIconKey;
      color: WorkspaceColorKey;
      coverImage: string;
      archived: boolean;
    }>
  ) =>
    api<{ workspace: WorkspaceRecord; card: WorkspaceCardSummary }>(`/workspaces/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  duplicate: (id: string) =>
    api<{ workspace: WorkspaceRecord; card: WorkspaceCardSummary }>(
      `/workspaces/${id}/duplicate`,
      { method: "POST" }
    ),
  remove: (id: string) =>
    api<{ success: boolean }>(`/workspaces/${id}`, { method: "DELETE" }),

  // Notes & Materials
  createNote: (
    workspaceId: string,
    body: { title: string; content?: string; tags?: string[]; pinned?: boolean; favorite?: boolean }
  ) =>
    api<{ note: WorkspaceNoteRecord }>(`/workspaces/${workspaceId}/notes`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  uploadMaterial: (
    workspaceId: string,
    file: File,
    title?: string,
    signal?: AbortSignal
  ) => {
    const form = new FormData();
    form.append("file", file);
    if (title) form.append("title", title);
    return api<{
      note: WorkspaceNoteRecord;
      analysis?: WorkspaceAnalysisRecord | null;
      summary?: WorkspaceSummaryRecord | null;
    }>(`/workspaces/${workspaceId}/notes/upload`, {
      method: "POST",
      body: form,
      signal,
    });
  },
  uploadUrl: (
    workspaceId: string,
    url: string,
    title?: string,
    signal?: AbortSignal
  ) =>
    api<{
      note: WorkspaceNoteRecord;
      analysis?: WorkspaceAnalysisRecord | null;
      summary?: WorkspaceSummaryRecord | null;
    }>(`/workspaces/${workspaceId}/notes/url`, {
      method: "POST",
      body: JSON.stringify({ url, title }),
      signal,
    }),
  updateNote: (
    workspaceId: string,
    noteId: string,
    patch: {
      title?: string;
      content?: string;
      pinned?: boolean;
      favorite?: boolean;
      tags?: string[];
      highlights?: WorkspaceMaterialHighlight[];
      recordHistory?: boolean;
    }
  ) =>
    api<{ note: WorkspaceNoteRecord }>(`/workspaces/${workspaceId}/notes/${noteId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteNote: (workspaceId: string, noteId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/notes/${noteId}`, {
      method: "DELETE",
    }),
  processLecture: (
    workspaceId: string,
    body: {
      audio?: Blob | File | null;
      title?: string;
      transcript?: string;
      durationSeconds?: number;
      generateAiNotes?: boolean;
    }
  ) => {
    const form = new FormData();
    if (body.audio) {
      const mime = (body.audio.type || "audio/webm").split(";")[0] || "audio/webm";
      const ext = mime.includes("wav")
        ? "wav"
        : mime.includes("mp4") || mime.includes("m4a")
          ? "m4a"
          : mime.includes("ogg")
            ? "ogg"
            : mime.includes("mpeg") || mime.includes("mp3")
              ? "mp3"
              : "webm";
      form.append(
        "audio",
        body.audio instanceof File ? body.audio : new Blob([body.audio], { type: mime }),
        `lecture-recording.${ext}`
      );
    }
    if (body.title) form.append("title", body.title);
    if (body.transcript) form.append("transcript", body.transcript);
    if (typeof body.durationSeconds === "number") {
      form.append("durationSeconds", String(Math.max(0, Math.round(body.durationSeconds))));
    }
    form.append("generateAiNotes", body.generateAiNotes === false ? "false" : "true");
    return api<{
      success: boolean;
      audioNote: WorkspaceNoteRecord | null;
      lectureNote: WorkspaceNoteRecord | null;
      transcript: string;
      aiGenerated: boolean;
      usage?: PlanUsageSummary;
      aiNotice?: string;
    }>(`/workspaces/${workspaceId}/lectures/process`, {
      method: "POST",
      body: form,
    });
  },

  // Summaries
  generateSummary: (
    workspaceId: string,
    body: { noteIds?: string[]; customText?: string; format: SummaryFormat; title?: string }
  ) =>
    api<{ summary: WorkspaceSummaryRecord }>(`/workspaces/${workspaceId}/summaries/generate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateSummary: (
    workspaceId: string,
    summaryId: string,
    patch: { title?: string; content?: string; format?: SummaryFormat }
  ) =>
    api<{ summary: WorkspaceSummaryRecord }>(`/workspaces/${workspaceId}/summaries/${summaryId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteSummary: (workspaceId: string, summaryId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/summaries/${summaryId}`, {
      method: "DELETE",
    }),

  // Quizzes
  generateQuiz: (
    workspaceId: string,
    body: {
      noteIds?: string[];
      summaryId?: string;
      customText?: string;
      chatContext?: string;
      chatThreadTitle?: string;
      difficulty?: "Easy" | "Medium" | "Hard";
      questionTypes?: QuizQuestionType[];
      questionCount?: number;
      title?: string;
    }
  ) =>
    api<{ quiz: WorkspaceQuizRecord }>(`/workspaces/${workspaceId}/quizzes/generate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createQuiz: (
    workspaceId: string,
    body: {
      title: string;
      difficulty?: "Easy" | "Medium" | "Hard";
      questions: Partial<WorkspaceQuizQuestion>[];
    }
  ) =>
    api<{ quiz: WorkspaceQuizRecord }>(`/workspaces/${workspaceId}/quizzes`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  submitQuizAttempt: (workspaceId: string, quizId: string, answers: string[]) =>
    api<{ attempt: WorkspaceQuizAttempt }>(
      `/workspaces/${workspaceId}/quizzes/${quizId}/attempt`,
      {
        method: "POST",
        body: JSON.stringify({ answers }),
      }
    ),
  retestMissedQuestions: (
    workspaceId: string,
    quizId: string,
    missedItems: { prompt: string; userAnswer?: string; expectedAnswer?: string }[]
  ) =>
    api<{ quiz: WorkspaceQuizRecord }>(
      `/workspaces/${workspaceId}/quizzes/${quizId}/retest`,
      {
        method: "POST",
        body: JSON.stringify({ missedItems }),
      }
    ),
  deleteQuiz: (workspaceId: string, quizId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/quizzes/${quizId}`, {
      method: "DELETE",
    }),

  // Flashcards
  generateFlashcards: (
    workspaceId: string,
    body: {
      noteIds?: string[];
      summaryId?: string;
      customText?: string;
      name?: string;
      cardCount?: number;
    }
  ) =>
    api<{ deck: WorkspaceFlashcardDeck }>(`/workspaces/${workspaceId}/flashcards/generate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createFlashcardDeck: (
    workspaceId: string,
    body: {
      name: string;
      subject?: string;
      cards: { question: string; answer: string; difficulty?: "easy" | "medium" | "hard" }[];
    }
  ) =>
    api<{ deck: WorkspaceFlashcardDeck }>(`/workspaces/${workspaceId}/flashcards`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateFlashcardDeck: (
    workspaceId: string,
    deckId: string,
    patch: { name?: string; subject?: string; cards?: WorkspaceFlashcardItem[] }
  ) =>
    api<{ deck: WorkspaceFlashcardDeck }>(`/workspaces/${workspaceId}/flashcards/${deckId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  reviewFlashcard: (
    workspaceId: string,
    deckId: string,
    cardId: string,
    rating: "known" | "difficult"
  ) =>
    api<{ deck: WorkspaceFlashcardDeck }>(
      `/workspaces/${workspaceId}/flashcards/${deckId}/review`,
      {
        method: "POST",
        body: JSON.stringify({ cardId, rating }),
      }
    ),
  deleteFlashcardDeck: (workspaceId: string, deckId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/flashcards/${deckId}`, {
      method: "DELETE",
    }),

  // Planner
  createTask: (
    workspaceId: string,
    body: {
      title: string;
      description?: string;
      dueDate?: string;
      scheduledTime?: string;
      priority?: WorkspaceTaskPriority;
      status?: WorkspaceTaskStatus;
    }
  ) =>
    api<{ task: WorkspacePlannerTask }>(`/workspaces/${workspaceId}/planner`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateTask: (
    workspaceId: string,
    taskId: string,
    patch: Partial<{
      title: string;
      description: string;
      status: WorkspaceTaskStatus;
      priority: WorkspaceTaskPriority;
      dueDate: string;
      scheduledTime: string;
    }>
  ) =>
    api<{ task: WorkspacePlannerTask }>(`/workspaces/${workspaceId}/planner/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteTask: (workspaceId: string, taskId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/planner/${taskId}`, {
      method: "DELETE",
    }),

  // Mind Maps
  generateMindMap: (
    workspaceId: string,
    body: { noteIds?: string[]; summaryId?: string; customText?: string; title?: string }
  ) =>
    api<{ map: WorkspaceMindMapRecord }>(`/workspaces/${workspaceId}/mind-maps/generate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createMindMap: (
    workspaceId: string,
    body: { title: string; rootLabel?: string; nodes?: WorkspaceMindMapNode[] }
  ) =>
    api<{ map: WorkspaceMindMapRecord }>(`/workspaces/${workspaceId}/mind-maps`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateMindMap: (
    workspaceId: string,
    mapId: string,
    patch: { title?: string; nodes?: WorkspaceMindMapNode[] }
  ) =>
    api<{ map: WorkspaceMindMapRecord }>(`/workspaces/${workspaceId}/mind-maps/${mapId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteMindMap: (workspaceId: string, mapId: string) =>
    api<{ success: boolean }>(`/workspaces/${workspaceId}/mind-maps/${mapId}`, {
      method: "DELETE",
    }),
};

export type AdminOverviewMetrics = {
  totalUsers: number;
  proUsers: number;
  freeUsers: number;
  pendingUpiCount: number;
  aiUsedToday: number;
  voiceUsedToday: number;
  suspendedUsers: number;
};

export type AdminOverviewUser = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  authProvider?: "google" | "local";
  isAdmin: boolean;
  suspended: boolean;
  planTier: PlanTier;
  effectiveTier: PlanTier;
  streak: number;
  longestStreak: number;
  workspacesCount: number;
  quizzesCount: number;
  usage: PlanUsageSummary;
  upiRequests: UpiUpgradeRequest[];
  lastActiveAt: string | null;
  createdAt?: string;
};

export type AdminUpiRequestRecord = UpiUpgradeRequest & {
  userId: string;
  userName: string;
  userEmail: string;
  userPlanTier: PlanTier;
};

export type AdminOverviewResponse = {
  metrics: AdminOverviewMetrics;
  users: AdminOverviewUser[];
  upiRequests: AdminUpiRequestRecord[];
};

export type AdminUpdateUserPayload = {
  planTier?: PlanTier;
  addAiCredits?: number;
  addVoiceCredits?: number;
  bonusAiCredits?: number;
  bonusVoiceCredits?: number;
  resetDailyQuota?: boolean;
  suspended?: boolean;
};

export const adminApi = {
  getOverview: () => api<AdminOverviewResponse>("/admin/overview"),
  updateUser: (userId: string, payload: AdminUpdateUserPayload) =>
    api<{ success: boolean; user: ApiUser; usage: PlanUsageSummary }>(
      `/admin/users/${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),
  deleteUser: (userId: string) =>
    api<{ success: true; deletedUserId: string }>(
      `/admin/users/${encodeURIComponent(userId)}`,
      { method: "DELETE" }
    ),
  reviewUpiRequest: (
    requestId: string,
    userId: string,
    action: "approve" | "reject"
  ) =>
    api<{
      success: boolean;
      request: UpiUpgradeRequest;
      usage: PlanUsageSummary;
      user: ApiUser;
    }>(`/admin/upi-requests/${encodeURIComponent(requestId)}`, {
      method: "PATCH",
      body: JSON.stringify({ userId, action }),
    }),
};

