export const FREE_AI_DAILY_LIMIT = 5;
export const FREE_VOICE_DAILY_LIMIT = 2;

export const PRO_PLAN_INR_MONTHLY = 299;
export const PRO_PLAN_INR_ANNUAL = 2499;
export const SQUAD_PLAN_INR_MONTHLY = 599;
export const SQUAD_PLAN_INR_ANNUAL = 4999;

export type PlanTier = "free" | "pro";
export type QuotaKind = "ai" | "voice";
export type BillingCadence = "monthly" | "annual";
export type UpiRequestStatus = "pending_verification" | "verified" | "rejected";

export type UpiUpgradeRequest = {
  id: string;
  utr: string;
  planId: "pro" | "squad";
  planLabel: string;
  billingCycle: BillingCadence;
  amountInr: number;
  status: UpiRequestStatus;
  idempotencyKey?: string;
  note?: string;
  submittedAt: string;
};

export type DailyUsageCounters = {
  dateKey: string;
  aiUsed: number;
  voiceUsed: number;
};

export type PlanUsageSummary = {
  tier: PlanTier;
  baseTier: PlanTier;
  demoTestTier: PlanTier | null;
  dateKey: string;
  limits: {
    aiDaily: number;
    voiceDaily: number;
  };
  used: {
    ai: number;
    voice: number;
  };
  remaining: {
    ai: number | null;
    voice: number | null;
  };
  bonusAiCredits: number;
  bonusVoiceCredits: number;
  upiRequests: UpiUpgradeRequest[];
  pendingUpgrade: boolean;
  demoModeAvailable?: boolean;
};

export function sanitizeBonusCredits(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

export function getUsageDateKey(offsetMinutes?: number, now = new Date()): string {
  if (typeof offsetMinutes === "number" && Number.isFinite(offsetMinutes)) {
    const shifted = new Date(now.getTime() - offsetMinutes * 60_000);
    return shifted.toISOString().slice(0, 10);
  }
  return now.toISOString().slice(0, 10);
}

export function getPlanAmountInr(
  planId: "pro" | "squad",
  cycle: BillingCadence
): number {
  if (planId === "squad") {
    return cycle === "annual" ? SQUAD_PLAN_INR_ANNUAL : SQUAD_PLAN_INR_MONTHLY;
  }
  return cycle === "annual" ? PRO_PLAN_INR_ANNUAL : PRO_PLAN_INR_MONTHLY;
}

export function sanitizeUpiRequests(raw: unknown): UpiUpgradeRequest[] {
  if (!Array.isArray(raw)) return [];
  const results: UpiUpgradeRequest[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
    const utr = typeof obj.utr === "string" && obj.utr.trim() ? obj.utr.trim() : "";
    if (!id || !utr) continue;
    const status: UpiRequestStatus =
      obj.status === "verified" || obj.status === "approved"
        ? "verified"
        : obj.status === "rejected"
          ? "rejected"
          : "pending_verification";
    const billingCycle: BillingCadence =
      obj.billingCycle === "annual" ? "annual" : "monthly";
    const planId: "pro" | "squad" = obj.planId === "squad" ? "squad" : "pro";
    const amountNum = Number(obj.amountInr);
    results.push({
      id,
      utr,
      planId,
      planLabel:
        typeof obj.planLabel === "string" && obj.planLabel.trim()
          ? obj.planLabel.trim().slice(0, 60)
          : planId === "squad"
            ? "Study Squad"
            : "Pro Student",
      billingCycle,
      amountInr:
        Number.isFinite(amountNum) && amountNum > 0
          ? Math.round(amountNum)
          : getPlanAmountInr(planId, billingCycle),
      status,
      ...(typeof obj.idempotencyKey === "string" && obj.idempotencyKey.trim()
        ? { idempotencyKey: obj.idempotencyKey.trim().slice(0, 96) }
        : {}),
      ...(typeof obj.note === "string" && obj.note.trim()
        ? { note: obj.note.trim().slice(0, 140) }
        : {}),
      submittedAt:
        typeof obj.submittedAt === "string" && obj.submittedAt.trim()
          ? obj.submittedAt.trim()
          : new Date().toISOString(),
    });
    if (results.length >= 12) break;
  }
  return results;
}

export function resolveEffectivePlanState(
  preferences: Record<string, unknown> | undefined | null,
  nowDateKey = getUsageDateKey()
): PlanUsageSummary {
  const prefs = preferences && typeof preferences === "object" ? preferences : {};
  const baseTier: PlanTier = prefs.plan === "pro" ? "pro" : "free";
  const demoTestTier: PlanTier | null =
    prefs.demoTestTier === "pro" || prefs.demoTestTier === "free"
      ? prefs.demoTestTier
      : null;
  const tier: PlanTier = demoTestTier ?? baseTier;

  const rawCounters =
    prefs._usageCounters && typeof prefs._usageCounters === "object"
      ? (prefs._usageCounters as Record<string, unknown>)
      : {};
  const sameDay = rawCounters.dateKey === nowDateKey;
  const aiUsed =
    sameDay && typeof rawCounters.aiUsed === "number" && Number.isFinite(rawCounters.aiUsed)
      ? Math.max(0, Math.floor(rawCounters.aiUsed))
      : 0;
  const voiceUsed =
    sameDay && typeof rawCounters.voiceUsed === "number" && Number.isFinite(rawCounters.voiceUsed)
      ? Math.max(0, Math.floor(rawCounters.voiceUsed))
      : 0;

  const bonusAiCredits = sanitizeBonusCredits(prefs._bonusAiCredits);
  const bonusVoiceCredits = sanitizeBonusCredits(prefs._bonusVoiceCredits);

  const upiRequests = sanitizeUpiRequests(prefs._upiRequests);
  const pendingUpgrade =
    baseTier === "pro"
      ? false
      : upiRequests.some((item) => item.status === "pending_verification");

  return {
    tier,
    baseTier,
    demoTestTier,
    dateKey: nowDateKey,
    limits: {
      aiDaily: FREE_AI_DAILY_LIMIT,
      voiceDaily: FREE_VOICE_DAILY_LIMIT,
    },
    used: {
      ai: aiUsed,
      voice: voiceUsed,
    },
    remaining: {
      ai:
        tier === "pro"
          ? null
          : Math.max(0, FREE_AI_DAILY_LIMIT - aiUsed) + bonusAiCredits,
      voice:
        tier === "pro"
          ? null
          : Math.max(0, FREE_VOICE_DAILY_LIMIT - voiceUsed) + bonusVoiceCredits,
    },
    bonusAiCredits,
    bonusVoiceCredits,
    upiRequests,
    pendingUpgrade,
  };
}

export function checkQuotaAllowance(
  summary: PlanUsageSummary,
  kind: QuotaKind
): {
  allowed: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
  message?: string;
} {
  const used = kind === "voice" ? summary.used.voice : summary.used.ai;
  if (summary.tier === "pro") {
    return {
      allowed: true,
      used,
      limit: null,
      remaining: null,
    };
  }
  const limit = kind === "voice" ? FREE_VOICE_DAILY_LIMIT : FREE_AI_DAILY_LIMIT;
  const bonus =
    kind === "voice" ? summary.bonusVoiceCredits : summary.bonusAiCredits;
  const remaining = Math.max(0, limit - used) + Math.max(0, bonus);
  if (remaining > 0) {
    return { allowed: true, used, limit, remaining };
  }
  const message =
    kind === "voice"
      ? `Free daily limit reached (${FREE_VOICE_DAILY_LIMIT} Voice Tutor sessions/day). Upgrade to Pro or enable Demo Pro Preview in Settings > Plan & Usage.`
      : `Free daily limit reached (${FREE_AI_DAILY_LIMIT} AI generations/day). Upgrade to Pro or enable Demo Pro Preview in Settings > Plan & Usage.`;
  return {
    allowed: false,
    used,
    limit,
    remaining: 0,
    message,
  };
}

export function consumeQuotaCounter(
  preferences: Record<string, unknown> | undefined | null,
  kind: QuotaKind,
  dateKey = getUsageDateKey()
): {
  nextPreferences: Record<string, unknown>;
  summary: PlanUsageSummary;
} {
  const currentPrefs =
    preferences && typeof preferences === "object" ? { ...preferences } : {};
  const before = resolveEffectivePlanState(currentPrefs, dateKey);

  let nextAiUsed = before.used.ai;
  let nextVoiceUsed = before.used.voice;
  let nextBonusAi = before.bonusAiCredits;
  let nextBonusVoice = before.bonusVoiceCredits;

  if (kind === "ai") {
    if (before.tier === "pro" || before.used.ai < FREE_AI_DAILY_LIMIT) {
      nextAiUsed = before.used.ai + 1;
    } else if (nextBonusAi > 0) {
      nextBonusAi = Math.max(0, nextBonusAi - 1);
    }
  } else {
    if (before.tier === "pro" || before.used.voice < FREE_VOICE_DAILY_LIMIT) {
      nextVoiceUsed = before.used.voice + 1;
    } else if (nextBonusVoice > 0) {
      nextBonusVoice = Math.max(0, nextBonusVoice - 1);
    }
  }

  const nextCounters: DailyUsageCounters = {
    dateKey,
    aiUsed: nextAiUsed,
    voiceUsed: nextVoiceUsed,
  };
  const nextPreferences: Record<string, unknown> = {
    ...currentPrefs,
    _usageCounters: nextCounters,
    _bonusAiCredits: nextBonusAi,
    _bonusVoiceCredits: nextBonusVoice,
  };
  return {
    nextPreferences,
    summary: resolveEffectivePlanState(nextPreferences, dateKey),
  };
}

export function validateUpiUtr(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = (raw || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) {
    return {
      valid: false,
      cleaned: "",
      error: "Enter your 12-digit UPI UTR / transaction reference number.",
    };
  }
  if (!/^[A-Z0-9-]{8,30}$/.test(cleaned) || (cleaned.match(/\d/g) || []).length < 4) {
    return {
      valid: false,
      cleaned,
      error:
        "UTR must be 8–30 alphanumeric characters containing at least 4 digits (found on your GPay, PhonePe, or Paytm receipt).",
    };
  }
  return { valid: true, cleaned };
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  note: string;
}): string {
  const pa = params.upiId.trim();
  const pn = (params.payeeName || "StudyWeb").trim().slice(0, 48);
  const am = Math.max(1, Math.round(params.amountInr)).toFixed(2);
  const tn = (params.note || "StudyWeb Pro").trim().slice(0, 60);
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${am}&cu=INR&tn=${encodeURIComponent(tn)}`;
}
