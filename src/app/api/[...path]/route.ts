import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type {
  ApiUser,
  GroupDetail,
  MindMapRecord,
  NoteRecord,
  PlannerTaskRecord,
  ProgressPayload,
  StudyGroupRecord,
  StudySummary,
} from "@/lib/api";
import { buildDemoSeedData, DEMO_USER_PROFILE } from "@/lib/demo-seed";
import {
  getSupabaseKeyStatus,
  hashPasswordScrypt,
  isSupabaseConfigured,
  signJwt,
  SupabaseAppError,
  supabaseDb,
  verifyJwt,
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
  handleWorkspaceRequest,
  stripPrivatePreferences,
} from "@/lib/workspace-server";

export const runtime = "nodejs";

// ---- In-memory fallback (used when Supabase is unset or lacks schema grants in demo mode) ----

type MemoryStore = {
  users: Map<string, DbUser>;
  notes: Map<string, NoteRecord & { userId: string }>;
  quizzes: Map<string, DbQuiz>;
  flashcards: Map<string, DbFlashcardSet>;
  planner: Map<string, DbPlannerTask>;
  mindMaps: Map<string, DbMindMap>;
  groups: Map<string, DbGroupRow>;
  activities: DbActivity[];
  forceMemoryFallback?: boolean;
  demoSeededUserIds?: Set<string>;
};

const memGlobalKey = "__studymind_memory_fallback__" as const;
type GlobalWithMem = typeof globalThis & {
  [memGlobalKey]?: MemoryStore;
};

function getMem(): MemoryStore {
  const g = globalThis as GlobalWithMem;
  if (!g[memGlobalKey]) {
    g[memGlobalKey] = {
      users: new Map(),
      notes: new Map(),
      quizzes: new Map(),
      flashcards: new Map(),
      planner: new Map(),
      mindMaps: new Map(),
      groups: new Map(),
      activities: [],
      forceMemoryFallback: false,
      demoSeededUserIds: new Set(),
    };
  }
  if (!g[memGlobalKey].demoSeededUserIds) {
    g[memGlobalKey].demoSeededUserIds = new Set();
  }
  return g[memGlobalKey];
}

const memoryDb: typeof supabaseDb = {
  async findUserByEmail(email) {
    const norm = email.trim().toLowerCase();
    return [...getMem().users.values()].find((u) => u.email === norm) ?? null;
  },
  async findUserById(id) {
    return getMem().users.get(id) ?? null;
  },
  async findUsersByIds(ids) {
    const mem = getMem();
    return ids.map((id) => mem.users.get(id)).filter((u): u is DbUser => Boolean(u));
  },
  async createUser({ name, email, password }) {
    const user: DbUser = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      avatar: "",
      bio: "",
      authProvider: "local",
      preferences: { language: "en", theme: "dark", aiResponseLength: "balanced" },
    };
    getMem().users.set(user.id, user);
    return user;
  },
  async updateUser(id, patch) {
    const user = getMem().users.get(id);
    if (!user) return null;
    if (patch.name !== undefined) user.name = patch.name;
    if (patch.bio !== undefined) user.bio = patch.bio;
    if (patch.avatar !== undefined) user.avatar = patch.avatar;
    if (patch.password !== undefined) user.password = patch.password;
    if (patch.preferences !== undefined) {
      user.preferences = { ...user.preferences, ...patch.preferences };
    }
    return user;
  },
  async listNotes(userId) {
    return [...getMem().notes.values()]
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getNote(id, userId) {
    const note = getMem().notes.get(id);
    return note && note.userId === userId ? note : null;
  },
  async createNote(input) {
    const note: NoteRecord & { userId: string } = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      title: input.title,
      fileType: input.fileType,
      fileUrl: input.fileUrl,
      pageCount: input.pageCount,
      extractedText: input.extractedText,
      createdAt: new Date().toISOString(),
    };
    getMem().notes.set(note._id, note);
    return note;
  },
  async updateNote(id, userId, patch) {
    const note = getMem().notes.get(id);
    if (!note || note.userId !== userId) return null;
    if (patch.title !== undefined) note.title = patch.title;
    if (patch.extractedText !== undefined) note.extractedText = patch.extractedText;
    if (patch.pageCount !== undefined) note.pageCount = patch.pageCount;
    return note;
  },
  async deleteNote(id, userId) {
    const note = getMem().notes.get(id);
    if (note && note.userId === userId) getMem().notes.delete(id);
  },
  async listQuizzes(userId) {
    return [...getMem().quizzes.values()]
      .filter((q) => q.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getQuiz(id, userId) {
    const q = getMem().quizzes.get(id);
    return q && q.userId === userId ? q : null;
  },
  async createQuiz(input) {
    const quiz: DbQuiz = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      title: input.title,
      difficulty: input.difficulty,
      questions: input.questions,
      attempts: [],
      createdAt: new Date().toISOString(),
    };
    getMem().quizzes.set(quiz._id, quiz);
    return quiz;
  },
  async updateQuiz(id, userId, patch) {
    const q = getMem().quizzes.get(id);
    if (!q || q.userId !== userId) return null;
    if (patch.questions !== undefined) q.questions = patch.questions;
    if (patch.attempts !== undefined) q.attempts = patch.attempts;
    if (patch.title !== undefined) q.title = patch.title;
    return q;
  },
  async deleteQuiz(id, userId) {
    const q = getMem().quizzes.get(id);
    if (q && q.userId === userId) getMem().quizzes.delete(id);
  },
  async listFlashcardSets(userId) {
    return [...getMem().flashcards.values()]
      .filter((f) => f.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async getFlashcardSet(id, userId) {
    const s = getMem().flashcards.get(id);
    return s && s.userId === userId ? s : null;
  },
  async createFlashcardSet(input) {
    const set: DbFlashcardSet = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      name: input.name,
      cards: input.cards,
      createdAt: new Date().toISOString(),
    };
    getMem().flashcards.set(set._id, set);
    return set;
  },
  async updateFlashcardSet(id, userId, patch) {
    const s = getMem().flashcards.get(id);
    if (!s || s.userId !== userId) return null;
    if (patch.name !== undefined) s.name = patch.name;
    if (patch.cards !== undefined) s.cards = patch.cards;
    return s;
  },
  async deleteFlashcardSet(id, userId) {
    const s = getMem().flashcards.get(id);
    if (s && s.userId === userId) getMem().flashcards.delete(id);
  },
  async listMindMaps(userId) {
    return [...getMem().mindMaps.values()].filter((m) => m.userId === userId);
  },
  async getMindMap(id, userId) {
    const m = getMem().mindMaps.get(id);
    return m && m.userId === userId ? m : null;
  },
  async createMindMap(input) {
    const now = new Date().toISOString();
    const map: DbMindMap = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      noteId: input.noteId,
      title: input.title,
      nodes: input.nodes,
      createdAt: now,
      updatedAt: now,
    };
    getMem().mindMaps.set(map._id, map);
    return map;
  },
  async updateMindMap(id, userId, patch) {
    const m = getMem().mindMaps.get(id);
    if (!m || m.userId !== userId) return null;
    if (patch.nodes !== undefined) m.nodes = patch.nodes;
    if (patch.title !== undefined) m.title = patch.title;
    m.updatedAt = new Date().toISOString();
    return m;
  },
  async deleteMindMap(id, userId) {
    const m = getMem().mindMaps.get(id);
    if (m && m.userId === userId) getMem().mindMaps.delete(id);
  },
  async listPlannerTasks(userId) {
    return [...getMem().planner.values()].filter((t) => t.userId === userId);
  },
  async createPlannerTask(input) {
    const task: DbPlannerTask = {
      _id: crypto.randomUUID(),
      userId: input.userId,
      title: input.title,
      status: input.status,
      scheduledTime: input.scheduledTime,
      dueDate: input.dueDate,
      reminderSent: false,
    };
    getMem().planner.set(task._id, task);
    return task;
  },
  async updatePlannerTask(id, userId, patch) {
    const task = getMem().planner.get(id);
    if (!task || task.userId !== userId) return null;
    if (patch.title !== undefined) task.title = patch.title;
    if (patch.status !== undefined) task.status = patch.status;
    if (patch.scheduledTime !== undefined) task.scheduledTime = patch.scheduledTime;
    if (patch.dueDate !== undefined) task.dueDate = patch.dueDate;
    return task;
  },
  async deletePlannerTask(id, userId) {
    const task = getMem().planner.get(id);
    if (task && task.userId === userId) getMem().planner.delete(id);
  },
  async listActivities(userId, limit = 50) {
    return getMem().activities.filter((a) => a.userId === userId).slice(0, limit);
  },
  async addActivity(userId, action, subject) {
    const mem = getMem();
    mem.activities.unshift({
      id: crypto.randomUUID(),
      userId,
      action,
      subject,
      time: new Date().toISOString(),
    });
    if (mem.activities.length > 200) mem.activities.length = 200;
  },
  async clearActivities(userId) {
    const mem = getMem();
    mem.activities = mem.activities.filter((a) => a.userId !== userId);
  },
  async listGroupsForUser(userId) {
    return [...getMem().groups.values()].filter((g) =>
      g.memberRoles.some((m) => m.userId === userId)
    );
  },
  async getGroupById(id) {
    return getMem().groups.get(id) ?? null;
  },
  async getGroupByInviteCode(code) {
    const norm = code.trim().toUpperCase();
    return [...getMem().groups.values()].find((g) => g.inviteCode === norm) ?? null;
  },
  async createGroup(input) {
    const now = new Date().toISOString();
    const row: DbGroupRow = {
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
      createdAt: now,
      updatedAt: now,
    };
    getMem().groups.set(row._id, row);
    return row;
  },
  async updateGroup(id, patch) {
    const g = getMem().groups.get(id);
    if (!g) return null;
    Object.assign(g, patch, { updatedAt: new Date().toISOString() });
    return g;
  },
  async deleteGroup(id) {
    getMem().groups.delete(id);
  },
};

function getDb(): typeof supabaseDb {
  return isSupabaseConfigured() && !getMem().forceMemoryFallback ? supabaseDb : memoryDb;
}

async function seedDemoDataForUser(db: typeof supabaseDb, userId: string): Promise<void> {
  const mem = getMem();
  if (mem.demoSeededUserIds?.has(userId)) return;

  const [existingNotes, existingTasks] = await Promise.all([
    db.listNotes(userId),
    db.listPlannerTasks(userId),
  ]);
  if (existingNotes.length > 0 || existingTasks.length > 0) {
    mem.demoSeededUserIds?.add(userId);
    return;
  }

  const seed = buildDemoSeedData(new Date());
  const createdNotes = await Promise.all(
    seed.notes.map((n) =>
      db.createNote({
        userId,
        title: n.title,
        fileType: n.fileType,
        fileUrl: n.fileUrl,
        pageCount: n.pageCount,
        extractedText: n.extractedText,
      })
    )
  );
  const primaryNoteId = createdNotes[0]?._id;

  for (const q of seed.quizzes) {
    const createdQuiz = await db.createQuiz({
      userId,
      noteId: primaryNoteId,
      title: q.title,
      difficulty: q.difficulty,
      questions: q.questions,
    });
    if (q.attempts.length > 0) {
      await db.updateQuiz(createdQuiz._id, userId, { attempts: q.attempts });
    }
  }

  for (const f of seed.flashcards) {
    await db.createFlashcardSet({
      userId,
      noteId: primaryNoteId,
      name: f.name,
      cards: f.cards,
    });
  }

  for (const m of seed.mindMaps) {
    await db.createMindMap({
      userId,
      noteId: primaryNoteId,
      title: m.title,
      nodes: m.nodes,
    });
  }

  for (const t of seed.plannerTasks) {
    await db.createPlannerTask({
      userId,
      title: t.title,
      status: t.status,
      scheduledTime: t.scheduledTime,
      dueDate: t.dueDate,
    });
  }

  for (const a of [...seed.activities].reverse()) {
    await db.addActivity(userId, a.action, a.subject);
  }

  mem.demoSeededUserIds?.add(userId);
}

async function ensureDemoUserOnDb(db: typeof supabaseDb): Promise<DbUser> {
  let user = await db.findUserByEmail(DEMO_USER_PROFILE.email);
  if (!user) {
    user = await db.createUser({
      name: DEMO_USER_PROFILE.name,
      email: DEMO_USER_PROFILE.email,
      password: hashPasswordScrypt(crypto.randomBytes(16).toString("hex")),
    });
    user =
      (await db.updateUser(user.id, {
        bio: DEMO_USER_PROFILE.bio,
      })) || user;
  }
  await seedDemoDataForUser(db, user.id);
  return user;
}

async function resolveActiveDb(): Promise<typeof supabaseDb> {
  const activeDb = getDb();
  if (activeDb === memoryDb) return memoryDb;
  try {
    await ensureDemoUserOnDb(supabaseDb);
    return supabaseDb;
  } catch (err) {
    if (err instanceof SupabaseAppError && err.status === 503) {
      console.warn(
        "[StudyMind API] Supabase unavailable for demo session, falling back to in-memory demo store:",
        err.message
      );
      getMem().forceMemoryFallback = true;
      await ensureDemoUserOnDb(memoryDb);
      return memoryDb;
    }
    throw err;
  }
}

// ---- Helpers ----

function publicUser(u: DbUser): ApiUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    avatar: u.avatar || "",
    bio: u.bio || "",
    authProvider: u.authProvider || "local",
    preferences: stripPrivatePreferences(u.preferences) || {
      language: "en",
      theme: "dark",
      aiResponseLength: "balanced",
    },
  };
}

function mapFileType(mimetype: string, filename: string): string {
  const lower = filename.toLowerCase();
  if (mimetype === "application/pdf" || lower.endsWith(".pdf")) return "PDF";
  if (mimetype.includes("wordprocessing") || lower.endsWith(".docx") || lower.endsWith(".doc")) {
    return "Document";
  }
  if (mimetype.includes("presentation") || lower.endsWith(".pptx") || lower.endsWith(".ppt")) {
    return "Presentation";
  }
  if (mimetype.startsWith("image/")) return "Image";
  return "Document";
}

function isGroupMember(g: DbGroupRow, userId: string): boolean {
  return g.memberRoles.some((m) => m.userId === userId);
}

function groupUserRole(g: DbGroupRow, userId: string): "admin" | "member" {
  return g.memberRoles.find((m) => m.userId === userId)?.role || "member";
}

function computeGroupStats(g: DbGroupRow) {
  const done = g.tasks.filter((t) => t.status === "Done").length;
  const total = g.tasks.length;
  const files = g.files.length;
  const quizzes = g.quizScores.length;
  const members = g.memberRoles.length;
  const progress =
    total === 0
      ? Math.min(100, Math.round(members * 8 + files * 3 + quizzes * 5))
      : Math.round((done / total) * 100);
  return { members, files, tasksDone: done, tasksTotal: total, quizzes, progress };
}

function toGroupSummary(g: DbGroupRow, userId: string): StudyGroupRecord {
  const stats = computeGroupStats(g);
  const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const isActive =
    new Date(g.updatedAt).getTime() >= since ||
    g.tasks.some((t) => t.status !== "Done") ||
    g.messages.some((m) => new Date(m.createdAt).getTime() >= since);
  return {
    _id: g._id,
    name: g.name,
    description: g.description,
    members: stats.members,
    unread: 0,
    role: groupUserRole(g, userId),
    progress: stats.progress,
    files: stats.files,
    tasksDone: stats.tasksDone,
    tasksTotal: stats.tasksTotal,
    isActive,
    updatedAt: g.updatedAt,
  };
}

async function toGroupDetail(db: typeof supabaseDb, g: DbGroupRow): Promise<GroupDetail> {
  const users = await db.findUsersByIds(g.memberRoles.map((m) => m.userId));
  const byId = new Map(users.map((u) => [u.id, u]));
  const members = g.memberRoles.map((m) => {
    const u = byId.get(m.userId);
    return {
      userId: m.userId,
      name: u?.name || "Member",
      email: u?.email,
      avatar: u?.avatar,
      role: m.role,
      joinedAt: m.joinedAt,
    };
  });
  const leaderboard = [...g.quizScores]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((s) => ({
      userName: s.userName,
      quizTitle: s.quizTitle,
      score: s.score,
      createdAt: s.createdAt,
    }));

  return {
    _id: g._id,
    name: g.name,
    description: g.description,
    inviteCode: g.inviteCode,
    createdBy: g.createdBy,
    members,
    stats: computeGroupStats(g),
    messages: g.messages.slice(-80),
    announcements: g.announcements,
    files: g.files,
    tasks: g.tasks,
    plannerItems: g.plannerItems,
    activities: g.activities,
    leaderboard,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

function recentDays(count = 7): Date[] {
  const days: Date[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push(d);
  }
  return days;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

async function buildProgress(db: typeof supabaseDb, userId: string): Promise<ProgressPayload> {
  const [notes, quizzes, flashcardSets, activities] = await Promise.all([
    db.listNotes(userId),
    db.listQuizzes(userId),
    db.listFlashcardSets(userId),
    db.listActivities(userId, 50),
  ]);

  const attempts = quizzes.flatMap((q) =>
    q.attempts.map((a) => ({
      quizId: q._id,
      topic: q.title,
      score: a.score || 0,
      takenAt: a.takenAt,
    }))
  );
  const avgScore = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length)
    : 0;
  const flashcardsStudied = flashcardSets.reduce((s, f) => s + f.cards.length, 0);

  const weakestByQuiz = new Map<string, { quizId: string; topic: string; score: number }>();
  for (const a of attempts) {
    if (a.score > 0 && a.score < 70) {
      const existing = weakestByQuiz.get(a.quizId);
      if (!existing || a.score < existing.score) {
        weakestByQuiz.set(a.quizId, { quizId: a.quizId, topic: a.topic, score: a.score });
      }
    }
  }
  const weakTopicDetails = [...weakestByQuiz.values()].sort((a, b) => a.score - b.score).slice(0, 5);

  const days = recentDays(7);
  const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short" });

  const noteTrend = days.map((day) => ({
    day: dayLabel(day),
    value: notes.filter((n) => sameDay(day, new Date(n.createdAt))).length,
  }));
  const quizTrend = days.map((day) => ({
    day: dayLabel(day),
    value: attempts.filter((a) => a.takenAt && sameDay(day, new Date(a.takenAt))).length,
  }));
  const flashcardTrend = days.map((day) => ({
    day: dayLabel(day),
    value: flashcardSets
      .filter((f) => sameDay(day, new Date(f.createdAt)))
      .reduce((s, f) => s + f.cards.length, 0),
  }));
  const averageScoreTrend = days.map((day) => {
    const dayAttempts = attempts.filter((a) => a.takenAt && sameDay(day, new Date(a.takenAt)));
    const avg = dayAttempts.length
      ? Math.round(dayAttempts.reduce((s, a) => s + a.score, 0) / dayAttempts.length)
      : 0;
    return { day: dayLabel(day), value: avg };
  });
  const activityTrend = days.map((day) => ({
    day: dayLabel(day),
    value: activities.filter((a) => sameDay(day, new Date(a.time))).length,
  }));
  const studyTimeTrend = days.map((day, idx) => ({
    day: dayLabel(day).slice(0, 1),
    value:
      noteTrend[idx].value * 2 +
      quizTrend[idx].value * 0.75 +
      Math.round(flashcardTrend[idx].value / 8),
  }));

  return {
    stats: {
      studyHours: Math.min(60, Math.round(notes.length * 2 + attempts.length * 0.5)),
      quizzesCompleted: attempts.length,
      flashcardsStudied,
      averageScore: avgScore,
      notesCount: notes.length,
      weakTopics: weakTopicDetails.length,
      overallProgress: Math.min(
        100,
        Math.round(notes.length * 8 + attempts.length * 5 + flashcardsStudied * 0.5)
      ),
    },
    recentActivity: activities.map((a) => ({
      id: a.id,
      action: a.action,
      subject: a.subject,
      time: a.time,
    })),
    activityDates: [
      ...activities.map((a) => a.time),
      ...notes.map((n) => n.createdAt),
      ...attempts.map((a) => a.takenAt),
      ...flashcardSets.map((f) => f.createdAt),
    ].filter(Boolean),
    weakTopicDetails,
    trends: {
      studyHours: noteTrend,
      quizzesCompleted: quizTrend,
      flashcardsStudied: flashcardTrend,
      averageScore: averageScoreTrend,
      activity: activityTrend,
      studyTime: studyTimeTrend,
    },
    overviewBreakdown: [
      { name: "Notes", value: notes.length, color: "#b07a2a" },
      { name: "Quizzes", value: attempts.length, color: "#e2b96f" },
      { name: "Flashcards", value: flashcardsStudied, color: "#c9a84c" },
      { name: "Weak topics", value: weakTopicDetails.length, color: "#f0d08a" },
    ],
  };
}

async function callOpenRouter(prompt: string, context = ""): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Title": "StudyWeb",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash-lite",
        max_tokens: 1536,
        messages: [
          {
            role: "system",
            content: context
              ? `You are StudyWeb, a concise study tutor. Use this context:\n${context.slice(0, 6000)}`
              : "You are StudyWeb, a concise study tutor.",
          },
          { role: "user", content: prompt.slice(0, 8000) },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function callOpenRouterJson<T>(systemPrompt: string, userPrompt: string): Promise<T | null> {
  const raw = await callOpenRouter(userPrompt, systemPrompt);
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

function makeQuestionsForTopic(title: string) {
  return [
    {
      type: "mcq",
      prompt: `What is the primary focus of "${title}"?`,
      options: [
        "Core concepts and structured key ideas",
        "Unrelated historical trivia",
        "Random formatting specifications",
        "None of the above",
      ],
      answer: "Core concepts and structured key ideas",
    },
    {
      type: "true_false",
      prompt: `Reviewing "${title}" with active recall improves long-term retention.`,
      options: ["True", "False"],
      answer: "True",
    },
    {
      type: "short",
      prompt: `In one sentence, summarize the main takeaway from "${title}".`,
      answer: title,
    },
  ];
}

async function tryProxy(req: NextRequest, segments: string[]): Promise<NextResponse | null> {
  const backendUrl = process.env.BACKEND_URL?.trim();
  if (!backendUrl) return null;
  const target = `${backendUrl.replace(/\/$/, "")}/api/${segments.join("/")}${req.nextUrl.search}`;
  const headers = new Headers();
  const auth = req.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const init: RequestInit = { method: req.method, headers };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }
  const upstream = await fetch(target, init);
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") || "application/json" },
  });
}

async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

async function getAuthUser(req: NextRequest, db: typeof supabaseDb): Promise<DbUser> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (token) {
    const payload = verifyJwt(token);
    if (payload) {
      const existing = await db.findUserById(payload.id);
      if (existing) return existing;
    }
  }
  return ensureDemoUserOnDb(db);
}

async function handleRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  try {
    const { path: segments } = await context.params;
    const proxied = await tryProxy(req, segments);
    if (proxied) return proxied;

    const method = req.method;
    const [resource, id, subresource, subId] = segments;

    if (resource === "health" && method === "GET") {
      const storage =
        isSupabaseConfigured() && !getMem().forceMemoryFallback ? "supabase" : "memory";
      return NextResponse.json({
        status: "ok",
        service: "StudyWeb API",
        storage,
        demoMode: true,
        supabaseKeyStatus: getSupabaseKeyStatus(),
        openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      });
    }

    const db = await resolveActiveDb();

    // ---- AUTH ----
    if (resource === "auth") {
      if (id === "demo" && method === "POST") {
        const user = await ensureDemoUserOnDb(db);
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({
          success: true,
          token,
          user: publicUser(user),
          demo: true,
        });
      }
      if (id === "register" && method === "POST") {
        const { name, email, password } = await readJson<{
          name?: string;
          email?: string;
          password?: string;
        }>(req);
        if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
          return NextResponse.json(
            { success: false, message: "Name, email, and a password (6+ chars) are required" },
            { status: 400 }
          );
        }
        const existing = await db.findUserByEmail(email);
        if (existing) {
          return NextResponse.json(
            { success: false, message: "Email already registered" },
            { status: 409 }
          );
        }
        const user = await db.createUser({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: hashPasswordScrypt(password),
        });
        const token = signJwt({ id: user.id, email: user.email });
        await db.addActivity(user.id, "Joined StudyWeb", user.name);
        return NextResponse.json({ success: true, token, user: publicUser(user) }, { status: 201 });
      }

      if (id === "login" && method === "POST") {
        const { email, password } = await readJson<{ email?: string; password?: string }>(req);
        if (!email?.trim() || !password) {
          return NextResponse.json(
            { success: false, message: "Invalid credentials" },
            { status: 401 }
          );
        }
        const user = await db.findUserByEmail(email);
        if (!user?.password || !verifyPasswordScrypt(password, user.password)) {
          return NextResponse.json(
            { success: false, message: "Invalid credentials" },
            { status: 401 }
          );
        }
        const token = signJwt({ id: user.id, email: user.email });
        return NextResponse.json({ success: true, token, user: publicUser(user) });
      }

      if (id === "google" && method === "POST") {
        return NextResponse.json(
          { success: false, message: "Google sign-in is not configured." },
          { status: 503 }
        );
      }

      if (id === "me") {
        const user = await getAuthUser(req, db);
        if (subresource === "avatar" && method === "POST") {
          const form = await req.formData();
          const file = form.get("avatar");
          if (!(file instanceof File)) {
            return NextResponse.json({ success: false, message: "No image uploaded" }, { status: 400 });
          }
          const buf = Buffer.from(await file.arrayBuffer());
          const dataUrl = `data:${file.type || "image/png"};base64,${buf.toString("base64")}`;
          const updated = await db.updateUser(user.id, { avatar: dataUrl });
          return NextResponse.json({ success: true, user: publicUser(updated || user) });
        }
        if (method === "GET") {
          return NextResponse.json({ success: true, user: publicUser(user) });
        }
        if (method === "PATCH") {
          const body = await readJson<{
            name?: string;
            bio?: string;
            password?: string;
            newPassword?: string;
            preferences?: ApiUser["preferences"];
          }>(req);
          const patch: Parameters<typeof db.updateUser>[1] = {};
          if (body.name) patch.name = body.name;
          if (body.bio !== undefined) patch.bio = body.bio;
          if (body.preferences) {
            const safeIncoming = stripPrivatePreferences(body.preferences) || {};
            patch.preferences = { ...user.preferences, ...safeIncoming };
          }
          if (body.newPassword) {
            if (!user.password || !body.password || !verifyPasswordScrypt(body.password, user.password)) {
              return NextResponse.json(
                { success: false, message: "Current password incorrect" },
                { status: 401 }
              );
            }
            patch.password = hashPasswordScrypt(body.newPassword);
          }
          const updated = await db.updateUser(user.id, patch);
          return NextResponse.json({ success: true, user: publicUser(updated || user) });
        }
      }
    }

    // ---- DEMO / AUTHENTICATED ROUTES ----
    const user = await getAuthUser(req, db);

    // ---- WORKSPACES ----
    if (resource === "workspaces") {
      return handleWorkspaceRequest(req, segments, db, user);
    }

    // ---- NOTES ----
    if (resource === "notes") {
      if (!id && method === "GET") {
        const notes = await db.listNotes(user.id);
        return NextResponse.json({ success: true, notes });
      }
      if (id === "upload" && method === "POST") {
        const form = await req.formData();
        const file = form.get("file");
        const customTitle = form.get("title");
        if (!(file instanceof File)) {
          return NextResponse.json({ success: false, message: "No file uploaded" }, { status: 400 });
        }
        const title =
          typeof customTitle === "string" && customTitle.trim()
            ? customTitle.trim()
            : file.name.replace(/\.[^.]+$/, "");
        let extractedText = "";
        if (file.type.startsWith("text/") || /\.(txt|md)$/i.test(file.name)) {
          extractedText = await file.text();
        } else {
          extractedText = `Uploaded study material: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB).`;
        }
        const note = await db.createNote({
          userId: user.id,
          title,
          fileType: mapFileType(file.type, file.name),
          fileUrl: "#",
          pageCount: Math.max(1, Math.ceil(file.size / 4096)),
          extractedText,
        });
        await db.addActivity(user.id, "Uploaded notes", note.title);
        return NextResponse.json({ success: true, note }, { status: 201 });
      }
      if (id && method === "DELETE") {
        await db.deleteNote(id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ---- AI ----
    if (resource === "ai" && method === "POST") {
      if (id === "chat") {
        const { message, noteId } = await readJson<{ message?: string; noteId?: string }>(req);
        const note = noteId ? await db.getNote(noteId, user.id) : null;
        const context = note?.extractedText || "";
        const liveReply = await callOpenRouter(message || "", context);
        const reply =
          liveReply ||
          (note
            ? `Based on "${note.title}", here is a structured breakdown for "${message || "your question"}":\n\n- Review the core definitions and primary concepts from your note.\n- Connect each concept to a concrete example.\n- Test yourself with a short quiz or flashcard set.\n\n(Configure OPENROUTER_API_KEY for live model responses.)`
            : `Here is a study guide response for "${message || "your question"}":\n\n- Break the topic into 3-4 foundational concepts.\n- Summarize each concept in your own words.\n- Practice active recall with flashcards or a self-quiz.\n\n(Configure OPENROUTER_API_KEY for live model responses.)`);
        await db.addActivity(user.id, "Asked AI Assistant", (message || "Study question").slice(0, 60));
        return NextResponse.json({
          success: true,
          reply,
          sources: note ? [{ title: note.title, excerpt: context.slice(0, 160) }] : [],
        });
      }

      if (id === "transcribe") {
        return NextResponse.json(
          {
            success: false,
            message: "Voice transcription requires GROQ_API_KEY or browser speech recognition.",
          },
          { status: 503 }
        );
      }

      if (id === "summarise") {
        const { text, noteId } = await readJson<{ text?: string; noteId?: string }>(req);
        const note = noteId ? await db.getNote(noteId, user.id) : null;
        const sourceText = text?.trim() || note?.extractedText || "";
        const title = note?.title || "Study Summary";
        const aiSummary = sourceText
          ? await callOpenRouterJson<StudySummary>(
              'Return valid JSON only with keys: "title" (string), "quickOverview" (string), "keyPoints" (string[] of 4-6 items), "definitions" (array of {"term":string,"meaning":string}), "examTips" (string[] of 2-3 items), "rememberThis" (string).',
              `Summarize the following study material titled "${title}":\n\n${sourceText.slice(0, 6000)}`
            )
          : null;
        const summary: StudySummary =
          aiSummary && aiSummary.quickOverview
            ? {
                title: aiSummary.title || title,
                quickOverview: aiSummary.quickOverview,
                keyPoints: Array.isArray(aiSummary.keyPoints) ? aiSummary.keyPoints : [],
                definitions: Array.isArray(aiSummary.definitions) ? aiSummary.definitions : [],
                examTips: Array.isArray(aiSummary.examTips) ? aiSummary.examTips : [],
                rememberThis: aiSummary.rememberThis || "",
              }
            : {
                title,
                quickOverview: sourceText
                  ? `Concise overview of ${title}: ${sourceText.slice(0, 220)}${sourceText.length > 220 ? "..." : ""}`
                  : `Summary for ${title}.`,
                keyPoints: [
                  "Focus on the core principles and definitions highlighted in your material.",
                  "Trace cause-and-effect relationships between major sections.",
                  "Use active recall questions to verify understanding before exams.",
                ],
                definitions: [
                  { term: title, meaning: "Primary study subject extracted from your uploaded notes or text." },
                ],
                examTips: [
                  "Explain each main idea out loud without looking at your notes.",
                  "Review weak topics from recent quiz attempts first.",
                ],
                rememberThis: "Consistent short review sessions outperform last-minute cramming.",
              };
        await db.addActivity(user.id, "Generated summary", title);
        return NextResponse.json({ success: true, summary, format: "structured" as const });
      }

      if (id === "generate-quiz") {
        const { noteId, difficulty } = await readJson<{ noteId?: string; difficulty?: string }>(req);
        const note = noteId ? await db.getNote(noteId, user.id) : null;
        const title = note ? `${note.title} Quiz` : "Study Quiz";
        const diff = difficulty || "Medium";
        const aiQuiz = note?.extractedText
          ? await callOpenRouterJson<{ questions?: DbQuiz["questions"] }>(
              'Return valid JSON only with key "questions": an array of 5 objects, each with "type" ("mcq" | "true_false" | "short"), "prompt" (string), "options" (string[] for mcq/true_false), and "answer" (string matching one option exactly for mcq/true_false).',
              `Generate a ${diff} difficulty quiz from "${note.title}":\n\n${note.extractedText.slice(0, 5000)}`
            )
          : null;
        const questions =
          aiQuiz?.questions && Array.isArray(aiQuiz.questions) && aiQuiz.questions.length > 0
            ? aiQuiz.questions
            : makeQuestionsForTopic(note?.title || "Study Material");
        const quiz = await db.createQuiz({
          userId: user.id,
          noteId: note?._id,
          title,
          difficulty: diff,
          questions,
        });
        await db.addActivity(user.id, "Generated quiz", quiz.title);
        return NextResponse.json({ success: true, quiz }, { status: 201 });
      }

      if (id === "generate-flashcards") {
        const { noteId } = await readJson<{ noteId?: string }>(req);
        const note = noteId ? await db.getNote(noteId, user.id) : null;
        const topic = note?.title || "Study Concepts";
        const aiCards = note?.extractedText
          ? await callOpenRouterJson<{ cards?: DbFlashcardSet["cards"] }>(
              'Return valid JSON only with key "cards": an array of 6 objects with keys "question" (string), "answer" (string), and "difficulty" ("easy" | "medium" | "hard").',
              `Generate flashcards for "${topic}":\n\n${note.extractedText.slice(0, 5000)}`
            )
          : null;
        const cards =
          aiCards?.cards && Array.isArray(aiCards.cards) && aiCards.cards.length > 0
            ? aiCards.cards
            : [
                {
                  question: `What is the core objective of ${topic}?`,
                  answer: `Understanding the foundational principles and applications covered in ${topic}.`,
                  difficulty: "easy",
                },
                {
                  question: `How can you test mastery of ${topic}?`,
                  answer: "By explaining key concepts from memory and solving practice questions.",
                  difficulty: "medium",
                },
                {
                  question: `What is an effective exam strategy for ${topic}?`,
                  answer: "Identify key definitions, compare related ideas, and review weak areas.",
                  difficulty: "medium",
                },
              ];
        const set = await db.createFlashcardSet({
          userId: user.id,
          noteId: note?._id,
          name: `${topic} Flashcards`,
          cards,
        });
        await db.addActivity(user.id, "Generated flashcards", set.name);
        return NextResponse.json({ success: true, set }, { status: 201 });
      }

      if (id === "generate-mind-map") {
        const { noteId } = await readJson<{ noteId?: string }>(req);
        const note = noteId ? await db.getNote(noteId, user.id) : null;
        const topic = note?.title || "Concept Map";
        const aiMap = note?.extractedText
          ? await callOpenRouterJson<{ nodes?: MindMapRecord["nodes"] }>(
              'Return valid JSON only with key "nodes": an array of 7-10 objects with keys "id" (string), "label" (string), "parentId" (string or null for the single root node), and "detail" (short string).',
              `Generate a concept mind map for "${topic}":\n\n${note.extractedText.slice(0, 5000)}`
            )
          : null;
        const nodes =
          aiMap?.nodes && Array.isArray(aiMap.nodes) && aiMap.nodes.length > 0
            ? aiMap.nodes
            : [
                { id: "root", label: topic, parentId: null, detail: "Central theme of the study note." },
                { id: "n1", label: "Core Concepts", parentId: "root", detail: "Foundational principles and definitions." },
                { id: "n2", label: "Key Examples", parentId: "root", detail: "Applied scenarios and case studies." },
                { id: "n3", label: "Exam Review", parentId: "root", detail: "Common pitfalls and active recall prompts." },
                { id: "n1a", label: "Definitions", parentId: "n1", detail: "Important terminology to memorize." },
                { id: "n2a", label: "Practice Problems", parentId: "n2", detail: "Worked examples from your notes." },
              ];
        const map = await db.createMindMap({
          userId: user.id,
          noteId: note?._id,
          title: `${topic} Mind Map`,
          nodes,
        });
        await db.addActivity(user.id, "Created mind map", map.title);
        return NextResponse.json({ success: true, map }, { status: 201 });
      }
    }

    // ---- QUIZZES ----
    if (resource === "quizzes") {
      if (!id && method === "GET") {
        const quizzes = await db.listQuizzes(user.id);
        return NextResponse.json({ success: true, quizzes });
      }
      if (id && !subresource && method === "GET") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        return NextResponse.json({ success: true, quiz });
      }
      if (id && subresource === "submit" && method === "POST") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        const { answers = [] } = await readJson<{ answers?: string[] }>(req);
        const results = quiz.questions.map((q, index) => {
          const given = (answers[index] || "").trim().toLowerCase();
          const expected = q.answer.trim().toLowerCase();
          const correct = q.type === "short" ? given.length >= 4 : given === expected;
          return { index, correct, points: correct ? 100 : 0, expected: q.answer };
        });
        const score = results.length
          ? Math.round(results.reduce((s, r) => s + r.points, 0) / results.length)
          : 0;
        const attempts = [...quiz.attempts, { score, takenAt: new Date().toISOString() }];
        await db.updateQuiz(quiz._id, user.id, { attempts });
        await db.addActivity(user.id, "Completed quiz", `${quiz.title} (${score}%)`);
        return NextResponse.json({ success: true, score, results });
      }
      if (id && subresource === "regenerate" && method === "POST") {
        const quiz = await db.getQuiz(id, user.id);
        if (!quiz) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        const updated = await db.updateQuiz(quiz._id, user.id, {
          questions: makeQuestionsForTopic(quiz.title.replace(/\s+Quiz$/, "")),
        });
        return NextResponse.json({ success: true, quiz: updated });
      }
    }

    // ---- FLASHCARDS ----
    if (resource === "flashcards") {
      if (!id && method === "GET") {
        const sets = await db.listFlashcardSets(user.id);
        return NextResponse.json({ success: true, sets });
      }
      if (id && method === "GET") {
        const set = await db.getFlashcardSet(id, user.id);
        if (!set) return NextResponse.json({ message: "Set not found" }, { status: 404 });
        return NextResponse.json({ success: true, set });
      }
    }

    // ---- PROGRESS ----
    if (resource === "progress") {
      if (!id && method === "GET") {
        const payload = await buildProgress(db, user.id);
        return NextResponse.json(payload);
      }
      if (id === "activities" && method === "DELETE") {
        await db.clearActivities(user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ---- PLANNER ----
    if (resource === "planner") {
      if (!id && method === "GET") {
        const all = await db.listPlannerTasks(user.id);
        const todayKey = new Date().toISOString().slice(0, 10);
        const tasks = all.filter((t) => !t.dueDate || t.dueDate.slice(0, 10) === todayKey);
        return NextResponse.json({ success: true, tasks });
      }
      if (id === "week" && method === "GET") {
        const tasks = await db.listPlannerTasks(user.id);
        return NextResponse.json({ success: true, tasks });
      }
      if (!id && method === "POST") {
        const body = await readJson<Partial<PlannerTaskRecord>>(req);
        const task = await db.createPlannerTask({
          userId: user.id,
          title: (body.title || "Study session").trim(),
          status: body.status || "Pending",
          scheduledTime: body.scheduledTime || "09:00 AM",
          dueDate: body.dueDate || new Date().toISOString(),
        });
        await db.addActivity(user.id, "Planner task added", task.title);
        return NextResponse.json({ success: true, task }, { status: 201 });
      }
      if (id && method === "PATCH") {
        const body = await readJson<Partial<PlannerTaskRecord>>(req);
        const task = await db.updatePlannerTask(id, user.id, body);
        if (!task) return NextResponse.json({ message: "Task not found" }, { status: 404 });
        return NextResponse.json({ success: true, task });
      }
      if (id && method === "DELETE") {
        await db.deletePlannerTask(id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ---- MIND MAPS ----
    if (resource === "mind-maps") {
      if (!id && method === "GET") {
        const maps = await db.listMindMaps(user.id);
        return NextResponse.json({ success: true, maps });
      }
      if (id && method === "GET") {
        const map = await db.getMindMap(id, user.id);
        if (!map) return NextResponse.json({ message: "Mind map not found" }, { status: 404 });
        return NextResponse.json({ success: true, map });
      }
      if (id && method === "PATCH") {
        const body = await readJson<{ nodes?: MindMapRecord["nodes"]; title?: string }>(req);
        const map = await db.updateMindMap(id, user.id, body);
        if (!map) return NextResponse.json({ message: "Mind map not found" }, { status: 404 });
        return NextResponse.json({ success: true, map });
      }
      if (id && method === "DELETE") {
        await db.deleteMindMap(id, user.id);
        return NextResponse.json({ success: true });
      }
    }

    // ---- GROUPS ----
    if (resource === "groups") {
      if (!id && method === "GET") {
        const rows = await db.listGroupsForUser(user.id);
        return NextResponse.json({
          success: true,
          groups: rows.map((g) => toGroupSummary(g, user.id)),
        });
      }
      if (!id && method === "POST") {
        const body = await readJson<{ name?: string; description?: string }>(req);
        const row = await db.createGroup({
          name: (body.name || "Study Group").trim(),
          description: body.description?.trim() || "",
          createdBy: user.id,
          creatorName: user.name,
        });
        await db.addActivity(user.id, "Created study group", row.name);
        return NextResponse.json({ success: true, group: await toGroupDetail(db, row) }, { status: 201 });
      }
      if (id === "join" && method === "POST") {
        const { inviteCode } = await readJson<{ inviteCode?: string }>(req);
        const row = await db.getGroupByInviteCode(inviteCode || "");
        if (!row) return NextResponse.json({ message: "Invalid invite code" }, { status: 404 });
        let target = row;
        if (!isGroupMember(row, user.id)) {
          const memberRoles = [
            ...row.memberRoles,
            { userId: user.id, role: "member" as const, joinedAt: new Date().toISOString() },
          ];
          const activities = [
            {
              action: "Joined group",
              subject: row.name,
              userName: user.name,
              createdAt: new Date().toISOString(),
            },
            ...row.activities,
          ].slice(0, 40);
          target = (await db.updateGroup(row._id, { memberRoles, activities })) || row;
        }
        return NextResponse.json({ success: true, group: await toGroupDetail(db, target) });
      }
      if (id) {
        const group = await db.getGroupById(id);
        if (!group || !isGroupMember(group, user.id)) {
          return NextResponse.json({ message: "Group not found" }, { status: 404 });
        }
        if (!subresource && method === "GET") {
          return NextResponse.json({ success: true, group: await toGroupDetail(db, group) });
        }
        if (!subresource && method === "DELETE") {
          if (groupUserRole(group, user.id) === "admin") {
            await db.deleteGroup(group._id);
            return NextResponse.json({ success: true, removed: "group" });
          }
          const memberRoles = group.memberRoles.filter((m) => m.userId !== user.id);
          await db.updateGroup(group._id, { memberRoles });
          return NextResponse.json({ success: true, removed: "membership" });
        }
        if (subresource === "invite" && method === "GET") {
          return NextResponse.json({
            success: true,
            inviteCode: group.inviteCode,
            inviteUrl: `${req.nextUrl.origin}/groups/join?code=${encodeURIComponent(group.inviteCode)}`,
          });
        }
        if (subresource === "messages" && method === "POST") {
          const { text } = await readJson<{ text?: string }>(req);
          if (!text?.trim()) {
            return NextResponse.json({ message: "Message required" }, { status: 400 });
          }
          const messages = [
            ...group.messages,
            {
              userId: user.id,
              userName: user.name,
              role: groupUserRole(group, user.id),
              text: text.trim(),
              createdAt: new Date().toISOString(),
            },
          ];
          const activities = [
            {
              action: "Posted in chat",
              subject: text.trim().slice(0, 60),
              userName: user.name,
              createdAt: new Date().toISOString(),
            },
            ...group.activities,
          ].slice(0, 40);
          await db.updateGroup(group._id, { messages, activities });
          return NextResponse.json({ success: true, messages: messages.slice(-80) });
        }
        if (subresource === "announcements" && method === "POST") {
          if (groupUserRole(group, user.id) !== "admin") {
            return NextResponse.json({ message: "Admin only" }, { status: 403 });
          }
          const { title, body } = await readJson<{ title?: string; body?: string }>(req);
          const announcements = [
            {
              title: title?.trim() || "Announcement",
              body: body?.trim() || "",
              authorName: user.name,
              createdAt: new Date().toISOString(),
            },
            ...group.announcements,
          ];
          await db.updateGroup(group._id, { announcements });
          return NextResponse.json({ success: true, announcements });
        }
        if (subresource === "files" && method === "POST") {
          const form = await req.formData();
          const file = form.get("file");
          if (!(file instanceof File)) {
            return NextResponse.json({ message: "File required" }, { status: 400 });
          }
          const files = [
            {
              _id: crypto.randomUUID(),
              name: file.name,
              fileType: mapFileType(file.type, file.name),
              size: file.size,
              url: "#",
              uploaderName: user.name,
              createdAt: new Date().toISOString(),
            },
            ...group.files,
          ];
          await db.updateGroup(group._id, { files });
          return NextResponse.json({ success: true, files });
        }
        if (subresource === "tasks" && !subId && method === "POST") {
          const body = await readJson<{
            title?: string;
            dueDate?: string;
            status?: "Pending" | "In Progress" | "Done";
            assignedTo?: string;
          }>(req);
          const tasks = [
            {
              _id: crypto.randomUUID(),
              title: body.title?.trim() || "Group task",
              dueDate: body.dueDate || new Date().toISOString(),
              status: body.status || "Pending",
              assignedTo: body.assignedTo,
            },
            ...group.tasks,
          ];
          await db.updateGroup(group._id, { tasks });
          return NextResponse.json({ success: true, tasks });
        }
        if (subresource === "tasks" && subId && method === "PATCH") {
          const body = await readJson<Partial<GroupDetail["tasks"][number]>>(req);
          const tasks = group.tasks.map((t) => (t._id === subId ? { ...t, ...body } : t));
          await db.updateGroup(group._id, { tasks });
          return NextResponse.json({ success: true, tasks });
        }
        if (subresource === "planner" && method === "POST") {
          const body = await readJson<{ title?: string; topic?: string; scheduledAt?: string }>(req);
          const plannerItems = [
            {
              title: body.title?.trim() || "Study session",
              topic: body.topic?.trim() || "",
              scheduledAt: body.scheduledAt || new Date().toISOString(),
            },
            ...group.plannerItems,
          ];
          await db.updateGroup(group._id, { plannerItems });
          return NextResponse.json({ success: true, plannerItems });
        }
        if (subresource === "quiz-scores" && method === "POST") {
          const body = await readJson<{ quizTitle?: string; score?: number }>(req);
          const quizScores = [
            {
              userId: user.id,
              userName: user.name,
              quizTitle: body.quizTitle || "Quiz",
              score: Number(body.score || 0),
              createdAt: new Date().toISOString(),
            },
            ...group.quizScores,
          ];
          await db.updateGroup(group._id, { quizScores });
          return NextResponse.json({
            success: true,
            leaderboard: quizScores.slice(0, 10).map((s) => ({
              userName: s.userName,
              quizTitle: s.quizTitle,
              score: s.score,
              createdAt: s.createdAt,
            })),
          });
        }
      }
    }

    return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  } catch (err) {
    if (err instanceof SupabaseAppError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.status }
      );
    }
    console.error("[StudyMind API error]", err instanceof Error ? err.message : String(err));
    return NextResponse.json(
      { success: false, message: "An internal server error occurred. Please try again." },
      { status: 500 }
    );
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PATCH = handleRequest;
export const PUT = handleRequest;
export const DELETE = handleRequest;
