import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  hashPasswordScrypt,
  isSupabaseConfigured,
  normalizeNoteFileType,
  signJwt,
  signPasswordResetToken,
  supabaseDb,
  SupabaseAppError,
  verifyJwt,
  verifyPasswordResetToken,
  verifyPasswordScrypt,
  type DbActivity,
  type DbFlashcardSet,
  type DbGroupRow,
  type DbMindMap,
  type DbPlannerTask,
  type DbQuiz,
  type DbUser,
} from "@/lib/supabase-server";
import {
  checkSlidingWindowRateLimit,
  isValidEmail,
  validateContactInput,
  type RateLimitState,
} from "@/lib/public-validation";
import {
  attachGeneratedDeckToWorkspace,
  attachGeneratedMindMapToWorkspace,
  attachGeneratedQuizToWorkspace,
  extractAndAnalyzeUpload,
  findWorkspaceIdForQuiz,
  getUserQuizWorkspaceMap,
  getUserStudyQueue,
  handleWorkspaceRequest,
  mapFileType,
  prepareWorkspaceStudyContext,
  removeFlashcardDeckFromWorkspaceEnvelope,
  removeMindMapFromWorkspaceEnvelope,
  removeQuizFromWorkspaceEnvelope,
  serveWorkspaceNoteMedia,
  stripPrivatePreferences,
  verifyMediaAccess,
  enforceQuotaCheck,
  getUserQuotaUsage,
  recordQuotaUsage,
  WorkspaceAiError,
} from "@/lib/workspace-server";
import {
  getPlanAmountInr,
  getUsageDateKey,
  resolveEffectivePlanState,
  sanitizeBonusCredits,
  sanitizeUpiRequests,
  validateUpiUtr,
  type BillingCadence,
  type PlanTier,
  type PlanUsageSummary,
  type UpiUpgradeRequest,
} from "@/lib/plan-usage";
import { isAdminEmail, verifyAdminPassword } from "@/lib/admin-auth";
import {
  MAX_SAVED_AI_SUMMARIES,
  sanitizeSavedAiSummaryItem,
  type SavedAiSummaryItem,
} from "@/lib/summariser-history";
import {
  callStudyAiChat,
  callStudyAiJson,
  getLastStudyAiError,
  isStudyAiConfigured,
  normalizeAiQuizQuestions,
  transcribeAudioWithAi,
} from "@/lib/server-ai";
import {
  gradeQuizAnswer,
  type RawAiQuizQuestion,
} from "@/lib/study-validation";
import { computeWeakTopics, deriveTargetPracticeDifficulty } from "@/lib/weak-topics";
import { buildMistakeExplanationSummary } from "@/lib/quiz-retest";
import { normalizeAiMindMapNodes } from "@/lib/mind-map-layout";
import { DEMO_USER_PROFILE, isDemoEmail } from "@/lib/demo-seed";
import {
  buildDayActivityMap,
  computeStreakSummary,
  normalizeDailyStudyGoalMinutes,
  pruneStudyTimeByDate,
  toLocalDateKey,
} from "@/lib/dashboard-calendar";
import { sanitizeStudyProfile } from "@/lib/onboarding-profile";
import {
  MAX_TUTOR_MESSAGE_CHARS,
  buildTutorSystemInstruction,
  buildWorkspaceTutorSystemInstruction,
  extractRelevantNoteSources,
  extractRelevantWorkspaceSources,
  sanitizeChatHistory,
} from "@/lib/ai-tutor";
import {
  applyLiveSessionAction,
  computeGroupIsActive,
  createDefaultLiveSession,
  getQuickChallengeTemplates,
  normalizeGroupLiveSession,
  prunePresenceList,
  rankChallengeSubmissions,
  stripChallengeAnswerKeys,
  upsertPresenceEntry,
  type GroupChallengeQuestion,
  type GroupChallengeSubmission,
  type GroupLiveSessionMode,
  type GroupPresenceStatus,
  type GroupQuizChallenge,
  type GroupSessionAction,
} from "@/lib/group-room";
import { publishGroupRoomEvent, subscribeToGroupRoom } from "@/lib/group-room-bus";
import type {
  ApiUser,
  FlashcardSetRecord,
  GroupDetail,
  MindMapRecord,
  NoteRecord,
  NotificationKind,
  PlannerTaskRecord,
  ProgressPayload,
  PushSubscriptionPayload,
  StudyGroupRecord,
  StudySummary,
} from "@/lib/api";
import type { QuizQuestionType } from "@/lib/workspace-types";
import {
  checkAndSendDailyStreakReminderForUser,
  clearUserStoredNotifications,
  dispatchNotificationToUser,
  ensureBackgroundReminderScheduler,
  getOrCreateVapidKeys,
  notifyGroupMembersOnEvent,
  notifyUserContentCreated,
  recordUserPresence,
  removePushSubscriptionForUser,
  runScheduledNotificationSweep,
  savePushSubscriptionForUser,
  syncUserDueRemindersAndNotifications,
} from "@/lib/push-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type DbAdapter = typeof supabaseDb;

type MemoryStore = {
  users: Map<string, DbUser>;
  notes: Map<string, NoteRecord & { userId: string }>;
  quizzes: Map<string, DbQuiz>;
  flashcardSets: Map<string, DbFlashcardSet>;
  mindMaps: Map<string, DbMindMap>;
  plannerTasks: Map<string, DbPlannerTask>;
  activities: DbActivity[];
  groups: Map<string, DbGroupRow>;
};

const globalForStore = globalThis as unknown as { __studywebMemStore?: MemoryStore };

function getMemStore(): MemoryStore {
  if (!globalForStore.__studywebMemStore) {
    globalForStore.__studywebMemStore = {
      users: new Map(),
      notes: new Map(),
      quizzes: new Map(),
      flashcardSets: new Map(),
      mindMaps: new Map(),
      plannerTasks: new Map(),
      activities: [],
      groups: new Map(),
    };
  }
  return globalForStore.__studywebMemStore;
}

const memoryDb: DbAdapter = {
  async findUserByEmail(email: string): Promise<DbUser | null> {
    const target = email.trim().toLowerCase();
    for (const u of getMemStore().users.values()) {
      if (u.email.toLowerCase() === target) return u;
    }
    return null;
  },
  async findUserById(id: string): Promise<DbUser | null> {
    return getMemStore().users.get(id) || null;
  },
  async findUsersByIds(ids: string[]): Promise<DbUser[]> {
    const store = getMemStore();
    return ids.map((id) => store.users.get(id)).filter((u): u is DbUser => Boolean(u));
  },
  async listAllUsers(): Promise<DbUser[]> {
    return Array.from(getMemStore().users.values()).map((u) => {
      const cloned = { ...u };
      delete cloned.password;
      return cloned;
    });
  },
  async listQuizCountsByUser(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const q of getMemStore().quizzes.values()) {
      if (q.userId) counts[q.userId] = (counts[q.userId] || 0) + 1;
    }
    return counts;
  },
  async listActivityDatesByUser(): Promise<Record<string, string[]>> {
    const map: Record<string, string[]> = {};
    for (const a of getMemStore().activities) {
      if (a.userId && a.time) {
        if (!map[a.userId]) map[a.userId] = [];
        map[a.userId].push(a.time);
      }
    }
    return map;
  },
  async listUsersWithPushSubscriptions(): Promise<DbUser[]> {
    const results: DbUser[] = [];
    for (const u of getMemStore().users.values()) {
      const prefs = (u.preferences || {}) as Record<string, unknown>;
      if (Array.isArray(prefs._pushSubscriptions) && prefs._pushSubscriptions.length > 0) {
        results.push(u);
      }
    }
    return results;
  },
  async createUser(input: {
    name: string;
    email: string;
    password: string;
    preferences?: ApiUser["preferences"];
  }): Promise<DbUser> {
    const user: DbUser = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      avatar: "",
      bio: "",
      authProvider: "local",
      createdAt: new Date().toISOString(),
      preferences: input.preferences || {
        language: "en",
        theme: "light",
        aiResponseLength: "balanced",
      },
    };
    getMemStore().users.set(user.id, user);
    return user;
  },
  async updateUser(
    id: string,
    patch: {
      name?: string;
      bio?: string;
      avatar?: string;
      password?: string;
      preferences?: ApiUser["preferences"];
    }
  ): Promise<DbUser | null> {
    const existing = getMemStore().users.get(id);
    if (!existing) return null;
    const updated: DbUser = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
      ...(patch.avatar !== undefined ? { avatar: patch.avatar } : {}),
      ...(patch.password !== undefined ? { password: patch.password } : {}),
      ...(patch.preferences !== undefined ? { preferences: patch.preferences } : {}),
    };
    getMemStore().users.set(id, updated);
    return updated;
  },
  async deleteUser(id: string): Promise<boolean> {
    const store = getMemStore();
    if (!store.users.has(id)) return false;
    store.users.delete(id);

    for (const [noteId, note] of store.notes.entries()) {
      if (note.userId === id) store.notes.delete(noteId);
    }
    for (const [quizId, quiz] of store.quizzes.entries()) {
      if (quiz.userId === id) store.quizzes.delete(quizId);
    }
    for (const [setId, setItem] of store.flashcardSets.entries()) {
      if (setItem.userId === id) store.flashcardSets.delete(setId);
    }
    for (const [mapId, map] of store.mindMaps.entries()) {
      if (map.userId === id) store.mindMaps.delete(mapId);
    }
    for (const [taskId, task] of store.plannerTasks.entries()) {
      if (task.userId === id) store.plannerTasks.delete(taskId);
    }
    store.activities = store.activities.filter((a) => a.userId !== id);

    for (const [groupId, group] of store.groups.entries()) {
      if (group.createdBy === id) {
        store.groups.delete(groupId);
      } else {
        const nextMembers = group.memberRoles.filter((m) => m.userId !== id);
        const nextScores = group.quizScores.filter((s) => s.userId !== id);
        if (
          nextMembers.length !== group.memberRoles.length ||
          nextScores.length !== group.quizScores.length
        ) {
          store.groups.set(groupId, {
            ...group,
            memberRoles: nextMembers,
            quizScores: nextScores,
          });
        }
      }
    }
    return true;
  },
  async listNotes(userId: string) {
    return Array.from(getMemStore().notes.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getNote(id: string, userId: string) {
    const n = getMemStore().notes.get(id);
    return n && n.userId === userId ? n : null;
  },
  async createNote(input) {
    const rec: NoteRecord & { userId: string } = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      title: input.title,
      fileType: normalizeNoteFileType(input.fileType, input.title),
      fileUrl: input.fileUrl,
      pageCount: input.pageCount,
      extractedText: input.extractedText,
      createdAt: new Date().toISOString(),
    };
    getMemStore().notes.set(rec._id, rec);
    return rec;
  },
  async updateNote(id, userId, patch) {
    const existing = getMemStore().notes.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.extractedText !== undefined ? { extractedText: patch.extractedText } : {}),
      ...(patch.fileUrl !== undefined ? { fileUrl: patch.fileUrl } : {}),
      ...(patch.pageCount !== undefined ? { pageCount: patch.pageCount } : {}),
    };
    getMemStore().notes.set(id, updated);
    return updated;
  },
  async deleteNote(id, userId) {
    const existing = getMemStore().notes.get(id);
    if (existing && existing.userId === userId) {
      getMemStore().notes.delete(id);
    }
  },
  async listQuizzes(userId) {
    return Array.from(getMemStore().quizzes.values())
      .filter((q) => q.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getQuiz(id, userId) {
    const q = getMemStore().quizzes.get(id);
    return q && q.userId === userId ? q : null;
  },
  async createQuiz(input) {
    const rec: DbQuiz = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      title: input.title,
      difficulty: input.difficulty,
      questions: input.questions,
      attempts: [],
      createdAt: new Date().toISOString(),
    };
    getMemStore().quizzes.set(rec._id, rec);
    return rec;
  },
  async updateQuiz(id, userId, patch) {
    const existing = getMemStore().quizzes.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: DbQuiz = {
      ...existing,
      ...(patch.questions !== undefined ? { questions: patch.questions } : {}),
      ...(patch.attempts !== undefined ? { attempts: patch.attempts } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
    };
    getMemStore().quizzes.set(id, updated);
    return updated;
  },
  async deleteQuiz(id, userId) {
    const existing = getMemStore().quizzes.get(id);
    if (existing && existing.userId === userId) getMemStore().quizzes.delete(id);
  },
  async listFlashcardSets(userId) {
    return Array.from(getMemStore().flashcardSets.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getFlashcardSet(id, userId) {
    const s = getMemStore().flashcardSets.get(id);
    return s && s.userId === userId ? s : null;
  },
  async createFlashcardSet(input) {
    const rec: DbFlashcardSet = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      name: input.name,
      cards: input.cards,
      createdAt: new Date().toISOString(),
    };
    getMemStore().flashcardSets.set(rec._id, rec);
    return rec;
  },
  async updateFlashcardSet(id, userId, patch) {
    const existing = getMemStore().flashcardSets.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: DbFlashcardSet = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.cards !== undefined ? { cards: patch.cards } : {}),
    };
    getMemStore().flashcardSets.set(id, updated);
    return updated;
  },
  async deleteFlashcardSet(id, userId) {
    const existing = getMemStore().flashcardSets.get(id);
    if (existing && existing.userId === userId) getMemStore().flashcardSets.delete(id);
  },
  async listMindMaps(userId) {
    return Array.from(getMemStore().mindMaps.values())
      .filter((m) => m.userId === userId)
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  },
  async getMindMap(id, userId) {
    const m = getMemStore().mindMaps.get(id);
    return m && m.userId === userId ? m : null;
  },
  async createMindMap(input) {
    const now = new Date().toISOString();
    const rec: DbMindMap = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      title: input.title,
      nodes: input.nodes,
      createdAt: now,
      updatedAt: now,
    };
    getMemStore().mindMaps.set(rec._id, rec);
    return rec;
  },
  async updateMindMap(id, userId, patch) {
    const existing = getMemStore().mindMaps.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: DbMindMap = {
      ...existing,
      ...(patch.nodes !== undefined ? { nodes: patch.nodes } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      updatedAt: new Date().toISOString(),
    };
    getMemStore().mindMaps.set(id, updated);
    return updated;
  },
  async deleteMindMap(id, userId) {
    const existing = getMemStore().mindMaps.get(id);
    if (existing && existing.userId === userId) getMemStore().mindMaps.delete(id);
  },
  async listPlannerTasks(userId) {
    return Array.from(getMemStore().plannerTasks.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
  },
  async createPlannerTask(input) {
    const rec: DbPlannerTask = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      title: input.title,
      status: input.status,
      scheduledTime: input.scheduledTime,
      dueDate: input.dueDate,
    };
    getMemStore().plannerTasks.set(rec._id, rec);
    return rec;
  },
  async updatePlannerTask(id, userId, patch) {
    const existing = getMemStore().plannerTasks.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: DbPlannerTask = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.scheduledTime !== undefined ? { scheduledTime: patch.scheduledTime } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.reminderSent !== undefined ? { reminderSent: patch.reminderSent } : {}),
    };
    getMemStore().plannerTasks.set(id, updated);
    return updated;
  },
  async deletePlannerTask(id, userId) {
    const existing = getMemStore().plannerTasks.get(id);
    if (existing && existing.userId === userId) getMemStore().plannerTasks.delete(id);
  },
  async listActivities(userId, limit = 50) {
    return getMemStore()
      .activities.filter((a) => a.userId === userId)
      .slice(0, limit);
  },
  async addActivity(userId, action, subject) {
    getMemStore().activities.unshift({
      id: crypto.randomUUID(),
      userId,
      action,
      subject,
      time: new Date().toISOString(),
    });
  },
  async clearActivities(userId) {
    const store = getMemStore();
    store.activities = store.activities.filter((a) => a.userId !== userId);
  },
  async listGroupsForUser(userId) {
    return Array.from(getMemStore().groups.values())
      .filter((g) => g.memberRoles.some((m) => m.userId === userId))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },
  async getGroupById(id) {
    return getMemStore().groups.get(id) || null;
  },
  async getGroupByInviteCode(code) {
    const target = code.trim().toUpperCase();
    for (const g of getMemStore().groups.values()) {
      if (g.inviteCode === target) return g;
    }
    return null;
  },
  async createGroup(input) {
    const now = new Date().toISOString();
    const rec: DbGroupRow = {
      _id: crypto.randomUUID(),
      name: input.name,
      description: input.description,
      inviteCode: crypto.randomBytes(4).toString("hex").toUpperCase(),
      createdBy: input.createdBy,
      memberRoles: [{ userId: input.createdBy, role: "admin", joinedAt: now }],
      messages: [],
      announcements: [],
      files: [],
      tasks: [],
      plannerItems: [],
      quizScores: [],
      activities: [
        {
          action: "Created group",
          subject: input.name,
          userName: input.creatorName,
          createdAt: now,
        },
      ],
      liveSession: createDefaultLiveSession(),
      presence: [],
      challenges: [],
      createdAt: now,
      updatedAt: now,
    };
    getMemStore().groups.set(rec._id, rec);
    return rec;
  },
  async updateGroup(id, patch) {
    const existing = getMemStore().groups.get(id);
    if (!existing) return null;
    const updated: DbGroupRow = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    getMemStore().groups.set(id, updated);
    return updated;
  },
  async deleteGroup(id) {
    getMemStore().groups.delete(id);
  },
};

function getDb(): DbAdapter {
  return isSupabaseConfigured() ? supabaseDb : memoryDb;
}

function toPublicUser(
  user: DbUser
): ApiUser & { isAdmin: boolean; suspended: boolean } {
  const rawPrefs = (user.preferences || {}) as Record<string, unknown>;
  const cleanPrefs = stripPrivatePreferences(user.preferences) as Record<
    string,
    unknown
  >;
  delete cleanPrefs._bonusAiCredits;
  delete cleanPrefs._bonusVoiceCredits;
  delete cleanPrefs.suspended;
  const admin = isAdminEmail(user.email);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    bio: user.bio,
    authProvider: user.authProvider,
    isAdmin: admin,
    suspended: !admin && Boolean(rawPrefs.suspended),
    preferences: cleanPrefs as ApiUser["preferences"],
  };
}

type AdminUserRecord = {
  id: string;
  name: string;
  email: string;
  avatar: string;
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

type AdminUpiRequestRecord = UpiUpgradeRequest & {
  userId: string;
  userName: string;
  userEmail: string;
  userPlanTier: PlanTier;
};

function buildAdminUserRecord(
  u: DbUser,
  quizCount: number,
  activityDates: string[]
): AdminUserRecord {
  const prefs = (u.preferences || {}) as Record<string, unknown>;
  const usage = getUserQuotaUsage(u);
  const wsStore = prefs._workspaceStore as
    | { workspaces?: unknown[]; quizMeta?: Record<string, unknown> }
    | undefined;
  const workspacesCount = Array.isArray(wsStore?.workspaces)
    ? wsStore.workspaces.length
    : 0;
  const envelopeQuizCount =
    wsStore?.quizMeta && typeof wsStore.quizMeta === "object"
      ? Object.keys(wsStore.quizMeta).length
      : 0;
  const quizzesCount = Math.max(quizCount, envelopeQuizCount);

  const streakCompletedDates = Array.isArray(prefs.streakCompletedDates)
    ? (prefs.streakCompletedDates as unknown[]).filter(
        (d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
      )
    : [];
  const activityMap = buildDayActivityMap({
    activityDates,
    studyTimeByDate: pruneStudyTimeByDate(prefs.studyTimeByDate),
    streakCompletedDates,
    dailyGoalMinutes: normalizeDailyStudyGoalMinutes(prefs.dailyStudyGoalMinutes),
  });
  const streakSummary = computeStreakSummary(activityMap);

  const candidateDates: string[] = [];
  if (typeof prefs._lastLoginAt === "string" && prefs._lastLoginAt.trim()) {
    candidateDates.push(prefs._lastLoginAt.trim());
  }
  if (activityDates[0]) {
    candidateDates.push(activityDates[0]);
  }
  if (
    typeof prefs._lastActivityDateKey === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(prefs._lastActivityDateKey)
  ) {
    candidateDates.push(`${prefs._lastActivityDateKey}T00:00:00.000Z`);
  }
  if (u.createdAt) {
    candidateDates.push(u.createdAt);
  }
  let lastActiveAt: string | null = null;
  let bestTs = -1;
  for (const iso of candidateDates) {
    const ms = Date.parse(iso);
    if (Number.isFinite(ms) && ms > bestTs) {
      bestTs = ms;
      lastActiveAt = new Date(ms).toISOString();
    }
  }

  const admin = isAdminEmail(u.email);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    avatar: u.avatar || "",
    authProvider: u.authProvider,
    isAdmin: admin,
    suspended: !admin && Boolean(prefs.suspended),
    planTier: usage.baseTier,
    effectiveTier: usage.tier,
    streak: streakSummary.currentStreak,
    longestStreak: streakSummary.longestStreak,
    workspacesCount,
    quizzesCount,
    usage,
    upiRequests: usage.upiRequests,
    lastActiveAt,
    ...(u.createdAt ? { createdAt: u.createdAt } : {}),
  };
}

async function getOrCreateDemoUser(db: DbAdapter): Promise<DbUser> {
  const existing = await db.findUserByEmail(DEMO_USER_PROFILE.email);
  if (existing) return existing;
  const created = await db.createUser({
    name: DEMO_USER_PROFILE.name,
    email: DEMO_USER_PROFILE.email,
    password: hashPasswordScrypt("demo-password-studyweb"),
    preferences: {
      language: "en",
      theme: "light",
      aiResponseLength: "balanced",
      onboardingCompleted: true,
      dailyStudyGoalMinutes: 15,
    },
  });
  return (
    (await db.updateUser(created.id, {
      bio: DEMO_USER_PROFILE.bio,
      preferences: {
        language: "en",
        theme: "light",
        aiResponseLength: "balanced",
        onboardingCompleted: true,
        dailyStudyGoalMinutes: 15,
      },
    })) || created
  );
}

async function safeAddActivity(
  db: DbAdapter,
  userId: string,
  action: string,
  subject: string
): Promise<void> {
  try {
    await db.addActivity(userId, action, subject);
    void recordUserPresence(db, { id: userId } as DbUser, { activity: true });
  } catch (err) {
    console.warn(
      "[StudyWeb activity log skipped]",
      err instanceof Error ? err.message : String(err)
    );
  }
}

async function getAuthUser(req: NextRequest, db: DbAdapter): Promise<DbUser | null> {
  const auth = req.headers.get("authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const queryToken =
    req.method === "GET" ? req.nextUrl.searchParams.get("token")?.trim() || "" : "";
  const token = (match ? match[1].trim() : "") || queryToken;
  if (!token) return null;
  const payload = verifyJwt(token);
  if (!payload?.id) return null;
  const user = await db.findUserById(payload.id);
  if (!user) return null;
  const prefs = (user.preferences || {}) as Record<string, unknown>;
  if (prefs.suspended && !isAdminEmail(user.email)) {
    throw new SupabaseAppError(
      403,
      "Your account has been suspended. Please contact support.",
      "ACCOUNT_SUSPENDED"
    );
  }
  return user;
}

const globalForRateLimits = globalThis as unknown as {
  __studywebRateLimits?: Map<string, RateLimitState>;
};

function checkIpRateLimit(
  req: NextRequest,
  bucket: string,
  windowMs: number,
  maxRequests: number
) {
  if (!globalForRateLimits.__studywebRateLimits) {
    globalForRateLimits.__studywebRateLimits = new Map();
  }
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "local";
  const key = `${bucket}:${ip}`;
  const existing = globalForRateLimits.__studywebRateLimits.get(key) || {
    timestamps: [],
  };
  const result = checkSlidingWindowRateLimit(
    existing,
    Date.now(),
    windowMs,
    maxRequests
  );
  globalForRateLimits.__studywebRateLimits.set(key, existing);
  return result;
}



function isGroupMember(group: DbGroupRow, userId: string): boolean {
  return (
    group.createdBy === userId ||
    group.memberRoles.some((m) => m.userId === userId)
  );
}

function sanitizeClientFiles(
  groupId: string,
  files: DbGroupRow["files"]
): GroupDetail["files"] {
  return (files || []).map((f) => {
    const fileId = f._id || f.name;
    const downloadUrl =
      f.contentBase64 || f.contentPreview
        ? `/api/groups/${groupId}/files/${encodeURIComponent(fileId)}/download`
        : f.url || "";
    return {
      _id: f._id,
      name: f.name,
      fileType: f.fileType,
      mimeType: f.mimeType,
      size: f.size,
      url: downloadUrl,
      contentPreview: f.contentPreview,
      uploaderName: f.uploaderName,
      createdAt: f.createdAt,
    };
  });
}

function buildGroupDetail(group: DbGroupRow, membersMap: Map<string, DbUser>): GroupDetail {
  const members = group.memberRoles.map((m) => {
    const u = membersMap.get(m.userId);
    return {
      userId: m.userId,
      name: u?.name || "Student",
      email: u?.email,
      avatar: u?.avatar,
      role: m.role,
      joinedAt: m.joinedAt,
    };
  });
  const tasksDone = group.tasks.filter((t) => t.status === "Done").length;
  const tasksTotal = group.tasks.length;
  const progress = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  const liveSession = normalizeGroupLiveSession(group.liveSession);
  const presence = prunePresenceList(group.presence);
  const challenges = (group.challenges || []).map((c) => stripChallengeAnswerKeys(c));

  return {
    _id: group._id,
    name: group.name,
    description: group.description,
    inviteCode: group.inviteCode,
    createdBy: group.createdBy,
    isActive: computeGroupIsActive({
      updatedAt: group.updatedAt,
      tasks: group.tasks,
      messages: group.messages,
      presence,
      liveSession,
      challenges: group.challenges,
    }),
    serverNow: Date.now(),
    members,
    stats: {
      members: members.length,
      files: group.files.length,
      tasksDone,
      tasksTotal,
      quizzes: group.quizScores.length + challenges.reduce((s, c) => s + c.submissions.length, 0),
      activeChallenges: challenges.length,
      progress,
    },
    messages: group.messages,
    announcements: group.announcements,
    files: sanitizeClientFiles(group._id, group.files),
    tasks: group.tasks,
    plannerItems: group.plannerItems,
    activities: group.activities,
    leaderboard: group.quizScores,
    liveSession,
    presence,
    challenges,
    updatedAt: group.updatedAt,
    createdAt: group.createdAt,
  };
}

async function handleRequest(
  req: NextRequest,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  try {
    const { path: segments = [] } = await context.params;
    const method = req.method;
    const db = getDb();
    ensureBackgroundReminderScheduler(db);
    const [resource, id, sub, subId, extra] = segments;

    // ------------------------------------------------------------------
    // AUTH ROUTES
    // ------------------------------------------------------------------
    if (resource === "auth") {
      if (id === "demo" && method === "POST") {
        const user = await getOrCreateDemoUser(db);
        await recordUserPresence(db, user, { login: true });
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({ token, user: toPublicUser(user), demo: true });
      }

      if ((id === "register" || id === "signup") && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          name?: string;
          email?: string;
          password?: string;
        };
        const name = (body.name || "").trim();
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";
        if (!name || !email || password.length < 6) {
          return NextResponse.json(
            { message: "Please provide name, email, and a password of at least 6 characters." },
            { status: 400 }
          );
        }
        if (isAdminEmail(email)) {
          return NextResponse.json(
            { message: "This email address is reserved and cannot be registered." },
            { status: 403 }
          );
        }
        const existing = await db.findUserByEmail(email);
        if (existing) {
          return NextResponse.json(
            { message: "An account with this email already exists." },
            { status: 409 }
          );
        }
        const user = await db.createUser({
          name,
          email,
          password: hashPasswordScrypt(password),
          preferences: {
            language: "en",
            theme: "dark",
            aiResponseLength: "balanced",
            onboardingCompleted: false,
            dailyStudyGoalMinutes: 15,
          },
        });
        await recordUserPresence(db, user, { login: true });
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({ token, user: toPublicUser(user) }, { status: 201 });
      }

      if (id === "login" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          email?: string;
          password?: string;
        };
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";

        if (isAdminEmail(email)) {
          if (!verifyAdminPassword(password)) {
            return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
          }
          const hashedPassword = hashPasswordScrypt(password);
          let adminUser = await db.findUserByEmail(email);
          if (!adminUser) {
            adminUser = await db.createUser({
              name: "StudyWeb Admin",
              email,
              password: hashedPassword,
              preferences: {
                language: "en",
                theme: "dark",
                aiResponseLength: "balanced",
                plan: "pro",
                onboardingCompleted: true,
                dailyStudyGoalMinutes: 15,
              },
            });
          } else {
            const currentPrefs = {
              ...((adminUser.preferences || {}) as Record<string, unknown>),
            };
            delete currentPrefs.suspended;
            adminUser =
              (await db.updateUser(adminUser.id, {
                password: hashedPassword,
                preferences: currentPrefs as ApiUser["preferences"],
              })) || adminUser;
          }
          await recordUserPresence(db, adminUser, { login: true });
          const token = signJwt({ id: adminUser.id, email: adminUser.email });
          return NextResponse.json({ token, user: toPublicUser(adminUser) });
        }

        const user = await db.findUserByEmail(email);
        if (!user || !user.password || !verifyPasswordScrypt(password, user.password)) {
          return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
        }
        const prefs = (user.preferences || {}) as Record<string, unknown>;
        if (prefs.suspended) {
          return NextResponse.json(
            { message: "Your account has been suspended. Please contact support." },
            { status: 403 }
          );
        }
        await recordUserPresence(db, user, { login: true });
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({ token, user: toPublicUser(user) });
      }

      if (id === "forgot-password" && method === "POST") {
        const limit = checkIpRateLimit(req, "forgot-password", 15 * 60_000, 6);
        if (!limit.allowed) {
          return NextResponse.json(
            {
              message: `Too many password reset requests. Please try again in ${limit.retryAfterSeconds} seconds.`,
            },
            { status: 429 }
          );
        }
        const body = (await req.json().catch(() => ({}))) as { email?: string };
        const email = (body.email || "").trim().toLowerCase();
        if (!isValidEmail(email)) {
          return NextResponse.json(
            { message: "Please enter a valid email address." },
            { status: 400 }
          );
        }

        const webhookUrl = process.env.PASSWORD_RESET_WEBHOOK_URL?.trim();
        if (!webhookUrl) {
          return NextResponse.json(
            {
              emailDeliveryConfigured: false,
              message:
                "Password reset emails are unavailable in this environment. Contact support or your administrator for help.",
            },
            { status: 503 }
          );
        }

        const user = isAdminEmail(email) ? null : await db.findUserByEmail(email);
        if (user) {
          const resetToken = signPasswordResetToken({
            id: user.id,
            email: user.email,
          });
          const resetUrl = `${req.nextUrl.origin}/reset-password?token=${encodeURIComponent(resetToken)}`;
          await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "password_reset",
              email: user.email,
              name: user.name,
              resetUrl,
            }),
          }).catch(() => {});
        }
        return NextResponse.json({
          emailDeliveryConfigured: true,
          message:
            "If an account exists for that email address, password reset instructions have been sent.",
        });
      }

      if (id === "reset-password" && method === "POST") {
        const limit = checkIpRateLimit(req, "reset-password", 15 * 60_000, 10);
        if (!limit.allowed) {
          return NextResponse.json(
            { message: "Too many reset attempts. Please try again shortly." },
            { status: 429 }
          );
        }
        const body = (await req.json().catch(() => ({}))) as {
          token?: string;
          password?: string;
        };
        const token = (body.token || "").trim();
        const password = body.password || "";
        if (!token || password.length < 6 || password.length > 128) {
          return NextResponse.json(
            {
              message:
                "A valid reset token and a new password of at least 6 characters are required.",
            },
            { status: 400 }
          );
        }
        const payload = verifyPasswordResetToken(token);
        if (!payload) {
          return NextResponse.json(
            { message: "This password reset link is invalid or has expired." },
            { status: 400 }
          );
        }
        if (isAdminEmail(payload.email)) {
          return NextResponse.json(
            { message: "Administrator passwords cannot be reset via this endpoint." },
            { status: 403 }
          );
        }
        const user = await db.findUserById(payload.id);
        if (!user || user.email.toLowerCase() !== payload.email.toLowerCase()) {
          return NextResponse.json(
            { message: "Account not found for this reset token." },
            { status: 404 }
          );
        }
        await db.updateUser(user.id, {
          password: hashPasswordScrypt(password),
        });
        return NextResponse.json({
          success: true,
          message: "Your password has been updated. You can now sign in.",
        });
      }

      if (id === "google" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          credential?: string;
        };
        const credential = (body.credential || "").trim();
        if (!credential || !process.env.GOOGLE_CLIENT_ID?.trim()) {
          return NextResponse.json(
            { message: "Google Sign-In is not configured on this server." },
            { status: 503 }
          );
        }
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
        );
        if (!verifyRes.ok) {
          return NextResponse.json(
            { message: "Invalid Google sign-in token." },
            { status: 401 }
          );
        }
        const info = (await verifyRes.json().catch(() => ({}))) as {
          email?: string;
          name?: string;
          picture?: string;
          aud?: string;
        };
        if (
          !info.email ||
          (process.env.GOOGLE_CLIENT_ID &&
            info.aud !== process.env.GOOGLE_CLIENT_ID.trim())
        ) {
          return NextResponse.json(
            { message: "Google token audience mismatch." },
            { status: 401 }
          );
        }
        const email = info.email.trim().toLowerCase();
        let user = await db.findUserByEmail(email);
        if (!user) {
          user = await db.createUser({
            name: info.name?.trim() || email.split("@")[0] || "Student",
            email,
            password: hashPasswordScrypt(crypto.randomBytes(24).toString("hex")),
            preferences: {
              language: "en",
              theme: "dark",
              aiResponseLength: "balanced",
              onboardingCompleted: false,
            },
          });
          if (info.picture) {
            user =
              (await db.updateUser(user.id, { avatar: info.picture })) || user;
          }
        } else {
          const prefs = (user.preferences || {}) as Record<string, unknown>;
          if (prefs.suspended && !isAdminEmail(user.email)) {
            return NextResponse.json(
              { message: "Your account has been suspended. Please contact support." },
              { status: 403 }
            );
          }
        }
        await recordUserPresence(db, user, { login: true });
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({ token, user: toPublicUser(user) });
      }

      if (id === "onboarding" && method === "POST") {
        const user = await getAuthUser(req, db);
        if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const sanitized = sanitizeStudyProfile(
          body,
          user.preferences?.studyProfile?.completedAt
        );
        if (!sanitized.valid) {
          const firstError =
            Object.values(sanitized.errors)[0] ||
            "Please complete all onboarding questions.";
          return NextResponse.json(
            { message: firstError, errors: sanitized.errors },
            { status: 400 }
          );
        }

        const nextPrefs = {
          ...(user.preferences || {}),
          onboardingCompleted: true,
          studyProfile: sanitized.profile,
        };
        const updated = await db.updateUser(user.id, {
          preferences: nextPrefs as ApiUser["preferences"],
        });
        await safeAddActivity(
          db,
          user.id,
          "Completed study profile",
          sanitized.profile.studying
        );
        return NextResponse.json({ user: toPublicUser(updated || user) });
      }

      if (id === "me") {
        const user = await getAuthUser(req, db);
        if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

        if (!sub && method === "GET") {
          void recordUserPresence(db, user, { login: true });
          return NextResponse.json({ user: toPublicUser(user) });
        }

        if (!sub && method === "PATCH") {
          const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
          const latestUser = (await db.findUserById(user.id)) || user;
          const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
          const incomingPrefs =
            body.preferences && typeof body.preferences === "object"
              ? ({ ...(body.preferences as Record<string, unknown>) })
              : undefined;

          if (incomingPrefs) {
            delete incomingPrefs.plan;
            delete incomingPrefs.demoTestTier;
            delete incomingPrefs.suspended;
            delete incomingPrefs._bonusAiCredits;
            delete incomingPrefs._bonusVoiceCredits;
            delete incomingPrefs._workspaceStore;
            delete incomingPrefs._usageCounters;
            delete incomingPrefs._upiRequests;
            delete incomingPrefs._savedSummaries;
            delete incomingPrefs._pushSubscriptions;
            delete incomingPrefs._notifications;
            delete incomingPrefs._streakReminderDates;
            delete incomingPrefs._dailyNotificationDates;
            delete incomingPrefs._lastLoginAt;
            delete incomingPrefs._lastLoginDateKey;
            delete incomingPrefs._lastActivityDateKey;
          }

          if (incomingPrefs && "studyProfile" in incomingPrefs) {
            const sanitized = sanitizeStudyProfile(
              incomingPrefs.studyProfile,
              latestUser.preferences?.studyProfile?.completedAt
            );
            if (!sanitized.valid) {
              const firstError =
                Object.values(sanitized.errors)[0] ||
                "Please fill in all study profile fields properly.";
              return NextResponse.json(
                { message: firstError, errors: sanitized.errors },
                { status: 400 }
              );
            }
            incomingPrefs.studyProfile = sanitized.profile;
            incomingPrefs.onboardingCompleted = true;
          }

          if (incomingPrefs && "dailyStudyGoalMinutes" in incomingPrefs) {
            incomingPrefs.dailyStudyGoalMinutes = normalizeDailyStudyGoalMinutes(
              incomingPrefs.dailyStudyGoalMinutes
            );
          }

          let goalNewlyCompleted = false;
          const mergedPrefs = incomingPrefs
            ? {
                ...currentPrefs,
                ...incomingPrefs,
              }
            : undefined;

          if (mergedPrefs && incomingPrefs && "dailyStudyGoalMinutes" in incomingPrefs) {
            const dateKey =
              typeof body.clientDateKey === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(body.clientDateKey)
                ? body.clientDateKey
                : toLocalDateKey(new Date()) || new Date().toISOString().slice(0, 10);
            const goalMins = normalizeDailyStudyGoalMinutes(
              mergedPrefs.dailyStudyGoalMinutes
            );
            const timeMap = pruneStudyTimeByDate(mergedPrefs.studyTimeByDate);
            const completedList = Array.isArray(mergedPrefs.streakCompletedDates)
              ? (mergedPrefs.streakCompletedDates as unknown[]).filter(
                  (d): d is string =>
                    typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
                )
              : [];
            const studiedSecs = timeMap[dateKey] ?? 0;
            if (studiedSecs >= goalMins * 60 && !completedList.includes(dateKey)) {
              completedList.push(dateKey);
              completedList.sort();
              mergedPrefs.streakCompletedDates = completedList.slice(-365);
              goalNewlyCompleted = true;
            }
          }

          const updated = await db.updateUser(user.id, {
            name: typeof body.name === "string" ? body.name.trim() : undefined,
            bio: typeof body.bio === "string" ? body.bio : undefined,
            avatar: typeof body.avatar === "string" ? body.avatar : undefined,
            preferences: mergedPrefs as ApiUser["preferences"],
          });

          if (goalNewlyCompleted && mergedPrefs) {
            await safeAddActivity(
              db,
              user.id,
              "Completed daily study goal",
              `${normalizeDailyStudyGoalMinutes(mergedPrefs.dailyStudyGoalMinutes)} min focus goal completed`
            );
          }

          return NextResponse.json({
            user: toPublicUser(updated || latestUser),
            goalNewlyCompleted,
          });
        }

        if (sub === "avatar" && method === "POST") {
          const form = await req.formData();
          const file = form.get("avatar");
          if (!(file instanceof File)) {
            return NextResponse.json({ message: "Avatar file required." }, { status: 400 });
          }
          const buf = Buffer.from(await file.arrayBuffer());
          const dataUrl = `data:${file.type || "image/png"};base64,${buf.toString("base64")}`;
          const updated = await db.updateUser(user.id, { avatar: dataUrl });
          return NextResponse.json({ user: toPublicUser(updated || user) });
        }

        if (!sub && method === "DELETE") {
          if (isDemoEmail(user.email)) {
            return NextResponse.json(
              {
                message:
                  "The shared demo workspace cannot be permanently deleted. Use Sign out instead.",
              },
              { status: 403 }
            );
          }
          const deleted = await db.deleteUser(user.id);
          if (!deleted) {
            return NextResponse.json(
              { message: "Account not found." },
              { status: 404 }
            );
          }
          return NextResponse.json({
            success: true,
            message: "Your StudyWeb account has been permanently deleted.",
          });
        }
      }
    }

    // ------------------------------------------------------------------
    // PUBLIC CONTACT & GUEST STUDY TOOL ROUTES (Rate-limited, unauthenticated)
    // ------------------------------------------------------------------
    if (resource === "contact" && !id && method === "POST") {
      const limit = checkIpRateLimit(req, "contact", 15 * 60_000, 5);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            delivered: false,
            message: `Too many messages submitted. Please wait ${limit.retryAfterSeconds} seconds before trying again.`,
          },
          { status: 429 }
        );
      }

      const body = (await req.json().catch(() => ({}))) as {
        name?: string;
        email?: string;
        subject?: string;
        message?: string;
        website?: string;
      };
      const validation = validateContactInput({
        name: body.name || "",
        email: body.email || "",
        subject: body.subject || "",
        message: body.message || "",
        website: body.website || "",
      });

      if (validation.isSpam) {
        return NextResponse.json(
          { delivered: false, message: "Spam submission rejected." },
          { status: 400 }
        );
      }
      if (!validation.valid) {
        return NextResponse.json(
          {
            delivered: false,
            message: "Please fix the highlighted fields before submitting.",
            errors: validation.errors,
          },
          { status: 400 }
        );
      }

      const webhookUrl = process.env.CONTACT_WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        return NextResponse.json(
          {
            delivered: false,
            configured: false,
            message:
              "Your message passed validation, but outbound support email delivery is temporarily unavailable. Please try again later.",
          },
          { status: 503 }
        );
      }

      const deliveryRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "StudyWeb Contact Form",
          name: (body.name || "").trim(),
          email: (body.email || "").trim().toLowerCase(),
          subject: (body.subject || "").trim(),
          message: (body.message || "").trim(),
          submittedAt: new Date().toISOString(),
        }),
      }).catch(() => null);

      if (!deliveryRes || !deliveryRes.ok) {
        return NextResponse.json(
          {
            delivered: false,
            configured: true,
            message:
              "The configured delivery endpoint could not accept the message right now. Please try again later.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        delivered: true,
        configured: true,
        message:
          "Your message has been delivered. Thank you for reaching out to StudyWeb.",
      });
    }

    if (resource === "public" && id === "tools" && method === "POST") {
      const limit = checkIpRateLimit(req, "public-tools", 15 * 60_000, 12);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            message:
              "Guest preview rate limit reached. Sign up for a free StudyWeb account to keep studying.",
          },
          { status: 429 }
        );
      }

      const body = (await req.json().catch(() => ({}))) as {
        mode?: "summarise" | "quiz" | "flashcards";
        text?: string;
      };
      const mode = body.mode;
      const text = String(body.text || "").trim().slice(0, 2000);

      if (!mode || !["summarise", "quiz", "flashcards"].includes(mode)) {
        return NextResponse.json(
          { message: "Invalid preview tool mode." },
          { status: 400 }
        );
      }
      if (text.length < 40) {
        return NextResponse.json(
          { message: "Please provide at least 40 characters of study notes." },
          { status: 400 }
        );
      }

      if (!isStudyAiConfigured()) {
        return NextResponse.json(
          {
            message:
              "AI preview tools require GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
          },
          { status: 503 }
        );
      }

      if (mode === "summarise") {
        const parsed = await callStudyAiJson<{
          title?: string;
          overview?: string;
          keyPoints?: string[];
          examTip?: string;
        }>(
          `Return ONLY valid JSON with keys "title" (string), "overview" (1-2 sentences), "keyPoints" (array of 3-4 short strings), and "examTip" (1 sentence) summarizing this student note strictly without fabricating unrelated details.`,
          text,
          1200,
          { thinkingLevel: "low" }
        );

        if (parsed?.overview && Array.isArray(parsed.keyPoints) && parsed.keyPoints.length > 0) {
          return NextResponse.json({
            result: {
              mode: "summarise",
              title: parsed.title?.trim() || "Study Summary",
              overview: parsed.overview.trim(),
              keyPoints: parsed.keyPoints.map((k) => String(k).trim()).filter(Boolean).slice(0, 4),
              examTip:
                parsed.examTip?.trim() ||
                "Connect each key mechanism or definition to concrete examples from your notes.",
            },
          });
        }

        return NextResponse.json(
          {
            message:
              getLastStudyAiError() ||
              "AI Summariser could not process that excerpt right now. Please retry.",
          },
          { status: 502 }
        );
      }

      if (mode === "quiz") {
        const parsed = await callStudyAiJson<{
          questions?: { prompt?: string; answer?: string }[];
        }>(
          `Return ONLY valid JSON with key "questions" containing an array of 3 objects with "prompt" and "answer" testing comprehension of these notes. Never write generic filler prompts.`,
          text,
          1200,
          { thinkingLevel: "low" }
        );
        const questions = (Array.isArray(parsed?.questions) ? parsed.questions : [])
          .filter((q) => q && typeof q.prompt === "string" && q.prompt.trim() && typeof q.answer === "string" && q.answer.trim())
          .slice(0, 3)
          .map((q) => ({ prompt: q.prompt!.trim(), answer: q.answer!.trim() }));

        if (questions.length > 0) {
          return NextResponse.json({
            result: {
              mode: "quiz",
              questions,
            },
          });
        }

        return NextResponse.json(
          {
            message:
              getLastStudyAiError() ||
              "AI Quiz preview could not generate questions right now. Please retry.",
          },
          { status: 502 }
        );
      }

      const parsed = await callStudyAiJson<{
        cards?: { question?: string; answer?: string }[];
      }>(
        `Return ONLY valid JSON with key "cards" containing an array of 4 active-recall flashcards with "question" and "answer" grounded strictly in these student notes. Never use generic numbered placeholder prompts.`,
        text,
        1200,
        { thinkingLevel: "low" }
      );
      const cards = (Array.isArray(parsed?.cards) ? parsed.cards : [])
        .filter((c) => c && typeof c.question === "string" && c.question.trim() && typeof c.answer === "string" && c.answer.trim())
        .slice(0, 4)
        .map((c) => ({ question: c.question!.trim(), answer: c.answer!.trim() }));

      if (cards.length > 0) {
        return NextResponse.json({
          result: {
            mode: "flashcards",
            cards,
          },
        });
      }

      return NextResponse.json(
        {
          message:
            getLastStudyAiError() ||
            "AI Flashcards preview could not generate cards right now. Please retry.",
        },
        { status: 502 }
      );
    }

    // Scheduled cron reminder sweep (daily streak check + due planner tasks)
    if (resource === "cron" && id === "reminders" && (method === "GET" || method === "POST")) {
      const cronSecret = process.env.CRON_SECRET?.trim();
      if (cronSecret) {
        const authHeader = req.headers.get("authorization") || "";
        if (authHeader !== `Bearer ${cronSecret}`) {
          return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
      }
      const summary = await runScheduledNotificationSweep(db);
      return NextResponse.json({ ok: true, ...summary });
    }

    // Signed or authenticated streaming media endpoint for workspace uploads (video/audio/image/pdf)
    if (
      resource === "workspaces" &&
      method === "GET" &&
      segments.length === 5 &&
      segments[2] === "notes" &&
      segments[4] === "media"
    ) {
      const wsId = segments[1];
      const noteId = segments[3];
      const qUserId = req.nextUrl.searchParams.get("u") || "";
      const qSig = req.nextUrl.searchParams.get("sig") || "";
      let mediaUserId = "";
      if (qUserId && qSig && verifyMediaAccess(qUserId, noteId, qSig)) {
        mediaUserId = qUserId;
      } else {
        const authUser = await getAuthUser(req, db);
        if (authUser) mediaUserId = authUser.id;
      }
      if (!mediaUserId) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
      }
      return serveWorkspaceNoteMedia(req, wsId, noteId, db, mediaUserId);
    }

    // All remaining routes require a resolved user
    const user = await getAuthUser(req, db);
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // ------------------------------------------------------------------
    // ADMIN CONTROL ROUTES (strictly protected by isAdminEmail)
    // ------------------------------------------------------------------
    if (resource === "admin") {
      if (!isAdminEmail(user.email)) {
        return NextResponse.json(
          { message: "Forbidden: administrator access required." },
          { status: 403 }
        );
      }

      if (id === "overview" && !sub && method === "GET") {
        const [allUsers, quizCountsByUser, activityDatesByUser] = await Promise.all([
          db.listAllUsers(),
          db.listQuizCountsByUser(),
          db.listActivityDatesByUser(),
        ]);

        const adminUsers = allUsers
          .map((u) =>
            buildAdminUserRecord(
              u,
              quizCountsByUser[u.id] || 0,
              activityDatesByUser[u.id] || []
            )
          )
          .sort((a, b) => {
            const ta = a.lastActiveAt ? Date.parse(a.lastActiveAt) : 0;
            const tb = b.lastActiveAt ? Date.parse(b.lastActiveAt) : 0;
            return tb - ta;
          });

        const flatUpiRequests: AdminUpiRequestRecord[] = [];
        for (const u of adminUsers) {
          for (const r of u.upiRequests) {
            flatUpiRequests.push({
              ...r,
              userId: u.id,
              userName: u.name,
              userEmail: u.email,
              userPlanTier: u.planTier,
            });
          }
        }
        flatUpiRequests.sort((a, b) => {
          const ap = a.status === "pending_verification" ? 0 : 1;
          const bp = b.status === "pending_verification" ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return (
            (Date.parse(b.submittedAt) || 0) - (Date.parse(a.submittedAt) || 0)
          );
        });

        const proUsers = adminUsers.filter((u) => u.planTier === "pro").length;
        const metrics = {
          totalUsers: adminUsers.length,
          proUsers,
          freeUsers: adminUsers.length - proUsers,
          pendingUpiCount: flatUpiRequests.filter(
            (r) => r.status === "pending_verification"
          ).length,
          aiUsedToday: adminUsers.reduce((sum, u) => sum + u.usage.used.ai, 0),
          voiceUsedToday: adminUsers.reduce((sum, u) => sum + u.usage.used.voice, 0),
          suspendedUsers: adminUsers.filter((u) => u.suspended).length,
        };

        return NextResponse.json({
          metrics,
          users: adminUsers,
          upiRequests: flatUpiRequests,
        });
      }

      if (id === "users" && sub && !subId && method === "PATCH") {
        const target = await db.findUserById(sub);
        if (!target) {
          return NextResponse.json({ message: "User not found." }, { status: 404 });
        }

        const body = (await req.json().catch(() => ({}))) as {
          planTier?: unknown;
          addAiCredits?: unknown;
          addVoiceCredits?: unknown;
          bonusAiCredits?: unknown;
          bonusVoiceCredits?: unknown;
          resetDailyQuota?: unknown;
          suspended?: unknown;
        };

        const currentPrefs = (target.preferences || {}) as Record<string, unknown>;
        const nextPrefs: Record<string, unknown> = { ...currentPrefs };

        if (typeof body.suspended === "boolean") {
          if (target.id === user.id || isAdminEmail(target.email)) {
            return NextResponse.json(
              { message: "Cannot suspend an administrator account." },
              { status: 403 }
            );
          }
          nextPrefs.suspended = body.suspended;
        }

        if (body.planTier === "free" || body.planTier === "pro") {
          nextPrefs.plan = body.planTier;
          delete nextPrefs.demoTestTier;
        }

        let nextBonusAi = sanitizeBonusCredits(currentPrefs._bonusAiCredits);
        if (
          typeof body.bonusAiCredits === "number" &&
          Number.isFinite(body.bonusAiCredits)
        ) {
          nextBonusAi = Math.max(0, Math.floor(body.bonusAiCredits));
        }
        if (
          typeof body.addAiCredits === "number" &&
          Number.isFinite(body.addAiCredits)
        ) {
          nextBonusAi = Math.max(0, nextBonusAi + Math.floor(body.addAiCredits));
        }
        nextPrefs._bonusAiCredits = nextBonusAi;

        let nextBonusVoice = sanitizeBonusCredits(currentPrefs._bonusVoiceCredits);
        if (
          typeof body.bonusVoiceCredits === "number" &&
          Number.isFinite(body.bonusVoiceCredits)
        ) {
          nextBonusVoice = Math.max(0, Math.floor(body.bonusVoiceCredits));
        }
        if (
          typeof body.addVoiceCredits === "number" &&
          Number.isFinite(body.addVoiceCredits)
        ) {
          nextBonusVoice = Math.max(
            0,
            nextBonusVoice + Math.floor(body.addVoiceCredits)
          );
        }
        nextPrefs._bonusVoiceCredits = nextBonusVoice;

        if (body.resetDailyQuota === true) {
          const offset =
            typeof nextPrefs._clientTimezoneOffsetMinutes === "number"
              ? nextPrefs._clientTimezoneOffsetMinutes
              : undefined;
          const dateKey = getUsageDateKey(offset);
          nextPrefs._usageCounters = { dateKey, aiUsed: 0, voiceUsed: 0 };
        }

        const updated =
          (await db.updateUser(target.id, {
            preferences: nextPrefs as DbUser["preferences"],
          })) || { ...target, preferences: nextPrefs as DbUser["preferences"] };

        const [quizzes, activities] = await Promise.all([
          db.listQuizzes(updated.id),
          db.listActivities(updated.id, 100),
        ]);
        const adminUser = buildAdminUserRecord(
          updated,
          quizzes.length,
          activities.map((a) => a.time)
        );
        return NextResponse.json({
          success: true,
          user: adminUser,
          usage: adminUser.usage,
        });
      }

      if (id === "users" && sub && !subId && method === "DELETE") {
        const target = await db.findUserById(sub);
        if (!target) {
          return NextResponse.json({ message: "User not found." }, { status: 404 });
        }
        if (target.id === user.id || isAdminEmail(target.email)) {
          return NextResponse.json(
            { message: "Cannot delete an administrator account." },
            { status: 403 }
          );
        }
        const deleted = await db.deleteUser(sub);
        if (!deleted) {
          return NextResponse.json({ message: "User not found." }, { status: 404 });
        }
        return NextResponse.json({ success: true, deletedUserId: sub });
      }

      if (id === "upi-requests" && sub && !subId && method === "PATCH") {
        const body = (await req.json().catch(() => ({}))) as {
          userId?: unknown;
          action?: unknown;
        };
        const action =
          body.action === "approve" || body.action === "reject"
            ? body.action
            : null;
        if (!action) {
          return NextResponse.json(
            { message: 'Invalid action. Expected "approve" or "reject".' },
            { status: 400 }
          );
        }

        let target: DbUser | null = null;
        const requestedUserId =
          typeof body.userId === "string" ? body.userId.trim() : "";
        if (requestedUserId) {
          target = await db.findUserById(requestedUserId);
        } else {
          const allUsers = await db.listAllUsers();
          target =
            allUsers.find((u) => {
              const p = (u.preferences || {}) as Record<string, unknown>;
              return sanitizeUpiRequests(p._upiRequests).some((r) => r.id === sub);
            }) || null;
        }

        if (!target) {
          return NextResponse.json({ message: "User not found." }, { status: 404 });
        }

        const currentPrefs = (target.preferences || {}) as Record<string, unknown>;
        const existingRequests = sanitizeUpiRequests(currentPrefs._upiRequests);
        const matchIdx = existingRequests.findIndex((r) => r.id === sub);
        if (matchIdx === -1) {
          return NextResponse.json(
            { message: "UPI upgrade request not found." },
            { status: 404 }
          );
        }

        const nextStatus = action === "approve" ? "verified" : "rejected";
        const updatedRequests = existingRequests.map((r) =>
          r.id === sub ? { ...r, status: nextStatus as typeof r.status } : r
        );
        const nextPrefs: Record<string, unknown> = {
          ...currentPrefs,
          _upiRequests: updatedRequests,
        };
        if (action === "approve") {
          nextPrefs.plan = "pro";
          delete nextPrefs.demoTestTier;
        }

        const updatedUser =
          (await db.updateUser(target.id, {
            preferences: nextPrefs as DbUser["preferences"],
          })) || { ...target, preferences: nextPrefs as DbUser["preferences"] };
        const updatedRequest = updatedRequests[matchIdx];
        await safeAddActivity(
          db,
          target.id,
          action === "approve" ? "Pro plan activated via UPI" : "UPI verification rejected",
          `${updatedRequest.planLabel} (${updatedRequest.utr})`
        );

        return NextResponse.json({
          success: true,
          request: {
            ...updatedRequest,
            userId: updatedUser.id,
            userName: updatedUser.name,
            userEmail: updatedUser.email,
          },
          usage: getUserQuotaUsage(updatedUser),
          user: toPublicUser(updatedUser),
        });
      }

      return NextResponse.json({ message: "Admin endpoint not found." }, { status: 404 });
    }

    // ------------------------------------------------------------------
    // WORKSPACES ROUTES (delegated directly to workspace-server.ts)
    // ------------------------------------------------------------------
    if (resource === "workspaces") {
      return handleWorkspaceRequest(req, segments, db, user);
    }

    // ------------------------------------------------------------------
    // NOTES ROUTES
    // ------------------------------------------------------------------
    if (resource === "notes") {
      if (!id && method === "GET") {
        const notes = await db.listNotes(user.id);
        return NextResponse.json({ notes });
      }
      if (id === "upload" && method === "POST") {
        const form = await req.formData();
        const file = form.get("file");
        const titleInput = String(form.get("title") || "").trim();
        if (!(file instanceof File)) {
          return NextResponse.json({ message: "File is required." }, { status: 400 });
        }
        if (file.size > 15 * 1024 * 1024) {
          return NextResponse.json({ message: "File exceeds 15 MB limit." }, { status: 400 });
        }
        const parsed = await extractAndAnalyzeUpload(file);
        const note = await db.createNote({
          userId: user.id,
          title: titleInput || parsed.suggestedTitle,
          fileType: mapFileType(file.type, file.name),
          fileUrl: "",
          pageCount: parsed.pageCount,
          extractedText: parsed.text,
        });
        await safeAddActivity(db, user.id, "Uploaded note", note.title);
        void notifyUserContentCreated(db, user, {
          kind: "note",
          title: note.title,
          resourceId: note._id,
        });
        return NextResponse.json({ note }, { status: 201 });
      }
      if (id && method === "DELETE") {
        await db.deleteNote(id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // QUIZZES ROUTES
    // ------------------------------------------------------------------
    if (resource === "quizzes") {
      if (!id && method === "GET") {
        const quizzes = await db.listQuizzes(user.id);
        return NextResponse.json({ quizzes });
      }
      if (id && !sub && method === "GET") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        const workspaceId = await findWorkspaceIdForQuiz(db, user, quiz._id);
        return NextResponse.json({
          quiz: workspaceId ? { ...quiz, workspaceId } : quiz,
        });
      }
      if (id && !sub && method === "DELETE") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        await db.deleteQuiz(id, user.id);
        await removeQuizFromWorkspaceEnvelope(db, user, id);
        await safeAddActivity(db, user.id, "Deleted quiz", quiz.title);
        return NextResponse.json({ success: true });
      }
      if (id && sub === "submit" && method === "POST") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        const body = (await req.json().catch(() => ({}))) as { answers?: string[] };
        const answers = Array.isArray(body.answers) ? body.answers : [];
        const results = quiz.questions.map((q, index) => {
          const submitted = String(answers[index] || "");
          const expected = String(q.answer || "").trim();
          const graded = gradeQuizAnswer(
            {
              type: (q.type as QuizQuestionType) || "short",
              answer: expected,
              matchPairs: q.matchPairs,
            },
            submitted
          );
          return {
            index,
            correct: graded.correct,
            points: graded.points,
            expected,
            explanation: buildMistakeExplanationSummary({
              prompt: q.prompt,
              userAnswer: submitted,
              expectedAnswer: expected,
              explanation: q.explanation,
              points: graded.points,
            }),
          };
        });
        const totalPoints = results.reduce((sum, r) => sum + r.points, 0);
        const score = results.length ? Math.round(totalPoints / results.length) : 0;
        const attempts = [...(quiz.attempts || []), { score, takenAt: new Date().toISOString() }];
        await db.updateQuiz(id, user.id, { attempts });
        await safeAddActivity(db, user.id, `Completed quiz (${score}%)`, quiz.title);
        return NextResponse.json({ score, results });
      }
      if (id && sub === "regenerate" && method === "POST") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI quiz regeneration requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const linkedWsId = await findWorkspaceIdForQuiz(db, user, quiz._id);
        const wsCtx = linkedWsId
          ? await prepareWorkspaceStudyContext(db, user, linkedWsId)
          : null;
        const note = quiz.noteId ? await db.getNote(quiz.noteId, user.id) : null;
        const sourceText =
          wsCtx?.sourceText ||
          (note?.extractedText ? `Study Note "${note.title}":\n${note.extractedText}` : "") ||
          `Topic: ${quiz.title}\nPrevious questions:\n${quiz.questions.map((q) => `- ${q.prompt} (Answer: ${q.answer})`).join("\n")}`;

        const allowedSet = new Set<QuizQuestionType>([
          "mcq",
          "true_false",
          "fill_blank",
          "short",
          "match",
          "scenario",
          "conceptual",
        ]);
        const existingTypes = Array.from(
          new Set(
            quiz.questions
              .map((q) => q.type as QuizQuestionType)
              .filter((t) => allowedSet.has(t))
          )
        );
        const requestedTypes: QuizQuestionType[] =
          existingTypes.length > 0 ? existingTypes : ["mcq", "true_false", "fill_blank", "match"];
        const targetCount = Math.max(3, Math.min(20, quiz.questions.length || 5));

        const aiResult = await callStudyAiJson<{
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            matchPairs?: { left: string; right: string }[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's expert assessment designer. Generate ${targetCount} brand-new ${quiz.difficulty}-level questions testing the same study material from fresh angles—do NOT repeat any previous question verbatim.
Allowed question types: ${requestedTypes.join(", ")}.
${requestedTypes.length === 1 ? `ALL questions MUST use type "${requestedTypes[0]}".` : `Distribute questions across ONLY: ${requestedTypes.join(", ")}.`}
Return ONLY valid JSON: {"questions": [{"type": string, "prompt": string, "options"?: string[], "matchPairs"?: [{"left": string, "right": string}], "answer": string, "explanation": string}]}
Rules:
- For "mcq", include 4 distinct, plausible options and set "answer" to match one option verbatim.
- For "true_false", set "options" to ["True", "False"] and "answer" to "True" or "False".
- For "fill_blank", include "____" in "prompt" for the key term and set "answer" to the exact missing term/phrase.
- For "match", provide "matchPairs": 3-4 {"left": string, "right": string} pairs and "answer": "left1=right1; left2=right2; ...".
- Include a concise "explanation" for every question.`,
          `${sourceText.slice(0, 14000)}\n\nAvoid repeating these previous prompts:\n${quiz.questions.map((q) => `- ${q.prompt}`).join("\n")}`,
          targetCount > 10 ? 4800 : 2800,
          { thinkingLevel: "medium" }
        );

        const regenerated = normalizeAiQuizQuestions(
          aiResult?.questions,
          targetCount,
          requestedTypes
        );
        if (regenerated.length === 0) {
          return NextResponse.json(
            { message: "Could not generate fresh quiz questions right now. Please retry." },
            { status: 502 }
          );
        }

        const updated = await db.updateQuiz(id, user.id, {
          questions: regenerated.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            matchPairs: q.matchPairs,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });
        return NextResponse.json({ quiz: updated || quiz });
      }
    }

    // ------------------------------------------------------------------
    // FLASHCARDS ROUTES
    // ------------------------------------------------------------------
    if (resource === "flashcards") {
      if (!id && method === "GET") {
        const sets = await db.listFlashcardSets(user.id);
        return NextResponse.json({ sets });
      }
      if (id && !sub && method === "GET") {
        const set = await db.getFlashcardSet(id, user.id);
        if (!set) return NextResponse.json({ message: "Flashcard set not found" }, { status: 404 });
        return NextResponse.json({ set });
      }
      if (id && !sub && method === "DELETE") {
        const set = await db.getFlashcardSet(id, user.id);
        if (!set) return NextResponse.json({ message: "Flashcard set not found" }, { status: 404 });
        await db.deleteFlashcardSet(id, user.id);
        await removeFlashcardDeckFromWorkspaceEnvelope(db, user, id);
        await safeAddActivity(db, user.id, "Deleted flashcards", set.name);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // SPACED-REPETITION STUDY QUEUE
    // ------------------------------------------------------------------
    if (resource === "study-queue" && !id && method === "GET") {
      const queue = await getUserStudyQueue(db, user);
      return NextResponse.json(queue);
    }

    // ------------------------------------------------------------------
    // MIND MAPS ROUTES
    // ------------------------------------------------------------------
    if (resource === "mind-maps") {
      if (!id && method === "GET") {
        const maps = await db.listMindMaps(user.id);
        return NextResponse.json({ maps });
      }
      if (id && !sub && method === "GET") {
        const map = await db.getMindMap(id, user.id);
        if (!map) return NextResponse.json({ message: "Mind map not found" }, { status: 404 });
        return NextResponse.json({ map });
      }
      if (id && !sub && method === "PATCH") {
        const body = (await req.json().catch(() => ({}))) as {
          nodes?: MindMapRecord["nodes"];
          title?: string;
        };
        const map = await db.updateMindMap(id, user.id, body);
        if (!map) return NextResponse.json({ message: "Mind map not found" }, { status: 404 });
        return NextResponse.json({ map });
      }
      if (id && !sub && method === "DELETE") {
        const existing = await db.getMindMap(id, user.id);
        await db.deleteMindMap(id, user.id);
        await removeMindMapFromWorkspaceEnvelope(db, user, id);
        if (existing) {
          await safeAddActivity(db, user.id, "Deleted mind map", existing.title);
        }
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // PLANNER ROUTES
    // ------------------------------------------------------------------
    if (resource === "planner") {
      if (!id && method === "GET") {
        const all = await db.listPlannerTasks(user.id);
        const todayKey = new Date().toISOString().slice(0, 10);
        const tasks = all.filter((t) => (t.dueDate || "").slice(0, 10) === todayKey);
        return NextResponse.json({ tasks });
      }
      if (id === "week" && method === "GET") {
        const tasks = await db.listPlannerTasks(user.id);
        return NextResponse.json({ tasks });
      }
      if (!id && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as Partial<PlannerTaskRecord>;
        const title = String(body.title || "").trim();
        if (!title) return NextResponse.json({ message: "Task title required." }, { status: 400 });
        const task = await db.createPlannerTask({
          userId: user.id,
          title,
          status: body.status || "Pending",
          scheduledTime: body.scheduledTime || "10:00 AM",
          dueDate: body.dueDate || new Date().toISOString(),
        });
        await db.addActivity(user.id, "Scheduled task", task.title);
        return NextResponse.json({ task }, { status: 201 });
      }
      if (id && method === "PATCH") {
        const body = (await req.json().catch(() => ({}))) as Partial<PlannerTaskRecord>;
        const shouldResetReminder =
          body.dueDate !== undefined || body.scheduledTime !== undefined;
        const task = await db.updatePlannerTask(id, user.id, {
          ...body,
          ...(shouldResetReminder ? { reminderSent: false } : {}),
        });
        if (!task) return NextResponse.json({ message: "Task not found" }, { status: 404 });
        return NextResponse.json({ task });
      }
      if (id && method === "DELETE") {
        await db.deletePlannerTask(id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // NOTIFICATIONS & WEB PUSH ROUTES
    // ------------------------------------------------------------------
    if (resource === "notifications") {
      if (id === "vapid-public-key" && method === "GET") {
        const { publicKey } = getOrCreateVapidKeys();
        return NextResponse.json({ publicKey });
      }

      if (id === "subscribe" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          subscription?: PushSubscriptionPayload;
          timezoneOffsetMinutes?: number;
        };
        const subPayload = body.subscription;
        if (
          !subPayload ||
          typeof subPayload.endpoint !== "string" ||
          !subPayload.keys?.p256dh ||
          !subPayload.keys?.auth
        ) {
          return NextResponse.json(
            { message: "Valid Web Push subscription object is required." },
            { status: 400 }
          );
        }
        const count = await savePushSubscriptionForUser(
          db,
          user,
          subPayload,
          req.headers.get("user-agent") || undefined,
          body.timezoneOffsetMinutes
        );
        return NextResponse.json({ subscribed: true, count });
      }

      if (id === "unsubscribe" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          endpoint?: string;
        };
        const count = await removePushSubscriptionForUser(
          db,
          user,
          typeof body.endpoint === "string" ? body.endpoint : undefined
        );
        return NextResponse.json({ subscribed: count > 0, count });
      }

      if (id === "sync" && (method === "POST" || method === "GET")) {
        const body =
          method === "POST"
            ? ((await req.json().catch(() => ({}))) as {
                timezoneOffsetMinutes?: number;
              })
            : {};
        const tzParam = req.nextUrl.searchParams.get("tz");
        const tzOffsetMinutes =
          typeof body.timezoneOffsetMinutes === "number"
            ? body.timezoneOffsetMinutes
            : tzParam !== null && tzParam.trim() !== ""
              ? Number(tzParam)
              : undefined;
        const result = await syncUserDueRemindersAndNotifications(db, user, {
          tzOffsetMinutes,
        });
        return NextResponse.json(result);
      }

      if (id === "streak-check" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          minHourLocal?: number;
          timezoneOffsetMinutes?: number;
        };
        if (typeof body.timezoneOffsetMinutes === "number") {
          await recordUserPresence(db, user, {
            tzOffsetMinutes: body.timezoneOffsetMinutes,
          });
        }
        const result = await checkAndSendDailyStreakReminderForUser(db, user, {
          minHourLocal:
            typeof body.minHourLocal === "number" ? body.minHourLocal : undefined,
        });
        return NextResponse.json(result);
      }

      if (id === "send" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          action?: string;
          subject?: string;
          href?: string;
          kind?: NotificationKind;
          ctaLabel?: string;
        };
        const action = String(body.action || "StudyWeb Notification").trim();
        const subject = String(body.subject || "").trim();
        if (!subject) {
          return NextResponse.json(
            { message: "Notification message is required." },
            { status: 400 }
          );
        }
        const result = await dispatchNotificationToUser(db, user, {
          action,
          subject,
          href: typeof body.href === "string" ? body.href : "/dashboard",
          kind: body.kind || "default",
          ctaLabel: typeof body.ctaLabel === "string" ? body.ctaLabel : undefined,
        });
        return NextResponse.json(result);
      }

      if (id === "test" && method === "POST") {
        const result = await dispatchNotificationToUser(db, user, {
          id: `test-${Date.now()}`,
          action: "StudyWeb Notifications Active",
          subject:
            "Push alerts are connected and will notify you even when the browser is closed.",
          href: "/settings",
          kind: "reminder",
          ctaLabel: "Notification settings",
          bypassPrefs: true,
        });
        return NextResponse.json({
          ok: true,
          ...result,
        });
      }

      if (!id && method === "DELETE") {
        await clearUserStoredNotifications(db, user);
        return NextResponse.json({ success: true });
      }
    }

    // ------------------------------------------------------------------
    // BILLING & USAGE QUOTA ROUTES
    // ------------------------------------------------------------------
    if (resource === "billing") {
      const latestUser = (await db.findUserById(user.id)) || user;
      const demoModeAvailable =
        isAdminEmail(latestUser.email) ||
        latestUser.email.toLowerCase() === "demo@studymind.ai" ||
        process.env.ENABLE_DEMO_BILLING_PREVIEW === "true";

      if (id === "usage" && method === "GET") {
        return NextResponse.json({
          usage: {
            ...getUserQuotaUsage(latestUser),
            demoModeAvailable,
          },
        });
      }

      if (id === "upi-request" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          utr?: unknown;
          planId?: unknown;
          billingCycle?: unknown;
          note?: unknown;
          idempotencyKey?: unknown;
        };
        const rawIdemKey =
          req.headers.get("idempotency-key") ||
          (typeof body.idempotencyKey === "string" ? body.idempotencyKey : "");
        const idempotencyKey = rawIdemKey.trim().slice(0, 96);

        const verdict = validateUpiUtr(typeof body.utr === "string" ? body.utr : "");
        if (!verdict.valid) {
          return NextResponse.json(
            { message: verdict.error || "Invalid UPI UTR reference." },
            { status: 400 }
          );
        }
        const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
        const existing = sanitizeUpiRequests(currentPrefs._upiRequests);

        if (idempotencyKey && existing.some((r) => r.idempotencyKey === idempotencyKey)) {
          return NextResponse.json(
            { message: "This payment order has already been submitted. Duplicate orders are refused." },
            { status: 409 }
          );
        }
        if (existing.some((r) => r.utr === verdict.cleaned)) {
          return NextResponse.json(
            { message: "This UTR reference has already been submitted for verification." },
            { status: 409 }
          );
        }
        const planId: "pro" | "squad" = body.planId === "squad" ? "squad" : "pro";
        const billingCycle: BillingCadence =
          body.billingCycle === "annual" ? "annual" : "monthly";
        if (
          existing.some(
            (r) =>
              r.status === "pending_verification" &&
              r.planId === planId &&
              r.billingCycle === billingCycle
          )
        ) {
          return NextResponse.json(
            {
              message:
                "An order for this plan and billing cycle is already pending verification.",
            },
            { status: 409 }
          );
        }

        const request: UpiUpgradeRequest = {
          id: crypto.randomUUID(),
          utr: verdict.cleaned,
          planId,
          planLabel: planId === "squad" ? "Study Squad" : "Pro Student",
          billingCycle,
          amountInr: getPlanAmountInr(planId, billingCycle),
          status: "pending_verification",
          ...(idempotencyKey ? { idempotencyKey } : {}),
          ...(typeof body.note === "string" && body.note.trim()
            ? { note: body.note.trim().slice(0, 140) }
            : {}),
          submittedAt: new Date().toISOString(),
        };
        const nextPrefs = {
          ...currentPrefs,
          _upiRequests: [request, ...existing].slice(0, 12),
        };
        const updated = await db.updateUser(user.id, {
          preferences: nextPrefs as DbUser["preferences"],
        });
        await safeAddActivity(
          db,
          user.id,
          "Submitted UPI upgrade verification",
          `${request.planLabel} (${request.utr})`
        );
        return NextResponse.json(
          {
            request,
            usage: {
              ...getUserQuotaUsage(updated || { ...latestUser, preferences: nextPrefs as DbUser["preferences"] }),
              demoModeAvailable,
            },
          },
          { status: 201 }
        );
      }

      if (id === "demo-tier" && method === "POST") {
        if (!demoModeAvailable) {
          return NextResponse.json(
            {
              message:
                "Demo tier preview is disabled on standard live accounts. Submit a UPI upgrade or contact an administrator.",
            },
            { status: 403 }
          );
        }
        const body = (await req.json().catch(() => ({}))) as { tier?: unknown };
        const nextTier: PlanTier | null =
          body.tier === "pro" || body.tier === "free" ? body.tier : null;
        const currentPrefs = {
          ...((latestUser.preferences || {}) as Record<string, unknown>),
        };
        if (nextTier) {
          currentPrefs.demoTestTier = nextTier;
        } else {
          delete currentPrefs.demoTestTier;
        }
        const updated =
          (await db.updateUser(user.id, {
            preferences: currentPrefs as DbUser["preferences"],
          })) || { ...latestUser, preferences: currentPrefs as DbUser["preferences"] };
        const offset =
          typeof currentPrefs._clientTimezoneOffsetMinutes === "number"
            ? currentPrefs._clientTimezoneOffsetMinutes
            : undefined;
        const dateKey = new Date(Date.now() - (offset || 0) * 60_000)
          .toISOString()
          .slice(0, 10);
        return NextResponse.json({
          usage: {
            ...resolveEffectivePlanState(currentPrefs, dateKey),
            demoModeAvailable,
          },
          user: toPublicUser(updated),
        });
      }

      if (id === "consume-voice" && method === "POST") {
        const blocked = enforceQuotaCheck(latestUser, "voice");
        if (blocked) return blocked;
        const usage = await recordQuotaUsage(db, latestUser, "voice");
        await safeAddActivity(db, user.id, "Started Voice Tutor session", "Spoken coaching");
        return NextResponse.json({ usage });
      }
    }

    // ------------------------------------------------------------------
    // CROSS-DEVICE SAVED SUMMARIES ROUTES
    // ------------------------------------------------------------------
    if (resource === "summaries") {
      const latestUser = (await db.findUserById(user.id)) || user;
      const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
      const readList = (raw: unknown): SavedAiSummaryItem[] => {
        if (!Array.isArray(raw)) return [];
        const seen = new Set<string>();
        const list: SavedAiSummaryItem[] = [];
        for (const entry of raw) {
          const clean = sanitizeSavedAiSummaryItem(entry);
          if (clean && !seen.has(clean.id)) {
            seen.add(clean.id);
            list.push(clean);
          }
        }
        return list.slice(0, MAX_SAVED_AI_SUMMARIES);
      };

      if (!id && method === "GET") {
        return NextResponse.json({ summaries: readList(currentPrefs._savedSummaries) });
      }

      if (!id && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { item?: unknown };
        const clean = sanitizeSavedAiSummaryItem(body.item);
        if (!clean) {
          return NextResponse.json({ message: "Valid summary item is required." }, { status: 400 });
        }
        const existing = readList(currentPrefs._savedSummaries);
        const nextList = [clean, ...existing.filter((x) => x.id !== clean.id)].slice(
          0,
          MAX_SAVED_AI_SUMMARIES
        );
        await db.updateUser(user.id, {
          preferences: {
            ...currentPrefs,
            _savedSummaries: nextList,
          } as DbUser["preferences"],
        });
        return NextResponse.json({ summary: clean, summaries: nextList }, { status: 201 });
      }

      if (id && method === "DELETE") {
        const existing = readList(currentPrefs._savedSummaries);
        const nextList = existing.filter((x) => x.id !== id);
        await db.updateUser(user.id, {
          preferences: {
            ...currentPrefs,
            _savedSummaries: nextList,
          } as DbUser["preferences"],
        });
        return NextResponse.json({ success: true, summaries: nextList });
      }
    }

    // ------------------------------------------------------------------
    // PROGRESS ROUTES
    // ------------------------------------------------------------------
    if (resource === "progress") {
      if (id === "study-time" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          dateKey?: unknown;
          deltaSeconds?: unknown;
        };
        const dateKey =
          typeof body.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)
            ? body.dateKey
            : toLocalDateKey(new Date()) || new Date().toISOString().slice(0, 10);
        const rawDelta = Number(body.deltaSeconds);
        const deltaSeconds =
          Number.isFinite(rawDelta) && rawDelta > 0
            ? Math.min(300, Math.round(rawDelta))
            : 0;

        const latestUser = (await db.findUserById(user.id)) || user;
        const currentPrefs = (latestUser.preferences || {}) as Record<string, unknown>;
        const goalMinutes = normalizeDailyStudyGoalMinutes(
          currentPrefs.dailyStudyGoalMinutes
        );
        const timeMap = pruneStudyTimeByDate(currentPrefs.studyTimeByDate);
        const prevSeconds = timeMap[dateKey] ?? 0;
        const nextSeconds = Math.min(86_400, prevSeconds + deltaSeconds);
        timeMap[dateKey] = nextSeconds;

        const completedList = Array.isArray(currentPrefs.streakCompletedDates)
          ? (currentPrefs.streakCompletedDates as unknown[]).filter(
              (d): d is string =>
                typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          : [];
        const goalCompleted =
          nextSeconds >= goalMinutes * 60 || completedList.includes(dateKey);
        let newlyCompleted = false;
        if (goalCompleted && !completedList.includes(dateKey)) {
          completedList.push(dateKey);
          completedList.sort();
          newlyCompleted = true;
        }

        const nextPrefs = {
          ...currentPrefs,
          dailyStudyGoalMinutes: goalMinutes,
          studyTimeByDate: timeMap,
          streakCompletedDates: completedList.slice(-365),
          _lastActivityDateKey: dateKey,
        };
        const updated = await db.updateUser(user.id, {
          preferences: nextPrefs as ApiUser["preferences"],
        });

        if (newlyCompleted) {
          await safeAddActivity(
            db,
            user.id,
            "Completed daily study goal",
            `${goalMinutes} min focus goal completed`
          );
        }

        return NextResponse.json({
          dateKey,
          studiedSeconds: nextSeconds,
          goalMinutes,
          goalCompleted,
          newlyCompleted,
          user: toPublicUser(
            updated || {
              ...latestUser,
              preferences: nextPrefs as ApiUser["preferences"],
            }
          ),
        });
      }

      if (id === "activities" && method === "DELETE") {
        await db.clearActivities(user.id);
        return NextResponse.json({ success: true });
      }
      if (!id && method === "GET") {
        const [notes, quizzes, sets, activities, tasks, quizWorkspaceMap] = await Promise.all([
          db.listNotes(user.id),
          db.listQuizzes(user.id),
          db.listFlashcardSets(user.id),
          db.listActivities(user.id, 100),
          db.listPlannerTasks(user.id),
          getUserQuizWorkspaceMap(db, user).catch(() => ({})),
        ]);

        const attempts = quizzes.flatMap((q) =>
          (q.attempts || []).map((a) => ({ quizId: q._id, topic: q.title, ...a }))
        );
        const averageScore = attempts.length
          ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length)
          : 0;
        const flashcardsStudied = sets.reduce((s, set) => s + set.cards.length, 0);
        const weakTopicDetails = computeWeakTopics(quizzes, {
          limit: 12,
          workspaceByQuizId: quizWorkspaceMap,
        });

        const now = new Date();
        const weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
        const days = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(now);
          d.setDate(now.getDate() - (6 - i));
          const key = toLocalDateKey(d) || "";
          return {
            key,
            label: weekdayShort[d.getDay()],
          };
        });
        const activityCountByDay = new Map<string, number>();
        for (const a of activities) {
          const key = toLocalDateKey(a.time);
          if (key) {
            activityCountByDay.set(key, (activityCountByDay.get(key) ?? 0) + 1);
          }
        }
        const attemptCountByDay = new Map<string, number>();
        const attemptScoreSumByDay = new Map<string, number>();
        for (const a of attempts) {
          if (!a.takenAt) continue;
          const key = toLocalDateKey(a.takenAt);
          if (!key) continue;
          attemptCountByDay.set(key, (attemptCountByDay.get(key) ?? 0) + 1);
          attemptScoreSumByDay.set(key, (attemptScoreSumByDay.get(key) ?? 0) + a.score);
        }
        const cardsCountByDay = new Map<string, number>();
        for (const f of sets) {
          const key = toLocalDateKey(f.createdAt);
          if (key) {
            cardsCountByDay.set(key, (cardsCountByDay.get(key) ?? 0) + f.cards.length);
          }
        }
        const recordedStudyTimeMap = pruneStudyTimeByDate(
          user.preferences?.studyTimeByDate,
          90,
          now
        );
        const totalRecordedHours =
          Object.values(recordedStudyTimeMap).reduce((sum, secs) => sum + secs, 0) /
          3600;
        const legacyStudyHours = activities.length * 0.35 + notes.length * 0.5;

        const completedTasks = tasks.filter((t) => t.status === "Done").length;
        const taskRatio = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
        const overallProgress = Math.min(
          100,
          Math.round((averageScore + taskRatio) / (attempts.length && tasks.length ? 2 : 1))
        );

        const payload: ProgressPayload = {
          stats: {
            studyHours:
              Math.round(Math.max(legacyStudyHours, totalRecordedHours) * 10) / 10,
            quizzesCompleted: attempts.length,
            flashcardsStudied,
            averageScore,
            notesCount: notes.length,
            weakTopics: weakTopicDetails.length,
            overallProgress,
          },
          recentActivity: activities.map((a) => ({
            id: a.id,
            action: a.action,
            subject: a.subject,
            time: a.time,
          })),
          activityDates: activities.map((a) => a.time),
          weakTopicDetails,
          trends: {
            studyHours: days.map(({ key, label }) => {
              const recordedHours = key
                ? Math.round(((recordedStudyTimeMap[key] ?? 0) / 3600) * 10) / 10
                : 0;
              const actCount = key ? (activityCountByDay.get(key) ?? 0) : 0;
              const legacyHours = Math.round(actCount * 0.4 * 10) / 10;
              return {
                day: label,
                value: Math.max(legacyHours, recordedHours),
              };
            }),
            quizzesCompleted: days.map(({ key, label }) => ({
              day: label,
              value: key ? (attemptCountByDay.get(key) ?? 0) : 0,
            })),
            flashcardsStudied: days.map(({ key, label }) => ({
              day: label,
              value: key ? (cardsCountByDay.get(key) ?? 0) : 0,
            })),
            averageScore: days.map(({ key, label }) => {
              const count = key ? (attemptCountByDay.get(key) ?? 0) : 0;
              const scoreSum = key ? (attemptScoreSumByDay.get(key) ?? 0) : 0;
              return {
                day: label,
                value: count ? Math.round(scoreSum / count) : 0,
              };
            }),
            activity: days.map(({ key, label }) => ({
              day: label,
              value: key ? (activityCountByDay.get(key) ?? 0) : 0,
            })),
            studyTime: days.map(({ key, label }) => {
              const recordedMins = key ? Math.round((recordedStudyTimeMap[key] ?? 0) / 60) : 0;
              const actCount = key ? (activityCountByDay.get(key) ?? 0) : 0;
              const legacyMins = Math.round(actCount * 25);
              return {
                day: label,
                value: Math.max(legacyMins, recordedMins),
              };
            }),
          },
          overviewBreakdown: [
            { name: "Notes", value: notes.length, color: "#8b5cf6" },
            { name: "Quizzes", value: quizzes.length, color: "#3b82f6" },
            { name: "Flashcards", value: sets.length, color: "#10b981" },
            { name: "Tasks Done", value: completedTasks, color: "#f59e0b" },
          ],
        };
        return NextResponse.json(payload);
      }
    }

    // ------------------------------------------------------------------
    // AI ROUTES
    // ------------------------------------------------------------------
    if (resource === "ai" && method === "POST") {
      if (id === "chat") {
        const body = (await req.json().catch(() => ({}))) as {
          message?: unknown;
          workspaceId?: unknown;
          noteId?: unknown;
          history?: unknown;
        };
        const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
        if (!rawMessage) {
          return NextResponse.json(
            { message: "Please enter a question for the AI Tutor." },
            { status: 400 }
          );
        }
        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI Tutor requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const message = rawMessage.slice(0, MAX_TUTOR_MESSAGE_CHARS);
        const workspaceId =
          typeof body.workspaceId === "string" && body.workspaceId.trim()
            ? body.workspaceId.trim()
            : undefined;
        const noteId =
          typeof body.noteId === "string" && body.noteId.trim()
            ? body.noteId.trim()
            : undefined;
        const history = sanitizeChatHistory(body.history);

        let systemInstruction: string;
        let sources: { title: string; excerpt: string }[] = [];
        let workspaceName: string | undefined;
        let materialCount: number | undefined;

        const normalizedSmallTalk = message
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        const isSmallTalk =
          normalizedSmallTalk.length > 0 &&
          normalizedSmallTalk.split(" ").length <= 4 &&
          /^(hi|hello|hey|yo|sup|good morning|good afternoon|good evening|thanks|thank you|ty|ok|okay|cool|nice|got it|sounds good|bye|goodbye)$/.test(
            normalizedSmallTalk
          );

        if (workspaceId) {
          const wsCtx = await prepareWorkspaceStudyContext(db, user, workspaceId, {
            skipAnalysis: true,
          });
          if (!wsCtx) {
            return NextResponse.json({ message: "Workspace not found." }, { status: 404 });
          }
          workspaceName = wsCtx.workspace.name;
          materialCount = wsCtx.materials.length;
          systemInstruction = buildWorkspaceTutorSystemInstruction({
            workspaceName: wsCtx.workspace.name,
            subject: wsCtx.workspace.subject,
            analysisOverview: wsCtx.analysisOverview,
            materials: wsCtx.materials,
            summaries: wsCtx.summaries,
          });
          sources = isSmallTalk
            ? []
            : extractRelevantWorkspaceSources(wsCtx.materials, message);
        } else {
          const note = noteId ? await db.getNote(noteId, user.id) : null;
          systemInstruction = buildTutorSystemInstruction(note);
          sources = isSmallTalk ? [] : extractRelevantNoteSources(note, message);
        }

        const result = await callStudyAiChat({
          systemInstruction,
          history,
          message,
        });
        if (!result) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `AI Tutor could not respond right now (${detail}). Please retry.`
                : "AI Tutor could not respond right now. Please retry.",
              retryable: true,
            },
            { status: 502 }
          );
        }

        return NextResponse.json({
          reply: result.reply,
          sources,
          model: result.model,
          ...(workspaceName ? { workspaceName, materialCount } : {}),
        });
      }

      if (id === "explain") {
        const body = (await req.json().catch(() => ({}))) as {
          message?: unknown;
          workspaceId?: unknown;
          history?: unknown;
        };
        const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
        if (!rawMessage) {
          return NextResponse.json({ reply: "", mode: "local" as const });
        }
        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;
        if (!isStudyAiConfigured()) {
          return NextResponse.json({ reply: "", mode: "local" as const });
        }

        const message = rawMessage.slice(0, MAX_TUTOR_MESSAGE_CHARS);
        const workspaceId =
          typeof body.workspaceId === "string" && body.workspaceId.trim()
            ? body.workspaceId.trim()
            : undefined;
        const history = sanitizeChatHistory(body.history);

        let systemInstruction: string;
        if (workspaceId) {
          const wsCtx = await prepareWorkspaceStudyContext(db, user, workspaceId, {
            skipAnalysis: true,
          });
          systemInstruction = wsCtx
            ? buildWorkspaceTutorSystemInstruction({
                workspaceName: wsCtx.workspace.name,
                subject: wsCtx.workspace.subject,
                analysisOverview: wsCtx.analysisOverview,
                materials: wsCtx.materials,
                summaries: wsCtx.summaries,
              })
            : buildTutorSystemInstruction(null);
        } else {
          systemInstruction = buildTutorSystemInstruction(null);
        }

        const result = await callStudyAiChat({
          systemInstruction,
          history,
          message,
        });
        if (!result?.reply) {
          return NextResponse.json({ reply: "", mode: "local" as const });
        }
        const usage = await recordQuotaUsage(db, user, "ai");
        return NextResponse.json({
          reply: result.reply,
          mode: "ai" as const,
          model: result.model,
          usage,
        });
      }

      if (id === "summarise") {
        const body = (await req.json().catch(() => ({}))) as {
          text?: string;
          noteId?: string;
          workspaceId?: string;
        };
        const wsCtx = body.workspaceId
          ? await prepareWorkspaceStudyContext(db, user, body.workspaceId)
          : null;
        if (body.workspaceId && !wsCtx) {
          return NextResponse.json({ message: "Workspace not found." }, { status: 404 });
        }
        const note = body.noteId ? await db.getNote(body.noteId, user.id) : null;
        const parts = [
          wsCtx && wsCtx.materialCount > 0 ? wsCtx.sourceText : "",
          note?.extractedText ? `Uploaded Document "${note.title}":\n${note.extractedText}` : "",
          body.text?.trim() ? `Pasted Notes:\n${body.text.trim()}` : "",
        ].filter(Boolean);
        const sourceText = parts.join("\n\n---\n\n").trim();

        if (sourceText.length < 15) {
          return NextResponse.json(
            { message: "Please provide study text, upload a file, or select a workspace with materials." },
            { status: 400 }
          );
        }
        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;
        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI Summariser requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const aiSummary = await callStudyAiJson<StudySummary>(
          `You are StudyWeb's academic summariser. Analyze the provided study material and distill it into a crisp, exam-ready structured brief.
Return ONLY valid JSON:
{
  "title": "Concise descriptive topic title",
  "quickOverview": "2-3 sentence high-level synthesis explaining the big picture",
  "keyPoints": ["5 to 7 concrete, exam-relevant takeaways grounded strictly in the material"],
  "definitions": [{"term": "Key concept/term", "meaning": "Clear, accurate definition from the material"}],
  "examTips": ["2 to 4 specific tips highlighting common exam traps, distinctions, or relationships"],
  "rememberThis": "One memorable high-yield core takeaway sentence"
}`,
          sourceText.slice(0, 18000),
          2400,
          { thinkingLevel: "low" }
        );

        if (!aiSummary || (!aiSummary.quickOverview && !aiSummary.keyPoints?.length)) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `AI Summariser could not generate a study brief (${detail}). Please retry.`
                : "AI Summariser could not generate a study brief right now. Please retry.",
            },
            { status: 502 }
          );
        }

        const summary: StudySummary = {
          title: aiSummary.title?.trim() || wsCtx?.sourceTitle || note?.title || "Study Brief",
          quickOverview: aiSummary.quickOverview?.trim() || "",
          keyPoints: Array.isArray(aiSummary.keyPoints)
            ? aiSummary.keyPoints.map((p) => String(p).trim()).filter(Boolean).slice(0, 8)
            : [],
          definitions: Array.isArray(aiSummary.definitions)
            ? aiSummary.definitions
                .filter((d) => d && typeof d.term === "string" && typeof d.meaning === "string")
                .map((d) => ({ term: d.term.trim(), meaning: d.meaning.trim() }))
                .slice(0, 8)
            : [],
          examTips: Array.isArray(aiSummary.examTips)
            ? aiSummary.examTips.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
            : [],
          rememberThis: aiSummary.rememberThis?.trim() || "",
        };
        await safeAddActivity(db, user.id, "Generated summary", summary.title || "Summary");
        const usage = await recordQuotaUsage(db, user, "ai");
        void notifyUserContentCreated(db, user, {
          kind: "summary",
          title: summary.title || "Study Summary",
          workspaceId: body.workspaceId,
        });
        return NextResponse.json({ summary, format: "structured", usage });
      }

      if (id === "generate-quiz") {
        const body = (await req.json().catch(() => ({}))) as {
          workspaceId?: string;
          noteId?: string;
          difficulty?: string;
          questionCount?: number;
          questionTypes?: string[];
          chatContext?: string;
          chatThreadTitle?: string;
        };
        const chatContext =
          typeof body.chatContext === "string" ? body.chatContext.trim().slice(0, 4500) : "";
        const chatThreadTitle =
          typeof body.chatThreadTitle === "string" && body.chatThreadTitle.trim()
            ? body.chatThreadTitle.trim().slice(0, 100)
            : "AI Tutor Chat";

        let wsCtx: Awaited<ReturnType<typeof prepareWorkspaceStudyContext>> = null;
        if (body.workspaceId) {
          wsCtx = await prepareWorkspaceStudyContext(db, user, body.workspaceId, {
            chatContext: chatContext || undefined,
            chatThreadTitle,
          });
          if (!wsCtx) {
            return NextResponse.json({ message: "Workspace not found." }, { status: 404 });
          }
          if (wsCtx.materialCount === 0 && chatContext.length < 20) {
            return NextResponse.json(
              {
                message: `Workspace "${wsCtx.workspace.name}" has no study materials yet. Upload a file or paste notes in that workspace first.`,
              },
              { status: 400 }
            );
          }
        }

        const note = !wsCtx && body.noteId ? await db.getNote(body.noteId, user.id) : null;

        if (!wsCtx && !note && chatContext.length < 20) {
          return NextResponse.json(
            { message: "Select a workspace or a previous AI Tutor conversation first." },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI quiz generation requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const difficulty =
          body.difficulty === "Easy" || body.difficulty === "Hard" ? body.difficulty : "Medium";
        const questionCount = Math.max(3, Math.min(20, Number(body.questionCount) || 6));
        const validQTypeSet = new Set<QuizQuestionType>([
          "mcq",
          "true_false",
          "fill_blank",
          "short",
          "match",
          "scenario",
          "conceptual",
        ]);
        const filteredTypes = Array.isArray(body.questionTypes)
          ? body.questionTypes.filter((t): t is QuizQuestionType =>
              validQTypeSet.has(t as QuizQuestionType)
            )
          : [];
        const requestedTypes: QuizQuestionType[] =
          filteredTypes.length > 0
            ? filteredTypes
            : ["mcq", "true_false", "fill_blank", "match"];

        const sourceBlocks: string[] = [];
        if (wsCtx) {
          sourceBlocks.push(wsCtx.sourceText);
        } else {
          if (note) {
            sourceBlocks.push(
              `Study Note "${note.title}":\n${(note.extractedText || "").slice(0, 10000)}`
            );
          }
          if (chatContext.length >= 20) {
            sourceBlocks.push(
              `Previous AI Tutor Discussion ("${chatThreadTitle}"):\n${chatContext}`
            );
          }
        }
        const combinedSource = sourceBlocks.join("\n\n---\n\n");

        const distributionInstruction =
          requestedTypes.length === 1
            ? `ALL ${questionCount} questions MUST use "type": "${requestedTypes[0]}". Do NOT generate any other question type.`
            : `Create a well-balanced mix distributed across ONLY these allowed question types: ${requestedTypes.join(", ")}. Do NOT include any other question type.`;

        const aiResult = await callStudyAiJson<{
          title?: string;
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            matchPairs?: { left: string; right: string }[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's expert university-level quiz designer. Carefully analyze the student's workspace study materials (key concepts, mechanisms, definitions, distinctions, and applications) and create ${questionCount} thoughtful, topic-specific ${difficulty}-level practice questions.
Allowed question types: ${requestedTypes.join(", ")}.
${distributionInstruction}
Return ONLY valid JSON:
{
  "title": "Descriptive quiz title reflecting the specific topics tested",
  "questions": [
    {
      "type": "${requestedTypes[0]}",
      "prompt": "Clear, unambiguous question testing real understanding (never generic filler like 'Explain concept 1')",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "matchPairs": [{"left": "Term A", "right": "Definition A"}],
      "answer": "Exact full text of the correct option (or 'True'/'False', blank term, 'left=right; ...', or model answer)",
      "explanation": "Concise 1-2 sentence explanation of why the answer is correct"
    }
  ]
}
Strict Rules:
- Difficulty "${difficulty}": ${difficulty === "Easy" ? "focus on foundational recall, core definitions, and clear facts." : difficulty === "Hard" ? "focus on multi-step synthesis, edge cases, tricky distinctions, and applied scenarios." : "balance solid conceptual understanding with practical application."}
- For "mcq", write 4 plausible, distinct options (no "All of the above") and set "answer" to match one option verbatim (not just "A" or "B").
- For "true_false", set "options" to ["True", "False"] and "answer" to "True" or "False".
- For "fill_blank", include "____" in "prompt" where the key term belongs and set "answer" to the exact missing term/phrase (omit "options").
- For "match", provide "matchPairs" with 3-4 distinct {"left": string, "right": string} pairs from the material and set "answer" to "left1=right1; left2=right2; ..." (omit "options").
- For "short", "scenario", and "conceptual", provide a clear prompt and concise model answer in "answer" (omit "options").
- Never copy raw sentences as lazy prompts; test reasoning, cause-and-effect, comparisons, and application.`,
          combinedSource.slice(0, 18000),
          questionCount > 10 ? 5200 : 3200,
          { thinkingLevel: "medium" }
        );

        const normalized = normalizeAiQuizQuestions(
          aiResult?.questions,
          questionCount,
          requestedTypes
        );
        if (normalized.length === 0) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `AI could not analyze the study material into valid quiz questions (${detail}). Please retry.`
                : "AI could not analyze the study material into valid quiz questions right now. Please check your workspace materials and retry.",
            },
            { status: 502 }
          );
        }

        const defaultTitle = wsCtx
          ? chatContext.length >= 20
            ? `${wsCtx.sourceTitle} + Chat Quiz`
            : `${wsCtx.sourceTitle} Practice Quiz`
          : note && chatContext.length >= 20
            ? `${note.title} + Chat Quiz`
            : note
              ? `${note.title} Quiz`
              : `${chatThreadTitle} Quiz`;

        const quiz = await db.createQuiz({
          userId: user.id,
          noteId: wsCtx?.sourceNoteId || note?._id,
          title: (aiResult?.title?.trim() || defaultTitle).slice(0, 160),
          difficulty,
          questions: normalized.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            matchPairs: q.matchPairs,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });

        if (wsCtx) {
          await attachGeneratedQuizToWorkspace(
            db,
            user,
            wsCtx.workspace.id,
            quiz._id,
            quiz.title,
            normalized,
            wsCtx.sourceNoteId
          );
        }

        await safeAddActivity(db, user.id, "Generated quiz", quiz.title);
        await recordQuotaUsage(db, user, "ai");
        void notifyUserContentCreated(db, user, {
          kind: "quiz",
          title: quiz.title,
          workspaceName: wsCtx?.workspace.name,
          workspaceId: wsCtx?.workspace.id,
          resourceId: quiz._id,
        });
        return NextResponse.json({ quiz }, { status: 201 });
      }

      if (id === "generate-flashcards") {
        const body = (await req.json().catch(() => ({}))) as {
          workspaceId?: string;
          noteId?: string;
          cardCount?: number;
        };

        let wsCtx: Awaited<ReturnType<typeof prepareWorkspaceStudyContext>> = null;
        if (body.workspaceId) {
          wsCtx = await prepareWorkspaceStudyContext(db, user, body.workspaceId);
          if (!wsCtx) {
            return NextResponse.json({ message: "Workspace not found." }, { status: 404 });
          }
          if (wsCtx.materialCount === 0) {
            return NextResponse.json(
              {
                message: `Workspace "${wsCtx.workspace.name}" has no study materials yet. Upload a file or paste notes in that workspace first.`,
              },
              { status: 400 }
            );
          }
        }

        const note = !wsCtx && body.noteId ? await db.getNote(body.noteId, user.id) : null;
        if (!wsCtx && !note) {
          return NextResponse.json(
            { message: "Please select a workspace first." },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI flashcard generation requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const cardCount = Math.max(4, Math.min(14, Number(body.cardCount) || 8));
        const sourceText = wsCtx
          ? wsCtx.sourceText
          : `Study Note "${note!.title}":\n${(note!.extractedText || "").slice(0, 12000)}`;
        const sourceTitle = wsCtx ? wsCtx.sourceTitle : note!.title;

        const aiResult = await callStudyAiJson<{
          name?: string;
          cards?: { question?: string; answer?: string; difficulty?: string }[];
        }>(
          `You are StudyWeb's active-recall flashcard designer. Analyze the student's workspace study material and create ${cardCount} crisp, high-yield flashcards.
Return ONLY valid JSON:
{
  "name": "Concise deck title reflecting the topic",
  "cards": [
    {
      "question": "Clear, specific active-recall prompt or concept question (never 'Key concept #1')",
      "answer": "Concise, accurate answer grounded strictly in the material (1-3 sentences max)",
      "difficulty": "easy" | "medium" | "hard"
    }
  ]
}
Rules:
- Each card should test one focused term, mechanism, formula, comparison, or cause-and-effect fact from the material.
- Avoid duplicating concepts across cards.`,
          sourceText.slice(0, 16000),
          2400,
          { thinkingLevel: "low" }
        );

        const cards: FlashcardSetRecord["cards"] = (
          Array.isArray(aiResult?.cards) ? aiResult.cards : []
        )
          .filter(
            (c) =>
              c &&
              typeof c.question === "string" &&
              c.question.trim().length >= 5 &&
              typeof c.answer === "string" &&
              c.answer.trim().length >= 2
          )
          .slice(0, cardCount)
          .map((c) => ({
            question: c.question!.trim(),
            answer: c.answer!.trim(),
            difficulty:
              c.difficulty === "easy" || c.difficulty === "hard" ? c.difficulty : "medium",
          }));

        if (cards.length === 0) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `AI could not generate flashcards (${detail}). Please retry.`
                : "AI could not generate flashcards from your workspace material right now. Please retry.",
            },
            { status: 502 }
          );
        }

        const set = await db.createFlashcardSet({
          userId: user.id,
          noteId: wsCtx?.sourceNoteId || note?._id,
          name: (aiResult?.name?.trim() || `${sourceTitle} Deck`).slice(0, 140),
          cards,
        });

        if (wsCtx) {
          await attachGeneratedDeckToWorkspace(
            db,
            user,
            wsCtx.workspace.id,
            set._id,
            set.name,
            cards,
            wsCtx.sourceNoteId
          );
        }

        await safeAddActivity(db, user.id, "Generated flashcards", set.name);
        await recordQuotaUsage(db, user, "ai");
        void notifyUserContentCreated(db, user, {
          kind: "flashcards",
          title: set.name,
          workspaceName: wsCtx?.workspace.name,
          workspaceId: wsCtx?.workspace.id,
          resourceId: set._id,
        });
        return NextResponse.json({ set }, { status: 201 });
      }

      if (id === "generate-mind-map") {
        const body = (await req.json().catch(() => ({}))) as {
          workspaceId?: string;
          noteId?: string;
          title?: string;
          focusTopic?: string;
          text?: string;
        };

        const customNotes = body.text?.trim() || "";
        const focusTopic = body.focusTopic?.trim().slice(0, 140) || "";

        let wsCtx: Awaited<ReturnType<typeof prepareWorkspaceStudyContext>> = null;
        if (body.workspaceId) {
          wsCtx = await prepareWorkspaceStudyContext(db, user, body.workspaceId);
          if (!wsCtx) {
            return NextResponse.json({ message: "Workspace not found." }, { status: 404 });
          }
          if (wsCtx.materialCount === 0 && customNotes.length < 20) {
            return NextResponse.json(
              {
                message: `Workspace "${wsCtx.workspace.name}" has no study materials yet. Upload a file or paste study notes first.`,
              },
              { status: 400 }
            );
          }
        }

        const note = !wsCtx && body.noteId ? await db.getNote(body.noteId, user.id) : null;
        if (!wsCtx && !note && customNotes.length < 20) {
          return NextResponse.json(
            {
              message:
                "Please select a workspace with study materials or paste at least 20 characters of study notes.",
            },
            { status: 400 }
          );
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI mind map generation requires GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const sourceParts: string[] = [];
        if (focusTopic) {
          sourceParts.push(`Requested Focus Topic: ${focusTopic}`);
        }
        if (wsCtx?.sourceText) {
          sourceParts.push(wsCtx.sourceText);
        } else if (note) {
          sourceParts.push(`Study Material "${note.title}":\n${(note.extractedText || "").slice(0, 12000)}`);
        }
        if (customNotes) {
          sourceParts.push(`Pasted Study Notes:\n${customNotes.slice(0, 12000)}`);
        }
        const sourceText = sourceParts.join("\n\n---\n\n");
        const sourceTitle =
          focusTopic || (wsCtx ? wsCtx.sourceTitle : note?.title || "Study Notes");

        const aiResult = await callStudyAiJson<{
          title?: string;
          nodes?: {
            id?: string;
            label?: string;
            parentId?: string | null;
            detail?: string;
            keyPoints?: string[];
            examples?: string[];
          }[];
        }>(
          `You are StudyWeb's NotebookLM-style visual concept-mapping architect. Thoroughly analyze the student's study materials${focusTopic ? ` with special focus on "${focusTopic}"` : ""} and construct a rich, crystal-clear, multi-level hierarchical mind map grounded strictly in those materials.
Return ONLY valid JSON:
{
  "title": "Concise Mind Map title",
  "nodes": [
    {
      "id": "root",
      "label": "Central Topic",
      "parentId": null,
      "detail": "2-3 sentence comprehensive overview synthesizing the central theme, exact definitions, and scope from the material.",
      "keyPoints": ["Core fact or formula 1 from source", "Core mechanism 2 from source", "Key metric or rule 3"],
      "examples": ["Concrete example or application cited in the material"]
    },
    {
      "id": "b1",
      "label": "Key Theme",
      "parentId": "root",
      "detail": "2-3 sentence detailed explanation of this branch and how it connects to the root using exact terminology from the notes.",
      "keyPoints": ["Specific fact/mechanism 1", "Specific fact/mechanism 2", "Key distinction 3"],
      "examples": ["Specific real-world case, formula, or scenario from the material"]
    },
    {
      "id": "b1-1",
      "label": "Specific Concept",
      "parentId": "b1",
      "detail": "2-3 sentence deep-dive explanation with mechanisms, conditions, figures, or cause-and-effect from the notes.",
      "keyPoints": ["Takeaway A", "Takeaway B", "Takeaway C"],
      "examples": ["Concrete example from the notes"]
    }
  ]
}
Strict Quality & Grounding Rules:
- Create 14 to 22 well-connected nodes spanning 3-4 levels (1 root, 4-5 main branches, 2-3 sub-branches each, plus deeper detail nodes where topics naturally break down).
- Ground every node strictly in facts, definitions, formulas, figures, dates, and mechanisms present in the provided materials—never invent unrelated topics.
- EVERY node must include a crisp "label" (2-7 words), a rich 2-4 sentence "detail", 3-5 specific "keyPoints", and 1-2 concrete "examples".`,
          sourceText.slice(0, 18000),
          3800,
          { thinkingLevel: "medium" }
        );

        const validNodes: MindMapRecord["nodes"] = normalizeAiMindMapNodes(aiResult?.nodes, 28);

        if (validNodes.length < 3) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `AI could not build a mind map from your study materials (${detail}). Please retry.`
                : "AI could not build a mind map from your study materials right now. Please retry.",
            },
            { status: 502 }
          );
        }

        const map = await db.createMindMap({
          userId: user.id,
          noteId: wsCtx?.sourceNoteId || note?._id,
          title: (body.title?.trim() || aiResult?.title?.trim() || `${sourceTitle} Mind Map`).slice(
            0,
            160
          ),
          nodes: validNodes,
        });

        if (wsCtx) {
          await attachGeneratedMindMapToWorkspace(
            db,
            user,
            wsCtx.workspace.id,
            map._id,
            map.title,
            wsCtx.sourceNoteId
          );
        }

        await safeAddActivity(db, user.id, "Generated mind map", map.title);
        await recordQuotaUsage(db, user, "ai");
        void notifyUserContentCreated(db, user, {
          kind: "mind_map",
          title: map.title,
          workspaceName: wsCtx?.workspace.name,
          workspaceId: wsCtx?.workspace.id,
          resourceId: map._id,
        });
        return NextResponse.json({ map }, { status: 201 });
      }

      if (id === "transcribe") {
        const form = await req.formData().catch(() => null);
        const audio = form?.get("audio");
        if (!(audio instanceof File) || audio.size === 0) {
          return NextResponse.json({ text: "" });
        }
        if (audio.size > 15 * 1024 * 1024) {
          return NextResponse.json(
            { message: "Audio recording exceeds 15 MB limit." },
            { status: 400 }
          );
        }
        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;
        const buffer = Buffer.from(await audio.arrayBuffer());
        const text = await transcribeAudioWithAi({
          buffer,
          mimeType: audio.type || "audio/webm",
          fileName: audio.name || "speech.webm",
        });
        const usage = text
          ? await recordQuotaUsage(db, user, "ai")
          : getUserQuotaUsage(user);
        return NextResponse.json({ text, usage });
      }

      if (id === "practice-weak-topic" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          quizId?: string;
          topic?: string;
          workspaceId?: string;
          score?: number;
          missedItems?: { prompt?: string; userAnswer?: string; expectedAnswer?: string }[];
        };

        const sourceQuiz = body.quizId ? await db.getQuiz(body.quizId, user.id) : null;
        const quizMap = await getUserQuizWorkspaceMap(db, user).catch(
          () =>
            ({} as Record<
              string,
              { workspaceId: string; workspaceName?: string; missedPrompts: string[] }
            >)
        );
        const mappedInfo = sourceQuiz ? quizMap[sourceQuiz._id] : undefined;
        const resolvedWorkspaceId =
          body.workspaceId?.trim() ||
          mappedInfo?.workspaceId ||
          (sourceQuiz ? await findWorkspaceIdForQuiz(db, user, sourceQuiz._id) : null) ||
          undefined;

        const wsCtx = resolvedWorkspaceId
          ? await prepareWorkspaceStudyContext(db, user, resolvedWorkspaceId)
          : null;
        const note = !wsCtx && sourceQuiz?.noteId
          ? await db.getNote(sourceQuiz.noteId, user.id)
          : null;

        const topicName =
          String(body.topic || sourceQuiz?.title || wsCtx?.workspace.name || "Study Review")
            .trim()
            .slice(0, 120);

        if (!topicName) {
          return NextResponse.json({ message: "Topic is required." }, { status: 400 });
        }

        const quotaBlocked = enforceQuotaCheck(user, "ai");
        if (quotaBlocked) return quotaBlocked;

        if (!isStudyAiConfigured()) {
          return NextResponse.json(
            {
              message:
                "AI focus drills require GEMINI_API_KEY or OPENROUTER_API_KEY to be configured on the server.",
            },
            { status: 503 }
          );
        }

        const latestScore =
          typeof body.score === "number"
            ? body.score
            : sourceQuiz?.attempts?.length
              ? sourceQuiz.attempts[sourceQuiz.attempts.length - 1]?.score
              : undefined;
        const difficulty = deriveTargetPracticeDifficulty(
          latestScore,
          sourceQuiz?.difficulty
        );

        const sourceBlocks: string[] = [`Target Weak Topic: ${topicName}`];
        if (typeof latestScore === "number") {
          sourceBlocks.push(
            `Student's latest quiz score on this topic: ${Math.round(latestScore)}%. Focus on reinforcing fundamentals and clearing misconceptions.`
          );
        }
        const explicitMissed = Array.isArray(body.missedItems)
          ? body.missedItems.filter((m) => m && typeof m.prompt === "string" && m.prompt.trim())
          : [];
        if (explicitMissed.length > 0) {
          sourceBlocks.push(
            `Exact Missed Questions to Retest (write fresh follow-up questions testing these misconceptions):\n${explicitMissed
              .map(
                (m, idx) =>
                  `${idx + 1}. Prompt: ${m.prompt!.trim()}\n   Student answered: ${String(m.userAnswer || "(blank)").trim()}\n   Expected answer: ${String(m.expectedAnswer || "").trim()}`
              )
              .join("\n\n")}`
          );
        } else if (mappedInfo?.missedPrompts?.length) {
          sourceBlocks.push(
            `Previously missed questions to target:\n${mappedInfo.missedPrompts
              .map((p) => `- ${p}`)
              .join("\n")}`
          );
        } else if (sourceQuiz?.questions?.length) {
          sourceBlocks.push(
            `Concepts from the original quiz:\n${sourceQuiz.questions
              .slice(0, 6)
              .map((q) => `- ${q.prompt} (Concept answer: ${q.answer})`)
              .join("\n")}`
          );
        }
        if (wsCtx?.sourceText) {
          sourceBlocks.push(wsCtx.sourceText);
        } else if (note?.extractedText) {
          sourceBlocks.push(`Study Note "${note.title}":\n${note.extractedText.slice(0, 10000)}`);
        }

        const aiResult = await callStudyAiJson<{
          title?: string;
          questions?: {
            type?: string;
            prompt?: string;
            options?: string[];
            answer?: string;
            explanation?: string;
          }[];
        }>(
          `You are StudyWeb's adaptive remediation coach. Create a focused 5-question ${difficulty}-level practice drill specifically designed to help the student master their weak topic.
Return ONLY valid JSON:
{
  "title": "Focus Drill: <concise topic name>",
  "questions": [
    {
      "type": "mcq" | "true_false" | "short",
      "prompt": "Clear, conceptual question targeting understanding (never copy-paste previous questions verbatim)",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "answer": "Exact full text of the correct option (or 'True'/'False', or concise model answer)",
      "explanation": "Clear 1-2 sentence explanation teaching why the answer works"
    }
  ]
}
Rules:
- Include 3-4 "mcq" questions with 4 distinct plausible options and 1-2 "true_false" or "short" check questions.
- Every question must test a concept from the weak topic/study material and include a helpful explanation.`,
          sourceBlocks.join("\n\n---\n\n").slice(0, 18000),
          2600,
          { thinkingLevel: "medium" }
        );

        const normalized = normalizeAiQuizQuestions(aiResult?.questions, 5);
        if (normalized.length === 0) {
          const detail = getLastStudyAiError();
          return NextResponse.json(
            {
              message: detail
                ? `Could not build a practice drill (${detail}). Please retry.`
                : "Could not build a practice drill right now. Please retry.",
            },
            { status: 502 }
          );
        }

        const drillTitle = (
          aiResult?.title?.trim() || `Focus Drill: ${topicName.replace(/^Focus Drill:\s*/i, "")}`
        ).slice(0, 160);

        const quiz = await db.createQuiz({
          userId: user.id,
          noteId: wsCtx?.sourceNoteId || note?._id || sourceQuiz?.noteId,
          title: drillTitle,
          difficulty,
          questions: normalized.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            answer: q.answer,
            explanation: q.explanation,
          })),
        });

        if (wsCtx) {
          await attachGeneratedQuizToWorkspace(
            db,
            user,
            wsCtx.workspace.id,
            quiz._id,
            quiz.title,
            normalized,
            wsCtx.sourceNoteId
          );
        }

        await safeAddActivity(db, user.id, "Started focus drill", quiz.title);
        await recordQuotaUsage(db, user, "ai");
        void notifyUserContentCreated(db, user, {
          kind: "focus_drill",
          title: quiz.title,
          workspaceName: wsCtx?.workspace.name,
          workspaceId: wsCtx?.workspace.id,
          resourceId: quiz._id,
        });
        return NextResponse.json(
          { quiz: wsCtx ? { ...quiz, workspaceId: wsCtx.workspace.id } : quiz },
          { status: 201 }
        );
      }
    }

    // ------------------------------------------------------------------
    // STUDY GROUPS ROUTES
    // ------------------------------------------------------------------
    if (resource === "groups") {
      if (!id && method === "GET") {
        const rows = await db.listGroupsForUser(user.id);
        const nowMs = Date.now();
        const groups: StudyGroupRecord[] = rows.map((g) => {
          const tasksDone = g.tasks.filter((t) => t.status === "Done").length;
          const tasksTotal = g.tasks.length;
          const role = g.memberRoles.find((m) => m.userId === user.id)?.role || "member";
          const liveSession = normalizeGroupLiveSession(g.liveSession);
          const presence = prunePresenceList(g.presence, nowMs);
          const challenges = g.challenges || [];
          return {
            _id: g._id,
            name: g.name,
            description: g.description,
            members: g.memberRoles.length,
            unread: 0,
            role,
            progress: tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0,
            files: g.files.length,
            tasksDone,
            tasksTotal,
            isActive: computeGroupIsActive(
              {
                updatedAt: g.updatedAt,
                tasks: g.tasks,
                messages: g.messages,
                presence,
                liveSession,
                challenges,
              },
              nowMs
            ),
            onlineCount: presence.length,
            activeChallengeCount: challenges.length,
            sessionStatus: liveSession.status,
            updatedAt: g.updatedAt,
          };
        });
        return NextResponse.json({ groups });
      }

      if (!id && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          name?: string;
          description?: string;
        };
        const name = String(body.name || "").trim();
        if (!name) return NextResponse.json({ message: "Group name required." }, { status: 400 });
        const row = await db.createGroup({
          name,
          description: String(body.description || "").trim(),
          createdBy: user.id,
          creatorName: user.name,
        });
        const membersMap = new Map([[user.id, user]]);
        return NextResponse.json({ group: buildGroupDetail(row, membersMap) }, { status: 201 });
      }

      if (id === "join" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { inviteCode?: string };
        const row = await db.getGroupByInviteCode(String(body.inviteCode || ""));
        if (!row) return NextResponse.json({ message: "Invalid invite code." }, { status: 404 });
        const exists = row.memberRoles.some((m) => m.userId === user.id);
        const now = new Date().toISOString();
        const updated = exists
          ? row
          : (await db.updateGroup(row._id, {
              memberRoles: [
                ...row.memberRoles,
                { userId: user.id, role: "member", joinedAt: now },
              ],
              activities: [
                {
                  action: "Joined group",
                  subject: row.name,
                  userName: user.name,
                  createdAt: now,
                },
                ...row.activities,
              ].slice(0, 60),
            })) || row;
        const users = await db.findUsersByIds(updated.memberRoles.map((m) => m.userId));
        return NextResponse.json({
          group: buildGroupDetail(updated, new Map(users.map((u) => [u.id, u]))),
        });
      }

      if (id) {
        const row = await db.getGroupById(id);
        if (!row) return NextResponse.json({ message: "Group not found." }, { status: 404 });
        if (!isGroupMember(row, user.id)) {
          return NextResponse.json(
            { message: "Join this study group before accessing room resources." },
            { status: 403 }
          );
        }

        if (!sub && method === "GET") {
          const users = await db.findUsersByIds(row.memberRoles.map((m) => m.userId));
          return NextResponse.json({
            group: buildGroupDetail(row, new Map(users.map((u) => [u.id, u]))),
          });
        }

        if (!sub && method === "DELETE") {
          if (row.createdBy === user.id) {
            await db.deleteGroup(row._id);
            return NextResponse.json({ removed: "group" });
          }
          const nextPresence = upsertPresenceEntry(row.presence, {
            userId: user.id,
            userName: user.name,
            action: "leave",
          });
          await db.updateGroup(row._id, {
            memberRoles: row.memberRoles.filter((m) => m.userId !== user.id),
            presence: nextPresence,
          });
          publishGroupRoomEvent(row._id, {
            type: "presence:updated",
            groupId: row._id,
            presence: nextPresence,
            serverNow: Date.now(),
          });
          return NextResponse.json({ removed: "membership" });
        }

        if (sub === "stream" && method === "GET") {
          const encoder = new TextEncoder();
          let cleanup = () => {};
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              const send = (payload: unknown) => {
                try {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
                  );
                } catch {
                  // Stream already closed
                }
              };

              send({
                type: "connected",
                groupId: row._id,
                serverNow: Date.now(),
              });

              const unsubscribe = subscribeToGroupRoom(row._id, (event) => {
                send(event);
              });

              const heartbeatTimer = setInterval(() => {
                try {
                  controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
                } catch {
                  clearInterval(heartbeatTimer);
                }
              }, 9_000);

              cleanup = () => {
                clearInterval(heartbeatTimer);
                unsubscribe();
              };

              req.signal.addEventListener("abort", () => {
                cleanup();
                try {
                  controller.close();
                } catch {
                  // Ignore already closed stream
                }
              });
            },
            cancel() {
              cleanup();
            },
          });

          return new Response(stream, {
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              Connection: "keep-alive",
              "X-Accel-Buffering": "no",
            },
          });
        }

        if (sub === "presence" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            status?: GroupPresenceStatus;
            action?: "heartbeat" | "leave";
          };
          const action = body.action === "leave" ? "leave" : "heartbeat";
          const nextPresence = upsertPresenceEntry(row.presence, {
            userId: user.id,
            userName: user.name,
            avatar: user.avatar,
            status: body.status || "online",
            action,
          });
          await db.updateGroup(row._id, { presence: nextPresence });
          const serverNow = Date.now();
          publishGroupRoomEvent(row._id, {
            type: "presence:updated",
            groupId: row._id,
            presence: nextPresence,
            serverNow,
          });
          return NextResponse.json({ presence: nextPresence, serverNow });
        }

        if (sub === "session" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            action?: GroupSessionAction;
            mode?: GroupLiveSessionMode;
            durationMinutes?: number;
          };
          const validActions = new Set<GroupSessionAction>([
            "start",
            "pause",
            "resume",
            "reset",
            "switch_mode",
            "join",
            "leave",
          ]);
          const action =
            body.action && validActions.has(body.action) ? body.action : "join";
          const nowMs = Date.now();
          const nextSession = applyLiveSessionAction(row.liveSession, {
            action,
            userId: user.id,
            userName: user.name,
            mode: body.mode,
            durationMinutes: body.durationMinutes,
            nowMs,
          });

          const nextPresenceStatus: GroupPresenceStatus =
            nextSession.status === "running" &&
            nextSession.participantIds.includes(user.id)
              ? nextSession.mode === "break"
                ? "break"
                : "studying"
              : "online";

          const nextPresence = upsertPresenceEntry(row.presence, {
            userId: user.id,
            userName: user.name,
            avatar: user.avatar,
            status: nextPresenceStatus,
            nowMs,
          });

          const activities =
            action === "start" || action === "reset"
              ? [
                  {
                    action:
                      action === "start"
                        ? `Started live ${nextSession.mode} sprint`
                        : "Reset room focus timer",
                    subject:
                      action === "start"
                        ? `${nextSession.durationMinutes} min session`
                        : row.name,
                    userName: user.name,
                    createdAt: new Date(nowMs).toISOString(),
                  },
                  ...row.activities,
                ].slice(0, 60)
              : row.activities;

          await db.updateGroup(row._id, {
            liveSession: nextSession,
            presence: nextPresence,
            activities,
          });

          publishGroupRoomEvent(row._id, {
            type: "session:updated",
            groupId: row._id,
            liveSession: nextSession,
            serverNow: nowMs,
          });
          publishGroupRoomEvent(row._id, {
            type: "presence:updated",
            groupId: row._id,
            presence: nextPresence,
            serverNow: nowMs,
          });

          return NextResponse.json({
            liveSession: nextSession,
            presence: nextPresence,
            serverNow: nowMs,
          });
        }

        if (sub === "invite" && method === "GET") {
          return NextResponse.json({
            inviteCode: row.inviteCode,
            inviteUrl: `${req.nextUrl.origin}/groups/join?code=${encodeURIComponent(
              row.inviteCode
            )}`,
          });
        }

        if (sub === "messages" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as { text?: string };
          const text = String(body.text || "").trim().slice(0, 1200);
          if (!text) {
            return NextResponse.json({ message: "Message text is required." }, { status: 400 });
          }
          const messages = [
            ...row.messages,
            {
              userId: user.id,
              userName: user.name,
              role: row.memberRoles.find((m) => m.userId === user.id)?.role || "member",
              text,
              createdAt: new Date().toISOString(),
            },
          ].slice(-120);
          await db.updateGroup(row._id, { messages });
          publishGroupRoomEvent(row._id, {
            type: "chat:message",
            groupId: row._id,
            messages,
            serverNow: Date.now(),
          });
          void notifyGroupMembersOnEvent(db, row, user.id, {
            action: `New message in ${row.name}`,
            subject: `${user.name}: ${text.slice(0, 100)}`,
            href: `/groups/${row._id}`,
          }).catch(() => {});
          return NextResponse.json({ messages });
        }

        if (sub === "announcements" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as { title?: string; body?: string };
          const title = String(body.title || "").trim().slice(0, 160);
          const announcementBody = String(body.body || "").trim().slice(0, 1200);
          if (!title) {
            return NextResponse.json({ message: "Announcement title is required." }, { status: 400 });
          }
          const announcements = [
            {
              title,
              body: announcementBody,
              authorName: user.name,
              createdAt: new Date().toISOString(),
            },
            ...row.announcements,
          ].slice(0, 40);
          await db.updateGroup(row._id, { announcements });
          publishGroupRoomEvent(row._id, {
            type: "announcements:updated",
            groupId: row._id,
            announcements,
            serverNow: Date.now(),
          });
          void notifyGroupMembersOnEvent(db, row, user.id, {
            action: `Announcement in ${row.name}`,
            subject: title ? `${title}: ${announcementBody.slice(0, 80)}` : announcementBody.slice(0, 100),
            href: `/groups/${row._id}`,
          }).catch(() => {});
          return NextResponse.json({ announcements });
        }

        if (sub === "files" && subId && extra === "download" && method === "GET") {
          const targetId = decodeURIComponent(subId);
          const found = row.files.find(
            (f) => f._id === targetId || f.name === targetId
          );
          if (!found) {
            return NextResponse.json({ message: "File not found." }, { status: 404 });
          }
          const safeName = found.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          if (found.contentBase64) {
            const buf = Buffer.from(found.contentBase64, "base64");
            return new Response(buf, {
              headers: {
                "Content-Type": found.mimeType || "application/octet-stream",
                "Content-Disposition": `attachment; filename="${safeName}"`,
                "Cache-Control": "private, max-age=3600",
              },
            });
          }
          const textBody =
            found.contentPreview || `Shared note "${found.name}" by ${found.uploaderName}`;
          return new Response(textBody, {
            headers: {
              "Content-Type": found.mimeType || "text/plain; charset=utf-8",
              "Content-Disposition": `attachment; filename="${safeName}"`,
            },
          });
        }

        if (sub === "files" && !subId && method === "POST") {
          const contentType = req.headers.get("content-type") || "";
          const now = new Date().toISOString();
          const fileId = crypto.randomUUID();
          let nextEntry: DbGroupRow["files"][number];

          if (contentType.includes("application/json")) {
            const body = (await req.json().catch(() => ({}))) as {
              name?: string;
              content?: string;
            };
            const rawName = String(body.name || "").trim().slice(0, 120);
            const rawContent = String(body.content || "").trim().slice(0, 50_000);
            if (!rawName || !rawContent) {
              return NextResponse.json(
                { message: "Note title and content are required." },
                { status: 400 }
              );
            }
            const fileName = rawName.endsWith(".md") || rawName.endsWith(".txt")
              ? rawName
              : `${rawName}.md`;
            const buf = Buffer.from(rawContent, "utf8");
            nextEntry = {
              _id: fileId,
              name: fileName,
              fileType: fileName.endsWith(".txt") ? "TXT" : "MD",
              mimeType: "text/markdown; charset=utf-8",
              size: buf.byteLength,
              url: `/api/groups/${row._id}/files/${fileId}/download`,
              contentPreview: rawContent.slice(0, 600),
              contentBase64: buf.toString("base64"),
              uploaderName: user.name,
              createdAt: now,
            };
          } else {
            const form = await req.formData().catch(() => null);
            const file = form?.get("file");
            if (!(file instanceof File)) {
              return NextResponse.json({ message: "File required." }, { status: 400 });
            }
            if (file.size > 1_500_000) {
              return NextResponse.json(
                {
                  message:
                    "Group file uploads are limited to 1.5 MB. For larger files, paste key excerpts as a shared Markdown note.",
                },
                { status: 400 }
              );
            }
            const buf = Buffer.from(await file.arrayBuffer());
            const ext = (file.name.split(".").pop() || "FILE").toUpperCase();
            const isTextLike =
              file.type.startsWith("text/") ||
              /\.(md|txt|csv|json)$/i.test(file.name);
            nextEntry = {
              _id: fileId,
              name: file.name,
              fileType: ext,
              mimeType: file.type || "application/octet-stream",
              size: file.size,
              url: `/api/groups/${row._id}/files/${fileId}/download`,
              contentPreview: isTextLike
                ? buf.toString("utf8").slice(0, 600)
                : undefined,
              contentBase64: buf.toString("base64"),
              uploaderName: user.name,
              createdAt: now,
            };
          }

          const updatedFiles = [nextEntry, ...row.files].slice(0, 40);
          const activities = [
            {
              action: "Shared study note",
              subject: nextEntry.name,
              userName: user.name,
              createdAt: now,
            },
            ...row.activities,
          ].slice(0, 60);

          await db.updateGroup(row._id, { files: updatedFiles, activities });
          const sanitized = sanitizeClientFiles(row._id, updatedFiles);
          publishGroupRoomEvent(row._id, {
            type: "files:updated",
            groupId: row._id,
            files: sanitized,
            serverNow: Date.now(),
          });
          return NextResponse.json({ files: sanitized });
        }

        if (sub === "tasks" && !subId && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            title?: string;
            dueDate?: string;
            status?: "Pending" | "In Progress" | "Done";
            assignedTo?: string;
          };
          const title = String(body.title || "").trim().slice(0, 180);
          if (!title) {
            return NextResponse.json({ message: "Task title is required." }, { status: 400 });
          }
          const now = new Date().toISOString();
          const tasks = [
            ...row.tasks,
            {
              _id: crypto.randomUUID(),
              title,
              dueDate: body.dueDate || "",
              status: body.status || "Pending",
              assignedTo: body.assignedTo,
            },
          ];
          const activities = [
            {
              action: "Added task",
              subject: title,
              userName: user.name,
              createdAt: now,
            },
            ...row.activities,
          ].slice(0, 60);
          await db.updateGroup(row._id, { tasks, activities });
          publishGroupRoomEvent(row._id, {
            type: "tasks:updated",
            groupId: row._id,
            tasks,
            serverNow: Date.now(),
          });
          return NextResponse.json({ tasks });
        }

        if (sub === "tasks" && subId && method === "PATCH") {
          const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
          const nextStatus: "Pending" | "In Progress" | "Done" | undefined =
            body.status === "Pending" ||
            body.status === "In Progress" ||
            body.status === "Done"
              ? body.status
              : undefined;
          const tasks = row.tasks.map((t) =>
            t._id === subId
              ? {
                  ...t,
                  ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
                  ...(typeof body.dueDate === "string" ? { dueDate: body.dueDate } : {}),
                  ...(nextStatus ? { status: nextStatus } : {}),
                }
              : t
          );
          await db.updateGroup(row._id, { tasks });
          publishGroupRoomEvent(row._id, {
            type: "tasks:updated",
            groupId: row._id,
            tasks,
            serverNow: Date.now(),
          });
          return NextResponse.json({ tasks });
        }

        if (sub === "planner" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            title?: string;
            topic?: string;
            scheduledAt?: string;
          };
          const title = String(body.title || "").trim().slice(0, 160);
          if (!title) {
            return NextResponse.json({ message: "Session title is required." }, { status: 400 });
          }
          const plannerItems = [
            ...row.plannerItems,
            {
              title,
              topic: String(body.topic || "").trim(),
              scheduledAt: body.scheduledAt || "TBD",
            },
          ];
          await db.updateGroup(row._id, { plannerItems });
          publishGroupRoomEvent(row._id, {
            type: "planner:updated",
            groupId: row._id,
            plannerItems,
            serverNow: Date.now(),
          });
          return NextResponse.json({ plannerItems });
        }

        if (sub === "challenges") {
          if (!subId && method === "POST") {
            const body = (await req.json().catch(() => ({}))) as {
              mode?: "quiz" | "template" | "custom" | "ai_topic";
              title?: string;
              difficulty?: "Easy" | "Medium" | "Hard";
              sourceQuizId?: string;
              templateId?: string;
              topic?: string;
              questions?: {
                type?: string;
                prompt?: string;
                options?: string[];
                answer?: string;
                explanation?: string;
              }[];
            };

            const now = new Date().toISOString();
            let title = String(body.title || "").trim().slice(0, 140);
            let difficulty: "Easy" | "Medium" | "Hard" =
              body.difficulty === "Easy" || body.difficulty === "Hard"
                ? body.difficulty
                : "Medium";
            let sourceQuizId: string | undefined;
            let questions: GroupChallengeQuestion[] = [];

            if (body.mode === "quiz" && body.sourceQuizId) {
              const sourceQuiz = await db.getQuiz(body.sourceQuizId, user.id);
              if (!sourceQuiz || sourceQuiz.questions.length === 0) {
                return NextResponse.json(
                  { message: "Selected quiz could not be found or has no questions." },
                  { status: 404 }
                );
              }
              sourceQuizId = sourceQuiz._id;
              title = title || sourceQuiz.title;
              difficulty =
                sourceQuiz.difficulty === "Easy" || sourceQuiz.difficulty === "Hard"
                  ? sourceQuiz.difficulty
                  : "Medium";
              questions = sourceQuiz.questions.slice(0, 15).map((q) => ({
                id: crypto.randomUUID(),
                type: q.type,
                prompt: q.prompt,
                ...(q.options?.length ? { options: q.options } : {}),
                ...(q.matchPairs?.length ? { matchPairs: q.matchPairs } : {}),
                answer: q.answer,
                explanation: q.explanation || "",
              }));
            } else if (body.mode === "template") {
              const templates = getQuickChallengeTemplates();
              const tpl =
                templates.find((t) => t.id === body.templateId) || templates[0];
              title = title || tpl.title;
              difficulty = tpl.difficulty;
              questions = tpl.questions.map((q) => ({
                id: crypto.randomUUID(),
                type: q.type,
                prompt: q.prompt,
                ...(q.options?.length ? { options: q.options } : {}),
                ...(q.matchPairs?.length ? { matchPairs: q.matchPairs } : {}),
                answer: q.answer,
                explanation: q.explanation || "",
              }));
            } else if (body.mode === "ai_topic") {
              const topic = String(body.topic || title || "").trim().slice(0, 160);
              if (topic.length < 3) {
                return NextResponse.json(
                  { message: "Enter a topic for the challenge." },
                  { status: 400 }
                );
              }
              const quotaBlocked = enforceQuotaCheck(user, "ai");
              if (quotaBlocked) return quotaBlocked;
              if (!isStudyAiConfigured()) {
                return NextResponse.json(
                  {
                    message:
                      "AI challenge generation requires GEMINI_API_KEY or OPENROUTER_API_KEY.",
                  },
                  { status: 503 }
                );
              }
              const aiResult = await callStudyAiJson<{
                questions?: RawAiQuizQuestion[];
              }>(
                `Create 5 crisp, high-signal ${difficulty} cohort quiz challenge questions on "${topic}". Return ONLY JSON with key "questions": array of { "type": "mcq"|"true_false", "prompt": string, "options": string[], "answer": string, "explanation": string }. Ensure MCQ answer matches one option verbatim.`,
                `Topic: ${topic}\nStudy Group: ${row.name}`,
                1400,
                { thinkingLevel: "low" }
              );
              const normalized = normalizeAiQuizQuestions(aiResult?.questions, 5);
              if (normalized.length === 0) {
                return NextResponse.json(
                  {
                    message:
                      getLastStudyAiError() ||
                      "Could not generate questions right now. Try selecting a saved quiz or quick drill.",
                  },
                  { status: 502 }
                );
              }
              await recordQuotaUsage(db, user, "ai");
              title = title || `${topic} Challenge`;
              questions = normalized.map((q) => ({
                id: q.id,
                type: q.type,
                prompt: q.prompt,
                ...(q.options?.length ? { options: q.options } : {}),
                answer: q.answer,
                explanation: q.explanation,
              }));
            } else {
              const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
              questions = rawQuestions
                .filter(
                  (q) =>
                    q &&
                    typeof q.prompt === "string" &&
                    q.prompt.trim().length >= 4 &&
                    typeof q.answer === "string" &&
                    q.answer.trim().length >= 1
                )
                .slice(0, 15)
                .map((q) => {
                  const cleanOpts = Array.isArray(q.options)
                    ? q.options.map((o) => String(o).trim()).filter(Boolean)
                    : [];
                  const qType =
                    q.type === "true_false"
                      ? "true_false"
                      : cleanOpts.length >= 2
                        ? "mcq"
                        : "short";
                  return {
                    id: crypto.randomUUID(),
                    type: qType,
                    prompt: q.prompt!.trim(),
                    ...(qType === "true_false"
                      ? { options: ["True", "False"] }
                      : cleanOpts.length >= 2
                        ? { options: cleanOpts }
                        : {}),
                    answer: q.answer!.trim(),
                    explanation: typeof q.explanation === "string" ? q.explanation.trim() : "",
                  };
                });
            }

            if (questions.length === 0) {
              return NextResponse.json(
                { message: "Challenge must contain at least 1 valid question." },
                { status: 400 }
              );
            }

            const newChallenge: GroupQuizChallenge = {
              id: crypto.randomUUID(),
              title: title || "Cohort Quiz Challenge",
              difficulty,
              sourceQuizId,
              createdByUserId: user.id,
              createdByName: user.name,
              createdAt: now,
              questions,
              submissions: [],
            };

            const nextChallenges = [newChallenge, ...(row.challenges || [])].slice(0, 20);
            const activities = [
              {
                action: "Launched quiz challenge",
                subject: newChallenge.title,
                userName: user.name,
                createdAt: now,
              },
              ...row.activities,
            ].slice(0, 60);

            await db.updateGroup(row._id, {
              challenges: nextChallenges,
              activities,
            });

            const safeChallenge = stripChallengeAnswerKeys(newChallenge);
            publishGroupRoomEvent(row._id, {
              type: "challenge:created",
              groupId: row._id,
              challenge: safeChallenge,
              serverNow: Date.now(),
            });

            void notifyGroupMembersOnEvent(db, row, user.id, {
              action: `New challenge in ${row.name}`,
              subject: `${user.name} launched "${newChallenge.title}"`,
              href: `/groups/${row._id}/challenge/${newChallenge.id}`,
            }).catch(() => {});

            return NextResponse.json(
              {
                challenge: safeChallenge,
                challenges: nextChallenges.map(stripChallengeAnswerKeys),
              },
              { status: 201 }
            );
          }

          if (subId && !extra && method === "GET") {
            const challenge = (row.challenges || []).find((c) => c.id === subId);
            if (!challenge) {
              return NextResponse.json({ message: "Challenge not found." }, { status: 404 });
            }
            const safeChallenge = stripChallengeAnswerKeys(challenge);
            const mySubmission =
              safeChallenge.submissions.find((s) => s.userId === user.id) || null;
            return NextResponse.json({
              groupName: row.name,
              challenge: safeChallenge,
              mySubmission,
              serverNow: Date.now(),
            });
          }

          if (subId && !extra && method === "DELETE") {
            const challenge = (row.challenges || []).find((c) => c.id === subId);
            if (!challenge) {
              return NextResponse.json({ message: "Challenge not found." }, { status: 404 });
            }
            const isAdminMember =
              row.createdBy === user.id ||
              row.memberRoles.some((m) => m.userId === user.id && m.role === "admin");
            if (challenge.createdByUserId !== user.id && !isAdminMember) {
              return NextResponse.json(
                { message: "Only the creator or a group admin can remove this challenge." },
                { status: 403 }
              );
            }
            const nextChallenges = (row.challenges || []).filter((c) => c.id !== subId);
            await db.updateGroup(row._id, { challenges: nextChallenges });
            publishGroupRoomEvent(row._id, {
              type: "challenge:deleted",
              groupId: row._id,
              challengeId: subId,
              serverNow: Date.now(),
            });
            return NextResponse.json({
              challenges: nextChallenges.map(stripChallengeAnswerKeys),
            });
          }

          if (subId && extra === "submit" && method === "POST") {
            const challenge = (row.challenges || []).find((c) => c.id === subId);
            if (!challenge) {
              return NextResponse.json({ message: "Challenge not found." }, { status: 404 });
            }
            const body = (await req.json().catch(() => ({}))) as {
              answers?: unknown[];
              durationSeconds?: unknown;
            };
            const answers = Array.isArray(body.answers)
              ? body.answers.map((a) => String(a ?? ""))
              : [];
            const durationSeconds =
              typeof body.durationSeconds === "number" &&
              Number.isFinite(body.durationSeconds)
                ? Math.max(1, Math.min(7200, Math.round(body.durationSeconds)))
                : 30;

            const results = challenge.questions.map((q, index) => {
              const graded = gradeQuizAnswer(
                {
                  type: (q.type as QuizQuestionType) || "short",
                  answer: q.answer || "",
                  matchPairs: q.matchPairs,
                },
                answers[index] ?? ""
              );
              return {
                index,
                correct: graded.correct,
                points: graded.points,
                expected: q.answer || "",
                explanation: q.explanation || "",
              };
            });

            const correctCount = results.filter((r) => r.correct).length;
            const totalQuestions = challenge.questions.length;
            const score = totalQuestions
              ? Math.round(
                  results.reduce((sum, r) => sum + r.points, 0) / totalQuestions
                )
              : 0;
            const now = new Date().toISOString();

            const entry: GroupChallengeSubmission = {
              userId: user.id,
              userName: user.name,
              score,
              correctCount,
              totalQuestions,
              durationSeconds,
              submittedAt: now,
            };

            const existingBest = challenge.submissions.find((s) => s.userId === user.id);
            const mergedSubmission =
              existingBest &&
              (existingBest.score > entry.score ||
                (existingBest.score === entry.score &&
                  existingBest.durationSeconds <= entry.durationSeconds))
                ? existingBest
                : entry;

            const nextSubmissions = rankChallengeSubmissions([
              ...challenge.submissions.filter((s) => s.userId !== user.id),
              mergedSubmission,
            ]);

            const nextChallenge: GroupQuizChallenge = {
              ...challenge,
              submissions: nextSubmissions,
            };
            const nextChallenges = (row.challenges || []).map((c) =>
              c.id === subId ? nextChallenge : c
            );

            const quizScores = [
              {
                userId: user.id,
                userName: user.name,
                quizTitle: challenge.title,
                score,
                createdAt: now,
              },
              ...row.quizScores,
            ].slice(0, 60);

            const activities = [
              {
                action: `Scored ${score}% in challenge`,
                subject: challenge.title,
                userName: user.name,
                createdAt: now,
              },
              ...row.activities,
            ].slice(0, 60);

            await db.updateGroup(row._id, {
              challenges: nextChallenges,
              quizScores,
              activities,
            });

            await safeAddActivity(
              db,
              user.id,
              "Completed group quiz challenge",
              `${challenge.title} (${score}%)`
            );

            publishGroupRoomEvent(row._id, {
              type: "challenge:submitted",
              groupId: row._id,
              challengeId: challenge.id,
              submission: mergedSubmission,
              submissions: nextSubmissions,
              serverNow: Date.now(),
            });

            return NextResponse.json({
              score,
              correctCount,
              totalQuestions,
              durationSeconds,
              results,
              leaderboard: nextSubmissions,
              challenge: stripChallengeAnswerKeys(nextChallenge),
            });
          }
        }

        if (sub === "quiz-scores" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            quizTitle?: string;
            score?: number;
          };
          const quizScores = [
            {
              userId: user.id,
              userName: user.name,
              quizTitle: String(body.quizTitle || "Quiz"),
              score: Number(body.score || 0),
              createdAt: new Date().toISOString(),
            },
            ...row.quizScores,
          ];
          await db.updateGroup(row._id, { quizScores });
          return NextResponse.json({ leaderboard: quizScores });
        }
      }
    }

    return NextResponse.json({ message: "Endpoint not found" }, { status: 404 });
  } catch (err) {
    if (err instanceof WorkspaceAiError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    if (err instanceof SupabaseAppError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ message }, { status: 500 });
  }
}

async function dispatchApiRequest(
  req: NextRequest,
  ctx: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  const res = await handleRequest(req, ctx);
  try {
    const contentType = res.headers.get("Content-Type") || "";
    if (!contentType.includes("text/event-stream")) {
      res.headers.set("Cache-Control", "private, no-store, max-age=0");
    }
    res.headers.set("X-Content-Type-Options", "nosniff");
  } catch {
    // Immutable response headers (if any) stay untouched
  }
  return res;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return dispatchApiRequest(req, ctx);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return dispatchApiRequest(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return dispatchApiRequest(req, ctx);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return dispatchApiRequest(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  return dispatchApiRequest(req, ctx);
}
