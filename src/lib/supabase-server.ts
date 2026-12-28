import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeNoteFileType,
  resolveJwtSecret,
} from "@/lib/study-validation";
import type {
  ApiUser,
  FlashcardSetRecord,
  GroupDetail,
  MindMapRecord,
  NoteRecord,
  PlannerTaskRecord,
  QuizRecord,
} from "@/lib/api";
import {
  createDefaultLiveSession,
  normalizeGroupLiveSession,
  type GroupLiveSession,
  type GroupQuizChallenge,
  type GroupRoomPresenceEntry,
} from "@/lib/group-room";

export type DbUser = ApiUser & {
  password?: string;
  googleId?: string;
  createdAt?: string;
};

export type DbQuiz = QuizRecord & {
  userId: string;
  attempts: { score: number; takenAt: string }[];
  createdAt: string;
};

export type DbFlashcardSet = FlashcardSetRecord & {
  userId: string;
  noteId?: string;
  createdAt: string;
};

export type DbMindMap = MindMapRecord & {
  userId: string;
  noteId?: string;
};

export type DbPlannerTask = PlannerTaskRecord & {
  userId: string;
  reminderSent?: boolean;
};

export type DbActivity = {
  id: string;
  userId: string;
  action: string;
  subject: string;
  time: string;
};

export type DbGroupFile = GroupDetail["files"][number] & {
  contentBase64?: string;
};

export type DbGroupRow = {
  _id: string;
  name: string;
  description: string;
  inviteCode: string;
  createdBy: string;
  memberRoles: { userId: string; role: "admin" | "member"; joinedAt: string }[];
  messages: GroupDetail["messages"];
  announcements: GroupDetail["announcements"];
  files: DbGroupFile[];
  tasks: GroupDetail["tasks"];
  plannerItems: GroupDetail["plannerItems"];
  quizScores: { userId: string; userName: string; quizTitle: string; score: number; createdAt: string }[];
  activities: GroupDetail["activities"];
  liveSession: GroupLiveSession;
  presence: GroupRoomPresenceEntry[];
  challenges: GroupQuizChallenge[];
  createdAt: string;
  updatedAt: string;
};

const globalKey = "__studymind_supabase_state__" as const;
type GlobalSupabaseState = typeof globalThis & {
  [globalKey]?: {
    client: SupabaseClient | null;
    clientKey: string;
    fallbackSecret: string;
  };
};

function getState() {
  const g = globalThis as GlobalSupabaseState;
  if (!g[globalKey]) {
    g[globalKey] = {
      client: null,
      clientKey: "",
      fallbackSecret: crypto.randomBytes(32).toString("hex"),
    };
  }
  return g[globalKey];
}

export type SupabaseKeyStatus =
  | "ok"
  | "not_configured"
  | "invalid_url"
  | "anon_or_publishable_key";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSupabaseKeyStatus(): SupabaseKeyStatus {
  const url = process.env.SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!url || !key) return "not_configured";
  if (!/^https?:\/\//i.test(url)) return "invalid_url";
  if (key.startsWith("sb_publishable_")) return "anon_or_publishable_key";
  const jwtParts = key.split(".");
  if (jwtParts.length === 3) {
    try {
      const payload = JSON.parse(base64UrlDecode(jwtParts[1])) as { role?: string };
      if (payload.role === "anon") return "anon_or_publishable_key";
    } catch {
      // Non-JWT secret key format (e.g. sb_secret_...) is valid.
    }
  }
  return "ok";
}

export function assertSupabaseServerKey(): void {
  const status = getSupabaseKeyStatus();
  if (status === "invalid_url") {
    throw new SupabaseAppError(
      503,
      "SUPABASE_URL must be your Supabase Project URL (starting with https://...supabase.co), not a Postgres connection string.",
      "INVALID_SUPABASE_URL"
    );
  }
  if (status === "anon_or_publishable_key") {
    throw new SupabaseAppError(
      503,
      "SUPABASE_SERVICE_ROLE_KEY is currently set to your Publishable/anon key. In Settings -> Secrets, replace it with your Supabase Secret key (sb_secret_...) or legacy service_role key from Supabase Dashboard -> Project Settings -> API Keys.",
      "ANON_KEY_USED"
    );
  }
}

export function getSupabaseClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!url || !key) {
    throw new Error("Supabase is not configured");
  }
  assertSupabaseServerKey();
  const state = getState();
  const composite = crypto
    .createHash("sha256")
    .update(`${url}::${key}`)
    .digest("hex");
  if (!state.client || state.clientKey !== composite) {
    state.client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    state.clientKey = composite;
  }
  return state.client;
}

function getJwtSecret(): string {
  return resolveJwtSecret(process.env, getState().fallbackSecret);
}

export { normalizeNoteFileType, resolveJwtSecret };

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

export function signJwt(payload: { id: string; email: string }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      id: payload.id,
      email: payload.email,
      iat: now,
      exp: now + 7 * 24 * 60 * 60,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac("sha256", getJwtSecret()).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token: string): { id: string; email: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = base64UrlEncode(
      crypto.createHmac("sha256", getJwtSecret()).update(`${header}.${body}`).digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(base64UrlDecode(body)) as {
      id?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.id || !parsed.email) return null;
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: String(parsed.id), email: String(parsed.email) };
  } catch {
    return null;
  }
}

export function signPasswordResetToken(payload: {
  id: string;
  email: string;
}): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      id: payload.id,
      email: payload.email.toLowerCase(),
      purpose: "password_reset",
      iat: now,
      exp: now + 30 * 60,
    })
  );
  const sig = base64UrlEncode(
    crypto
      .createHmac("sha256", getJwtSecret())
      .update(`${header}.${body}`)
      .digest()
  );
  return `${header}.${body}.${sig}`;
}

export function verifyPasswordResetToken(
  token: string
): { id: string; email: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = base64UrlEncode(
      crypto
        .createHmac("sha256", getJwtSecret())
        .update(`${header}.${body}`)
        .digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(base64UrlDecode(body)) as {
      id?: string;
      email?: string;
      purpose?: string;
      exp?: number;
    };
    if (parsed.purpose !== "password_reset" || !parsed.id || !parsed.email) {
      return null;
    }
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { id: String(parsed.id), email: String(parsed.email).toLowerCase() };
  } catch {
    return null;
  }
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  if (!stored || !stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// ---- Row mappers ----

function mapUser(row: Record<string, unknown> | null): DbUser | null {
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name || ""),
    email: String(row.email || ""),
    password: row.password ? String(row.password) : undefined,
    googleId: row.google_id ? String(row.google_id) : undefined,
    avatar: String(row.avatar || ""),
    bio: String(row.bio || ""),
    authProvider: row.google_id ? "google" : "local",
    preferences: (row.preferences as ApiUser["preferences"]) || {
      language: "en",
      theme: "dark",
      aiResponseLength: "balanced",
    },
    ...(row.created_at ? { createdAt: String(row.created_at) } : {}),
  };
}

function mapNote(row: Record<string, unknown>): NoteRecord & { userId: string } {
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title || ""),
    fileType: String(row.file_type || "Document"),
    fileUrl: String(row.file_url || "#"),
    pageCount: Number(row.page_count || 0),
    extractedText: String(row.extracted_text || ""),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapQuiz(row: Record<string, unknown>): DbQuiz {
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    noteId: row.note_id ? String(row.note_id) : undefined,
    title: String(row.title || ""),
    difficulty: String(row.difficulty || "Medium"),
    questions: Array.isArray(row.questions) ? (row.questions as QuizRecord["questions"]) : [],
    attempts: Array.isArray(row.attempts)
      ? (row.attempts as { score: number; takenAt: string }[])
      : [],
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapFlashcardSet(row: Record<string, unknown>): DbFlashcardSet {
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    noteId: row.note_id ? String(row.note_id) : undefined,
    name: String(row.name || ""),
    cards: Array.isArray(row.cards) ? (row.cards as FlashcardSetRecord["cards"]) : [],
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapMindMap(row: Record<string, unknown>): DbMindMap {
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    noteId: row.note_id ? String(row.note_id) : undefined,
    title: String(row.title || ""),
    nodes: Array.isArray(row.nodes) ? (row.nodes as MindMapRecord["nodes"]) : [],
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapPlannerTask(row: Record<string, unknown>): DbPlannerTask {
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title || ""),
    status: (row.status as PlannerTaskRecord["status"]) || "Pending",
    scheduledTime: String(row.scheduled_time || "09:00 AM"),
    dueDate: String(row.due_date || new Date().toISOString()),
    reminderSent: Boolean(row.reminder_sent),
  };
}

type GroupPlannerEnvelope = {
  __studyweb_room_state_v1__?: boolean;
  items?: GroupDetail["plannerItems"];
  liveSession?: GroupLiveSession;
  presence?: GroupRoomPresenceEntry[];
  challenges?: GroupQuizChallenge[];
};

function unpackGroupRoomMeta(row: Record<string, unknown>): {
  plannerItems: GroupDetail["plannerItems"];
  liveSession: GroupLiveSession;
  presence: GroupRoomPresenceEntry[];
  challenges: GroupQuizChallenge[];
} {
  const rawPlanner = row.planner_items;
  let plannerItems: GroupDetail["plannerItems"] = [];
  let envelope: GroupPlannerEnvelope | null = null;

  if (Array.isArray(rawPlanner)) {
    const first = rawPlanner[0] as GroupPlannerEnvelope | undefined;
    if (first && typeof first === "object" && first.__studyweb_room_state_v1__) {
      envelope = first;
      plannerItems = Array.isArray(first.items) ? first.items : [];
    } else {
      plannerItems = rawPlanner as GroupDetail["plannerItems"];
    }
  } else if (
    rawPlanner &&
    typeof rawPlanner === "object" &&
    (rawPlanner as GroupPlannerEnvelope).__studyweb_room_state_v1__
  ) {
    envelope = rawPlanner as GroupPlannerEnvelope;
    plannerItems = Array.isArray(envelope.items) ? envelope.items : [];
  }

  const liveSession = normalizeGroupLiveSession(
    row.live_session !== undefined ? row.live_session : envelope?.liveSession
  );
  const presence = Array.isArray(row.presence)
    ? (row.presence as GroupRoomPresenceEntry[])
    : Array.isArray(envelope?.presence)
      ? envelope.presence
      : [];
  const challenges = Array.isArray(row.challenges)
    ? (row.challenges as GroupQuizChallenge[])
    : Array.isArray(envelope?.challenges)
      ? envelope.challenges
      : [];

  return { plannerItems, liveSession, presence, challenges };
}

function mapGroupRow(row: Record<string, unknown>): DbGroupRow {
  const unpacked = unpackGroupRoomMeta(row);
  return {
    _id: String(row.id),
    name: String(row.name || ""),
    description: String(row.description || ""),
    inviteCode: String(row.invite_code || ""),
    createdBy: String(row.created_by || ""),
    memberRoles: Array.isArray(row.member_roles)
      ? (row.member_roles as DbGroupRow["memberRoles"])
      : [],
    messages: Array.isArray(row.messages) ? (row.messages as GroupDetail["messages"]) : [],
    announcements: Array.isArray(row.announcements)
      ? (row.announcements as GroupDetail["announcements"])
      : [],
    files: Array.isArray(row.files) ? (row.files as DbGroupFile[]) : [],
    tasks: Array.isArray(row.tasks) ? (row.tasks as GroupDetail["tasks"]) : [],
    plannerItems: unpacked.plannerItems,
    quizScores: Array.isArray(row.quiz_scores)
      ? (row.quiz_scores as DbGroupRow["quizScores"])
      : [],
    activities: Array.isArray(row.activities)
      ? (row.activities as GroupDetail["activities"])
      : [],
    liveSession: unpacked.liveSession,
    presence: unpacked.presence,
    challenges: unpacked.challenges,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export class SupabaseAppError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function throwSupabaseError(error: { code?: string; message?: string; details?: string; hint?: string }): never {
  const code = error.code || "";
  const msg = error.message || "";
  console.error("[Supabase DB error]", { code, message: msg, hint: error.hint });

  if (code === "23505") {
    throw new SupabaseAppError(409, "A record with that value already exists.", code);
  }
  if (/row-level security/i.test(msg)) {
    throw new SupabaseAppError(
      503,
      "Supabase blocked the request due to Row Level Security. Replace SUPABASE_SERVICE_ROLE_KEY in Settings -> Secrets with your Supabase Secret key (sb_secret_...) or legacy service_role key (not the publishable/anon key).",
      code
    );
  }
  if (code === "42501" || /permission denied/i.test(msg)) {
    throw new SupabaseAppError(
      503,
      `Supabase denied table access (${msg || "permission denied"}). Run the GRANT permissions SQL in Supabase SQL Editor or verify SUPABASE_SERVICE_ROLE_KEY is your project's service_role/secret key.`,
      code
    );
  }
  if (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205" ||
    /schema cache|does not exist|Could not find the/i.test(msg)
  ) {
    throw new SupabaseAppError(
      503,
      "Supabase tables or columns do not match the app schema. Run the reset & setup SQL script in Supabase SQL Editor.",
      code
    );
  }
  if (code === "23514") {
    throw new SupabaseAppError(
      400,
      `Invalid field value rejected by database constraint (${msg || "check violation"}).`,
      code
    );
  }
  if (code === "23503") {
    throw new SupabaseAppError(
      400,
      "Referenced record does not exist or was already removed.",
      code
    );
  }
  if (code === "22P02") {
    throw new SupabaseAppError(400, "Invalid identifier format.", code);
  }
  if (/Invalid API key|JWT|apikey/i.test(msg)) {
    throw new SupabaseAppError(
      503,
      "Invalid Supabase API key. Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings -> Secrets.",
      code
    );
  }
  throw new SupabaseAppError(500, "Database operation failed. Please check your Supabase configuration.", code);
}

// ---- Supabase CRUD helpers ----

export const supabaseDb = {
  async findUserByEmail(email: string): Promise<DbUser | null> {
    const { data, error } = await getSupabaseClient()
      .from("users")
      .select("*")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return mapUser(data as Record<string, unknown> | null);
  },

  async findUserById(id: string): Promise<DbUser | null> {
    const { data, error } = await getSupabaseClient()
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return mapUser(data as Record<string, unknown> | null);
  },

  async findUsersByIds(ids: string[]): Promise<DbUser[]> {
    if (!ids.length) return [];
    const { data, error } = await getSupabaseClient()
      .from("users")
      .select("id, name, email, avatar, bio, google_id, preferences")
      .in("id", ids);
    if (error) throwSupabaseError(error);
    return (data || [])
      .map((r) => mapUser(r as Record<string, unknown>))
      .filter((u): u is DbUser => Boolean(u));
  },

  async listAllUsers(): Promise<DbUser[]> {
    const { data, error } = await getSupabaseClient()
      .from("users")
      .select("*")
      .limit(1000);
    if (error) throwSupabaseError(error);
    return (data || [])
      .map((r) => {
        const mapped = mapUser(r as Record<string, unknown>);
        if (mapped) delete mapped.password;
        return mapped;
      })
      .filter((u): u is DbUser => Boolean(u));
  },

  async listQuizCountsByUser(): Promise<Record<string, number>> {
    const { data, error } = await getSupabaseClient()
      .from("quizzes")
      .select("user_id");
    if (error) throwSupabaseError(error);
    const counts: Record<string, number> = {};
    for (const raw of data || []) {
      const uid = String((raw as Record<string, unknown>).user_id || "");
      if (uid) counts[uid] = (counts[uid] || 0) + 1;
    }
    return counts;
  },

  async listActivityDatesByUser(): Promise<Record<string, string[]>> {
    const { data, error } = await getSupabaseClient()
      .from("activities")
      .select("user_id, created_at")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throwSupabaseError(error);
    const map: Record<string, string[]> = {};
    for (const raw of data || []) {
      const r = raw as Record<string, unknown>;
      const uid = String(r.user_id || "");
      const ts = r.created_at ? String(r.created_at) : "";
      if (uid && ts) {
        if (!map[uid]) map[uid] = [];
        map[uid].push(ts);
      }
    }
    return map;
  },

  async listUsersWithPushSubscriptions(): Promise<DbUser[]> {
    const { data, error } = await getSupabaseClient()
      .from("users")
      .select("id, name, email, avatar, bio, google_id, preferences")
      .not("preferences->_pushSubscriptions", "is", null)
      .limit(500);
    if (error) throwSupabaseError(error);
    return (data || [])
      .map((r) => mapUser(r as Record<string, unknown>))
      .filter((u): u is DbUser => {
        if (!u) return false;
        const prefs = (u.preferences || {}) as Record<string, unknown>;
        return (
          Array.isArray(prefs._pushSubscriptions) &&
          prefs._pushSubscriptions.length > 0
        );
      });
  },

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    preferences?: ApiUser["preferences"];
  }): Promise<DbUser> {
    const { data, error } = await getSupabaseClient()
      .from("users")
      .insert({
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        avatar: "",
        bio: "",
        ...(input.preferences ? { preferences: input.preferences } : {}),
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapUser(data as Record<string, unknown>)!;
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
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.bio !== undefined) row.bio = patch.bio;
    if (patch.avatar !== undefined) row.avatar = patch.avatar;
    if (patch.password !== undefined) row.password = patch.password;
    if (patch.preferences !== undefined) row.preferences = patch.preferences;
    const { data, error } = await getSupabaseClient()
      .from("users")
      .update(row)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return mapUser(data as Record<string, unknown> | null);
  },

  async deleteUser(id: string): Promise<boolean> {
    const client = getSupabaseClient();
    const { data: existing, error: findErr } = await client
      .from("users")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (findErr) throwSupabaseError(findErr);
    if (!existing) return false;

    const { data: groups, error: groupErr } = await client
      .from("study_groups")
      .select("id, created_by, member_roles, quiz_scores");
    if (groupErr) throwSupabaseError(groupErr);

    for (const rawGroup of groups || []) {
      const g = rawGroup as Record<string, unknown>;
      const groupId = String(g.id || "");
      const createdBy = String(g.created_by || "");
      if (!groupId) continue;
      if (createdBy === id) {
        const { error: delGroupErr } = await client
          .from("study_groups")
          .delete()
          .eq("id", groupId);
        if (delGroupErr) throwSupabaseError(delGroupErr);
        continue;
      }

      const memberRoles = Array.isArray(g.member_roles)
        ? (g.member_roles as { userId: string; role: string; joinedAt: string }[])
        : [];
      const quizScores = Array.isArray(g.quiz_scores)
        ? (g.quiz_scores as { userId: string }[])
        : [];

      const hasMember = memberRoles.some((m) => m.userId === id);
      const hasScores = quizScores.some((s) => s.userId === id);
      if (hasMember || hasScores) {
        const { error: patchErr } = await client
          .from("study_groups")
          .update({
            member_roles: memberRoles.filter((m) => m.userId !== id),
            quiz_scores: quizScores.filter((s) => s.userId !== id),
          })
          .eq("id", groupId);
        if (patchErr) throwSupabaseError(patchErr);
      }
    }

    for (const table of [
      "activities",
      "planner_tasks",
      "mind_maps",
      "flashcard_sets",
      "quizzes",
      "notes",
    ]) {
      const { error: childErr } = await client.from(table).delete().eq("user_id", id);
      if (childErr) throwSupabaseError(childErr);
    }

    const { error: deleteErr } = await client.from("users").delete().eq("id", id);
    if (deleteErr) throwSupabaseError(deleteErr);
    return true;
  },

  async listNotes(userId: string): Promise<(NoteRecord & { userId: string })[]> {
    const { data, error } = await getSupabaseClient()
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => mapNote(r as Record<string, unknown>));
  },

  async getNote(id: string, userId: string): Promise<(NoteRecord & { userId: string }) | null> {
    const { data, error } = await getSupabaseClient()
      .from("notes")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapNote(data as Record<string, unknown>) : null;
  },

  async createNote(input: {
    userId: string;
    title: string;
    fileType: string;
    fileUrl: string;
    pageCount: number;
    extractedText: string;
  }): Promise<NoteRecord & { userId: string }> {
    const { data, error } = await getSupabaseClient()
      .from("notes")
      .insert({
        user_id: input.userId,
        title: input.title,
        file_type: normalizeNoteFileType(input.fileType, input.title),
        file_url: input.fileUrl,
        page_count: input.pageCount,
        extracted_text: input.extractedText,
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapNote(data as Record<string, unknown>);
  },

  async updateNote(
    id: string,
    userId: string,
    patch: { title?: string; extractedText?: string; fileUrl?: string; pageCount?: number }
  ): Promise<(NoteRecord & { userId: string }) | null> {
    const row: Record<string, unknown> = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.extractedText !== undefined) row.extracted_text = patch.extractedText;
    if (patch.fileUrl !== undefined) row.file_url = patch.fileUrl;
    if (patch.pageCount !== undefined) row.page_count = patch.pageCount;
    const { data, error } = await getSupabaseClient()
      .from("notes")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapNote(data as Record<string, unknown>) : null;
  },

  async deleteNote(id: string, userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("notes")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listQuizzes(userId: string): Promise<DbQuiz[]> {
    const { data, error } = await getSupabaseClient()
      .from("quizzes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => mapQuiz(r as Record<string, unknown>));
  },

  async getQuiz(id: string, userId: string): Promise<DbQuiz | null> {
    const { data, error } = await getSupabaseClient()
      .from("quizzes")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapQuiz(data as Record<string, unknown>) : null;
  },

  async createQuiz(input: {
    userId: string;
    noteId?: string;
    title: string;
    difficulty: string;
    questions: QuizRecord["questions"];
  }): Promise<DbQuiz> {
    const { data, error } = await getSupabaseClient()
      .from("quizzes")
      .insert({
        user_id: input.userId,
        note_id: input.noteId || null,
        title: input.title,
        difficulty: input.difficulty,
        questions: input.questions,
        attempts: [],
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapQuiz(data as Record<string, unknown>);
  },

  async updateQuiz(
    id: string,
    userId: string,
    patch: { questions?: QuizRecord["questions"]; attempts?: DbQuiz["attempts"]; title?: string }
  ): Promise<DbQuiz | null> {
    const row: Record<string, unknown> = {};
    if (patch.questions !== undefined) row.questions = patch.questions;
    if (patch.attempts !== undefined) row.attempts = patch.attempts;
    if (patch.title !== undefined) row.title = patch.title;
    const { data, error } = await getSupabaseClient()
      .from("quizzes")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapQuiz(data as Record<string, unknown>) : null;
  },

  async deleteQuiz(id: string, userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("quizzes")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listFlashcardSets(userId: string): Promise<DbFlashcardSet[]> {
    const { data, error } = await getSupabaseClient()
      .from("flashcard_sets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => mapFlashcardSet(r as Record<string, unknown>));
  },

  async getFlashcardSet(id: string, userId: string): Promise<DbFlashcardSet | null> {
    const { data, error } = await getSupabaseClient()
      .from("flashcard_sets")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapFlashcardSet(data as Record<string, unknown>) : null;
  },

  async createFlashcardSet(input: {
    userId: string;
    noteId?: string;
    name: string;
    cards: FlashcardSetRecord["cards"];
  }): Promise<DbFlashcardSet> {
    const { data, error } = await getSupabaseClient()
      .from("flashcard_sets")
      .insert({
        user_id: input.userId,
        note_id: input.noteId || null,
        name: input.name,
        cards: input.cards,
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapFlashcardSet(data as Record<string, unknown>);
  },

  async updateFlashcardSet(
    id: string,
    userId: string,
    patch: { name?: string; cards?: FlashcardSetRecord["cards"] }
  ): Promise<DbFlashcardSet | null> {
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.cards !== undefined) row.cards = patch.cards;
    const { data, error } = await getSupabaseClient()
      .from("flashcard_sets")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapFlashcardSet(data as Record<string, unknown>) : null;
  },

  async deleteFlashcardSet(id: string, userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("flashcard_sets")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listMindMaps(userId: string): Promise<DbMindMap[]> {
    const { data, error } = await getSupabaseClient()
      .from("mind_maps")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => mapMindMap(r as Record<string, unknown>));
  },

  async getMindMap(id: string, userId: string): Promise<DbMindMap | null> {
    const { data, error } = await getSupabaseClient()
      .from("mind_maps")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapMindMap(data as Record<string, unknown>) : null;
  },

  async createMindMap(input: {
    userId: string;
    noteId?: string;
    title: string;
    nodes: MindMapRecord["nodes"];
  }): Promise<DbMindMap> {
    const { data, error } = await getSupabaseClient()
      .from("mind_maps")
      .insert({
        user_id: input.userId,
        note_id: input.noteId || null,
        title: input.title,
        nodes: input.nodes,
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapMindMap(data as Record<string, unknown>);
  },

  async updateMindMap(
    id: string,
    userId: string,
    patch: { nodes?: MindMapRecord["nodes"]; title?: string }
  ): Promise<DbMindMap | null> {
    const row: Record<string, unknown> = {};
    if (patch.nodes !== undefined) row.nodes = patch.nodes;
    if (patch.title !== undefined) row.title = patch.title;
    const { data, error } = await getSupabaseClient()
      .from("mind_maps")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapMindMap(data as Record<string, unknown>) : null;
  },

  async deleteMindMap(id: string, userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("mind_maps")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listPlannerTasks(userId: string): Promise<DbPlannerTask[]> {
    const { data, error } = await getSupabaseClient()
      .from("planner_tasks")
      .select("*")
      .eq("user_id", userId)
      .order("due_date", { ascending: true })
      .order("scheduled_time", { ascending: true });
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => mapPlannerTask(r as Record<string, unknown>));
  },

  async createPlannerTask(input: {
    userId: string;
    title: string;
    status: PlannerTaskRecord["status"];
    scheduledTime: string;
    dueDate: string;
  }): Promise<DbPlannerTask> {
    const { data, error } = await getSupabaseClient()
      .from("planner_tasks")
      .insert({
        user_id: input.userId,
        title: input.title,
        status: input.status,
        scheduled_time: input.scheduledTime,
        due_date: input.dueDate,
      })
      .select("*")
      .single();
    if (error) throwSupabaseError(error);
    return mapPlannerTask(data as Record<string, unknown>);
  },

  async updatePlannerTask(
    id: string,
    userId: string,
    patch: Partial<PlannerTaskRecord> & { reminderSent?: boolean }
  ): Promise<DbPlannerTask | null> {
    const row: Record<string, unknown> = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.scheduledTime !== undefined) row.scheduled_time = patch.scheduledTime;
    if (patch.dueDate !== undefined) row.due_date = patch.dueDate;
    if (patch.reminderSent !== undefined) row.reminder_sent = patch.reminderSent;
    const { data, error } = await getSupabaseClient()
      .from("planner_tasks")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapPlannerTask(data as Record<string, unknown>) : null;
  },

  async deletePlannerTask(id: string, userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("planner_tasks")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listActivities(userId: string, limit = 50): Promise<DbActivity[]> {
    const { data, error } = await getSupabaseClient()
      .from("activities")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throwSupabaseError(error);
    return (data || []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        userId: String(row.user_id),
        action: String(row.action || ""),
        subject: String(row.subject || ""),
        time: String(row.created_at || new Date().toISOString()),
      };
    });
  },

  async addActivity(userId: string, action: string, subject: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("activities")
      .insert({ user_id: userId, action, subject });
    if (error) throwSupabaseError(error);
  },

  async clearActivities(userId: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from("activities")
      .delete()
      .eq("user_id", userId);
    if (error) throwSupabaseError(error);
  },

  async listGroupsForUser(userId: string): Promise<DbGroupRow[]> {
    const { data, error } = await getSupabaseClient()
      .from("study_groups")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throwSupabaseError(error);
    return (data || [])
      .map((r) => mapGroupRow(r as Record<string, unknown>))
      .filter((g) => g.memberRoles.some((m) => m.userId === userId));
  },

  async getGroupById(id: string): Promise<DbGroupRow | null> {
    const { data, error } = await getSupabaseClient()
      .from("study_groups")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapGroupRow(data as Record<string, unknown>) : null;
  },

  async getGroupByInviteCode(code: string): Promise<DbGroupRow | null> {
    const { data, error } = await getSupabaseClient()
      .from("study_groups")
      .select("*")
      .eq("invite_code", code.trim().toUpperCase())
      .maybeSingle();
    if (error) throwSupabaseError(error);
    return data ? mapGroupRow(data as Record<string, unknown>) : null;
  },

  async createGroup(input: {
    name: string;
    description: string;
    createdBy: string;
    creatorName: string;
  }): Promise<DbGroupRow> {
    const now = new Date().toISOString();
    const baseInsert = {
      name: input.name,
      description: input.description,
      invite_code: crypto.randomBytes(4).toString("hex").toUpperCase(),
      created_by: input.createdBy,
      member_roles: [{ userId: input.createdBy, role: "admin", joinedAt: now }],
      messages: [],
      announcements: [],
      files: [],
      tasks: [],
      planner_items: [],
      quiz_scores: [],
      activities: [
        {
          action: "Created group",
          subject: input.name,
          userName: input.creatorName,
          createdAt: now,
        },
      ],
    };

    const client = getSupabaseClient();
    const fullAttempt = await client
      .from("study_groups")
      .insert({
        ...baseInsert,
        live_session: createDefaultLiveSession(),
        presence: [],
        challenges: [],
      })
      .select("*")
      .single();

    if (!fullAttempt.error && fullAttempt.data) {
      return mapGroupRow(fullAttempt.data as Record<string, unknown>);
    }

    if (
      fullAttempt.error &&
      (fullAttempt.error.code === "42703" || fullAttempt.error.code === "PGRST204")
    ) {
      const legacyAttempt = await client
        .from("study_groups")
        .insert(baseInsert)
        .select("*")
        .single();
      if (legacyAttempt.error) throwSupabaseError(legacyAttempt.error);
      return mapGroupRow(legacyAttempt.data as Record<string, unknown>);
    }

    if (fullAttempt.error) throwSupabaseError(fullAttempt.error);
    throw new SupabaseAppError(500, "Failed to create study group.");
  },

  async updateGroup(id: string, patch: Partial<DbGroupRow>): Promise<DbGroupRow | null> {
    const client = getSupabaseClient();
    const row: Record<string, unknown> = {};
    if (patch.memberRoles !== undefined) row.member_roles = patch.memberRoles;
    if (patch.messages !== undefined) row.messages = patch.messages;
    if (patch.announcements !== undefined) row.announcements = patch.announcements;
    if (patch.files !== undefined) row.files = patch.files;
    if (patch.tasks !== undefined) row.tasks = patch.tasks;
    if (patch.plannerItems !== undefined) row.planner_items = patch.plannerItems;
    if (patch.quizScores !== undefined) row.quiz_scores = patch.quizScores;
    if (patch.activities !== undefined) row.activities = patch.activities;
    if (patch.liveSession !== undefined) row.live_session = patch.liveSession;
    if (patch.presence !== undefined) row.presence = patch.presence;
    if (patch.challenges !== undefined) row.challenges = patch.challenges;

    const { data, error } = await client
      .from("study_groups")
      .update(row)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error) {
      return data ? mapGroupRow(data as Record<string, unknown>) : null;
    }

    if (error.code === "42703" || error.code === "PGRST204") {
      // Fall back to planner_items envelope when new JSONB columns haven't been migrated yet
      const current = await this.getGroupById(id);
      if (!current) return null;
      const fallbackRow: Record<string, unknown> = { ...row };
      delete fallbackRow.live_session;
      delete fallbackRow.presence;
      delete fallbackRow.challenges;
      const envelope: GroupPlannerEnvelope = {
        __studyweb_room_state_v1__: true,
        items: patch.plannerItems ?? current.plannerItems,
        liveSession: patch.liveSession ?? current.liveSession,
        presence: patch.presence ?? current.presence,
        challenges: patch.challenges ?? current.challenges,
      };
      fallbackRow.planner_items = [envelope];
      const retry = await client
        .from("study_groups")
        .update(fallbackRow)
        .eq("id", id)
        .select("*")
        .maybeSingle();
      if (retry.error) throwSupabaseError(retry.error);
      return retry.data ? mapGroupRow(retry.data as Record<string, unknown>) : null;
    }

    throwSupabaseError(error);
  },

  async deleteGroup(id: string): Promise<void> {
    const { error } = await getSupabaseClient().from("study_groups").delete().eq("id", id);
    if (error) throwSupabaseError(error);
  },
};
