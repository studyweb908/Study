export type GroupPresenceStatus = "online" | "studying" | "in_quiz" | "break";

export type GroupRoomPresenceEntry = {
  userId: string;
  userName: string;
  avatar?: string;
  status: GroupPresenceStatus;
  lastSeenAt: string;
};

export type GroupLiveSessionMode = "focus" | "break";
export type GroupLiveSessionStatus = "idle" | "running" | "paused";

export type GroupLiveSession = {
  mode: GroupLiveSessionMode;
  status: GroupLiveSessionStatus;
  durationMinutes: number;
  startedAt: string | null;
  targetEndMs: number | null;
  remainingSecondsOnPause: number | null;
  startedByUserId: string | null;
  startedByName: string | null;
  participantIds: string[];
};

export type GroupChallengeQuestion = {
  id: string;
  type: string;
  prompt: string;
  options?: string[];
  matchPairs?: { left: string; right: string }[];
  answer?: string;
  explanation?: string;
};

export type GroupChallengeSubmission = {
  userId: string;
  userName: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  submittedAt: string;
};

export type GroupQuizChallenge = {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  sourceQuizId?: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  closesAt?: string;
  questions: GroupChallengeQuestion[];
  submissions: GroupChallengeSubmission[];
};

export const PRESENCE_TTL_MS = 90_000;
export const DEFAULT_GROUP_FOCUS_MINUTES = 25;
export const DEFAULT_GROUP_BREAK_MINUTES = 5;

export function createDefaultLiveSession(): GroupLiveSession {
  return {
    mode: "focus",
    status: "idle",
    durationMinutes: DEFAULT_GROUP_FOCUS_MINUTES,
    startedAt: null,
    targetEndMs: null,
    remainingSecondsOnPause: null,
    startedByUserId: null,
    startedByName: null,
    participantIds: [],
  };
}

export function normalizeGroupLiveSession(raw: unknown): GroupLiveSession {
  const base = createDefaultLiveSession();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<GroupLiveSession>;
  const mode: GroupLiveSessionMode = r.mode === "break" ? "break" : "focus";
  const status: GroupLiveSessionStatus =
    r.status === "running" || r.status === "paused" ? r.status : "idle";
  const durationMinutes =
    typeof r.durationMinutes === "number" &&
    Number.isFinite(r.durationMinutes) &&
    r.durationMinutes >= 5 &&
    r.durationMinutes <= 120
      ? Math.round(r.durationMinutes)
      : mode === "break"
        ? DEFAULT_GROUP_BREAK_MINUTES
        : DEFAULT_GROUP_FOCUS_MINUTES;
  const targetEndMs =
    typeof r.targetEndMs === "number" && Number.isFinite(r.targetEndMs)
      ? r.targetEndMs
      : null;
  const remainingSecondsOnPause =
    typeof r.remainingSecondsOnPause === "number" &&
    Number.isFinite(r.remainingSecondsOnPause)
      ? Math.max(0, Math.round(r.remainingSecondsOnPause))
      : null;
  const participantIds = Array.isArray(r.participantIds)
    ? [...new Set(r.participantIds.map((x) => String(x || "").trim()).filter(Boolean))]
    : [];

  return {
    mode,
    status,
    durationMinutes,
    startedAt: typeof r.startedAt === "string" ? r.startedAt : null,
    targetEndMs,
    remainingSecondsOnPause,
    startedByUserId: typeof r.startedByUserId === "string" ? r.startedByUserId : null,
    startedByName: typeof r.startedByName === "string" ? r.startedByName : null,
    participantIds,
  };
}

export function computeLiveSessionRemainingSeconds(
  session: GroupLiveSession,
  nowMs = Date.now()
): number {
  if (session.status === "running" && session.targetEndMs !== null) {
    return Math.max(0, Math.ceil((session.targetEndMs - nowMs) / 1000));
  }
  if (
    session.status === "paused" &&
    typeof session.remainingSecondsOnPause === "number"
  ) {
    return Math.max(0, session.remainingSecondsOnPause);
  }
  return session.durationMinutes * 60;
}

export type GroupSessionAction =
  | "start"
  | "pause"
  | "resume"
  | "reset"
  | "switch_mode"
  | "join"
  | "leave";

export function applyLiveSessionAction(
  current: GroupLiveSession,
  input: {
    action: GroupSessionAction;
    userId: string;
    userName: string;
    mode?: GroupLiveSessionMode;
    durationMinutes?: number;
    nowMs?: number;
  }
): GroupLiveSession {
  const nowMs = input.nowMs ?? Date.now();
  const base = normalizeGroupLiveSession(current);
  const clampedDuration =
    typeof input.durationMinutes === "number" && Number.isFinite(input.durationMinutes)
      ? Math.min(90, Math.max(5, Math.round(input.durationMinutes)))
      : base.durationMinutes;

  const ensureJoined = (ids: string[]) =>
    ids.includes(input.userId) ? ids : [...ids, input.userId];

  if (input.action === "start") {
    const mode: GroupLiveSessionMode = input.mode || base.mode;
    const mins =
      typeof input.durationMinutes === "number"
        ? Math.min(90, Math.max(5, Math.round(input.durationMinutes)))
        : mode === "break"
          ? DEFAULT_GROUP_BREAK_MINUTES
          : base.mode === mode
            ? clampedDuration
            : DEFAULT_GROUP_FOCUS_MINUTES;
    return {
      mode,
      status: "running",
      durationMinutes: mins,
      startedAt: new Date(nowMs).toISOString(),
      targetEndMs: nowMs + mins * 60 * 1000,
      remainingSecondsOnPause: null,
      startedByUserId: input.userId,
      startedByName: input.userName,
      participantIds: [input.userId],
    };
  }

  if (input.action === "pause") {
    if (base.status !== "running") return base;
    const remaining = computeLiveSessionRemainingSeconds(base, nowMs);
    if (remaining <= 0) {
      return {
        ...base,
        status: "idle",
        startedAt: null,
        targetEndMs: null,
        remainingSecondsOnPause: null,
      };
    }
    return {
      ...base,
      status: "paused",
      targetEndMs: null,
      remainingSecondsOnPause: remaining,
    };
  }

  if (input.action === "resume") {
    const remaining = computeLiveSessionRemainingSeconds(base, nowMs);
    if (remaining <= 0) {
      return applyLiveSessionAction(base, { ...input, action: "start" });
    }
    return {
      ...base,
      status: "running",
      startedAt: base.startedAt || new Date(nowMs).toISOString(),
      targetEndMs: nowMs + remaining * 1000,
      remainingSecondsOnPause: null,
      participantIds: ensureJoined(base.participantIds),
    };
  }

  if (input.action === "switch_mode") {
    const nextMode: GroupLiveSessionMode =
      input.mode || (base.mode === "focus" ? "break" : "focus");
    const mins =
      typeof input.durationMinutes === "number"
        ? Math.min(90, Math.max(5, Math.round(input.durationMinutes)))
        : nextMode === "break"
          ? DEFAULT_GROUP_BREAK_MINUTES
          : DEFAULT_GROUP_FOCUS_MINUTES;
    return {
      mode: nextMode,
      status: "idle",
      durationMinutes: mins,
      startedAt: null,
      targetEndMs: null,
      remainingSecondsOnPause: null,
      startedByUserId: base.startedByUserId,
      startedByName: base.startedByName,
      participantIds: base.participantIds,
    };
  }

  if (input.action === "reset") {
    return {
      ...base,
      status: "idle",
      startedAt: null,
      targetEndMs: null,
      remainingSecondsOnPause: null,
      participantIds: [],
    };
  }

  if (input.action === "join") {
    return {
      ...base,
      participantIds: ensureJoined(base.participantIds),
    };
  }

  if (input.action === "leave") {
    return {
      ...base,
      participantIds: base.participantIds.filter((id) => id !== input.userId),
    };
  }

  return base;
}

const VALID_PRESENCE_STATUSES = new Set<GroupPresenceStatus>([
  "online",
  "studying",
  "in_quiz",
  "break",
]);

export function prunePresenceList(
  entries: GroupRoomPresenceEntry[] | undefined | null,
  nowMs = Date.now(),
  ttlMs = PRESENCE_TTL_MS
): GroupRoomPresenceEntry[] {
  if (!Array.isArray(entries)) return [];
  const byUser = new Map<string, GroupRoomPresenceEntry>();
  for (const raw of entries) {
    if (!raw || !raw.userId) continue;
    const seenMs = new Date(raw.lastSeenAt || "").getTime();
    if (!Number.isFinite(seenMs) || nowMs - seenMs > ttlMs) continue;
    const existing = byUser.get(raw.userId);
    if (!existing || new Date(existing.lastSeenAt).getTime() < seenMs) {
      byUser.set(raw.userId, {
        userId: String(raw.userId),
        userName: String(raw.userName || "Student"),
        avatar: raw.avatar ? String(raw.avatar) : undefined,
        status: VALID_PRESENCE_STATUSES.has(raw.status) ? raw.status : "online",
        lastSeenAt: raw.lastSeenAt,
      });
    }
  }
  const priority: Record<GroupPresenceStatus, number> = {
    in_quiz: 0,
    studying: 1,
    break: 2,
    online: 3,
  };
  return Array.from(byUser.values()).sort((a, b) => {
    const diff = priority[a.status] - priority[b.status];
    if (diff !== 0) return diff;
    return new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime();
  });
}

export function upsertPresenceEntry(
  entries: GroupRoomPresenceEntry[] | undefined | null,
  input: {
    userId: string;
    userName: string;
    avatar?: string;
    status?: GroupPresenceStatus;
    action?: "heartbeat" | "leave";
    nowMs?: number;
  }
): GroupRoomPresenceEntry[] {
  const nowMs = input.nowMs ?? Date.now();
  const pruned = prunePresenceList(entries, nowMs).filter(
    (e) => e.userId !== input.userId
  );
  if (input.action === "leave") {
    return pruned;
  }
  const nextEntry: GroupRoomPresenceEntry = {
    userId: input.userId,
    userName: input.userName || "Student",
    avatar: input.avatar,
    status:
      input.status && VALID_PRESENCE_STATUSES.has(input.status)
        ? input.status
        : "online",
    lastSeenAt: new Date(nowMs).toISOString(),
  };
  return prunePresenceList([nextEntry, ...pruned], nowMs);
}

/**
 * Ranks challenge submissions deterministically:
 * highest score first, then fastest completion duration, then earlier timestamp.
 */
export function rankChallengeSubmissions(
  submissions: GroupChallengeSubmission[] | undefined | null
): GroupChallengeSubmission[] {
  if (!Array.isArray(submissions)) return [];
  return [...submissions].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const durA = Number.isFinite(a.durationSeconds) ? a.durationSeconds : Number.MAX_SAFE_INTEGER;
    const durB = Number.isFinite(b.durationSeconds) ? b.durationSeconds : Number.MAX_SAFE_INTEGER;
    if (durA !== durB) return durA - durB;
    return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
  });
}

/**
 * Strips server answer keys and explanations before sending an unsubmitted
 * challenge to a player client so solutions cannot be inspected in network JSON.
 */
export function stripChallengeAnswerKeys(
  challenge: GroupQuizChallenge
): GroupQuizChallenge {
  return {
    ...challenge,
    questions: challenge.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      ...(q.options ? { options: q.options } : {}),
      ...(q.matchPairs ? { matchPairs: q.matchPairs } : {}),
    })),
    submissions: rankChallengeSubmissions(challenge.submissions),
  };
}

/**
 * Truthfully determines if a group has recent or live study activity.
 */
export function computeGroupIsActive(
  input: {
    updatedAt?: string;
    tasks?: { status: string }[];
    messages?: { createdAt: string }[];
    presence?: GroupRoomPresenceEntry[];
    liveSession?: GroupLiveSession;
    challenges?: GroupQuizChallenge[];
  },
  nowMs = Date.now()
): boolean {
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const since = nowMs - weekMs;

  if (prunePresenceList(input.presence, nowMs).length > 0) return true;
  if (input.liveSession?.status === "running") return true;
  if (
    Array.isArray(input.challenges) &&
    input.challenges.some(
      (c) => new Date(c.createdAt).getTime() >= since
    )
  ) {
    return true;
  }
  if (Array.isArray(input.tasks) && input.tasks.some((t) => t.status !== "Done")) {
    return true;
  }
  if (
    Array.isArray(input.messages) &&
    input.messages.some((m) => new Date(m.createdAt).getTime() >= since)
  ) {
    return true;
  }
  if (input.updatedAt && new Date(input.updatedAt).getTime() >= since) {
    return true;
  }
  return false;
}

export function getQuickChallengeTemplates(): {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  questions: Omit<GroupChallengeQuestion, "id">[];
}[] {
  return [
    {
      id: "active-recall-sprint",
      title: "Study Science & Active Recall Sprint",
      difficulty: "Easy",
      questions: [
        {
          type: "mcq",
          prompt: "Which study method produces stronger long-term retention than passive re-reading?",
          options: [
            "Highlighted copying",
            "Active recall testing",
            "Massed cramming before midnight",
            "Rewriting headings verbatim",
          ],
          answer: "Active recall testing",
          explanation:
            "Retrieving information from memory strengthens neural pathways far more effectively than passive recognition.",
        },
        {
          type: "true_false",
          prompt: "Spacing review sessions over multiple days reduces total study time needed for the same recall accuracy.",
          options: ["True", "False"],
          answer: "True",
          explanation:
            "The spacing effect improves consolidation between sessions so fewer total repetitions are needed.",
        },
        {
          type: "mcq",
          prompt: "Why does interleaving different problem types during practice improve exam performance?",
          options: [
            "It eliminates the need to learn formulas",
            "It forces you to discriminate which strategy applies",
            "It prevents short-term fatigue",
            "It reduces the number of questions solved",
          ],
          answer: "It forces you to discriminate which strategy applies",
          explanation:
            "Blocked practice hides strategy selection; interleaving trains both identification and execution.",
        },
      ],
    },
    {
      id: "scientific-reasoning",
      title: "Scientific Reasoning & Data Literacy",
      difficulty: "Medium",
      questions: [
        {
          type: "mcq",
          prompt: "In a controlled experiment, why is random assignment of participants critical?",
          options: [
            "It guarantees a larger sample size",
            "It balances confounding variables across groups",
            "It eliminates all measurement error",
            "It removes the need for a control group",
          ],
          answer: "It balances confounding variables across groups",
          explanation:
            "Random assignment distributes known and unknown confounders evenly so differences can be attributed to the treatment.",
        },
        {
          type: "true_false",
          prompt: "A statistically significant p-value alone proves that an observed effect is practically large.",
          options: ["True", "False"],
          answer: "False",
          explanation:
            "Large samples can make tiny, practically trivial effects statistically significant; effect size measures magnitude.",
        },
        {
          type: "fill_blank",
          prompt: "When two variables move together without a proven causal mechanism, this is called ________.",
          answer: "correlation",
          explanation: "Correlation indicates statistical association, not causation on its own.",
        },
      ],
    },
  ];
}
