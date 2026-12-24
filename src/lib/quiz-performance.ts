export type QuizPerformanceTier = "mastery" | "strong" | "progressing" | "needs_review";

export type QuizResultEntry = {
  correct?: boolean;
  points?: number;
};

export type QuizPerformanceSummary = {
  score: number;
  totalQuestions: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  tier: QuizPerformanceTier;
  badge: string;
  headline: string;
  subtitle: string;
  showConfetti: boolean;
  ringColor: string;
  accentBg: string;
  accentText: string;
};

export function evaluateQuizPerformance(
  rawScore: number,
  results: QuizResultEntry[]
): QuizPerformanceSummary {
  const totalQuestions = Math.max(0, results.length);
  const score = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 0;

  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;

  for (const item of results) {
    const pts = typeof item.points === "number" ? item.points : item.correct ? 100 : 0;
    if (item.correct || pts >= 100) {
      correctCount += 1;
    } else if (pts > 0) {
      partialCount += 1;
    } else {
      incorrectCount += 1;
    }
  }

  if (score >= 90) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "mastery",
      badge: "Outstanding Mastery",
      headline: "You crushed this quiz!",
      subtitle:
        "You have a strong command of these workspace materials. Review your answers or try a tougher round.",
      showConfetti: true,
      ringColor: "#10b981",
      accentBg: "bg-emerald-500/15",
      accentText: "text-emerald-300",
    };
  }

  if (score >= 70) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "strong",
      badge: "Strong Performance",
      headline: "Great job on this run!",
      subtitle:
        "You nailed most of the key concepts. Check the missed explanations below to lock in 100%.",
      showConfetti: true,
      ringColor: "#6366f1",
      accentBg: "bg-indigo-500/15",
      accentText: "text-indigo-300",
    };
  }

  if (score >= 50) {
    return {
      score,
      totalQuestions,
      correctCount,
      partialCount,
      incorrectCount,
      tier: "progressing",
      badge: "Solid Progress",
      headline: "Good momentum — keep going!",
      subtitle:
        "Review the detailed explanations for the questions you missed, then retake the quiz to raise your score.",
      showConfetti: false,
      ringColor: "#f59e0b",
      accentBg: "bg-amber-500/15",
      accentText: "text-amber-300",
    };
  }

  return {
    score,
    totalQuestions,
    correctCount,
    partialCount,
    incorrectCount,
    tier: "needs_review",
    badge: "Review & Retry",
    headline: "Great practice — let's build mastery!",
    subtitle:
      "Every attempt reveals what to focus on next. Walk through the answer explanations and retake when ready.",
    showConfetti: false,
    ringColor: "#f43f5e",
    accentBg: "bg-rose-500/15",
    accentText: "text-rose-300",
  };
}

export type QuizSharePayload = {
  title: string;
  text: string;
  url: string;
  clipboardText: string;
  mailtoHref: string;
  whatsappHref: string;
  xHref: string;
  linkedinHref: string;
};

export type QuizShareOptions = {
  includeName: boolean;
  includeQuizTitle: boolean;
  includeDate: boolean;
};

export type ScopedQuizShareData = {
  score: number;
  correctCount: number;
  totalQuestions: number;
  partialCount?: number;
  badge: string;
  tier: QuizPerformanceTier;
  quizTitle?: string;
  userName?: string;
  dateLabel?: string;
  isoDate?: string;
};

export function formatPerformanceShareDate(dateInput?: string | Date | null): string {
  const date = dateInput instanceof Date ? dateInput : dateInput ? new Date(dateInput) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return safe.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function buildScopedQuizShareData(
  input: {
    score: number;
    correctCount: number;
    totalQuestions: number;
    partialCount?: number;
    badge?: string;
    tier?: QuizPerformanceTier;
    quizTitle?: string;
    userName?: string;
    takenAt?: string | Date | null;
  },
  options: QuizShareOptions = {
    includeName: true,
    includeQuizTitle: true,
    includeDate: true,
  }
): ScopedQuizShareData {
  const safeScore = Number.isFinite(input.score)
    ? Math.max(0, Math.min(100, Math.round(input.score)))
    : 0;
  const safeTotal = Number.isFinite(input.totalQuestions)
    ? Math.max(0, Math.round(input.totalQuestions))
    : 0;
  const safeCorrect = Number.isFinite(input.correctCount)
    ? Math.max(
        0,
        safeTotal > 0 ? Math.min(safeTotal, Math.round(input.correctCount)) : Math.round(input.correctCount)
      )
    : 0;
  const safePartial =
    typeof input.partialCount === "number" && Number.isFinite(input.partialCount)
      ? Math.max(0, Math.round(input.partialCount))
      : undefined;

  const fallbackEval = evaluateQuizPerformance(safeScore, []);
  const tier: QuizPerformanceTier = input.tier || fallbackEval.tier;
  const badge = (input.badge || fallbackEval.badge).trim().slice(0, 48);

  const rawDate =
    input.takenAt instanceof Date
      ? input.takenAt
      : input.takenAt
        ? new Date(input.takenAt)
        : new Date();
  const validDate = Number.isNaN(rawDate.getTime()) ? new Date() : rawDate;

  const cleanTitle = options.includeQuizTitle
    ? (input.quizTitle || "").trim().slice(0, 120) || "Quiz Challenge"
    : "Quiz Challenge";
  const cleanName = options.includeName
    ? (input.userName || "").trim().slice(0, 64) || "Learner"
    : undefined;
  const dateLabel = options.includeDate ? formatPerformanceShareDate(validDate) : undefined;

  return {
    score: safeScore,
    correctCount: safeCorrect,
    totalQuestions: safeTotal,
    ...(safePartial ? { partialCount: safePartial } : {}),
    badge,
    tier,
    quizTitle: cleanTitle,
    ...(cleanName ? { userName: cleanName } : {}),
    ...(dateLabel ? { dateLabel, isoDate: validDate.toISOString().slice(0, 10) } : {}),
  };
}

function toBase64Url(jsonText: string): string {
  const bytes = new TextEncoder().encode(jsonText);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string | null {
  try {
    const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeQuizShareToken(data: ScopedQuizShareData): string {
  // Explicitly pick ONLY allowed performance fields so no study materials can ever leak
  const compact: Record<string, unknown> = {
    s: Math.max(0, Math.min(100, Math.round(data.score))),
    c: Math.max(0, Math.round(data.correctCount)),
    t: Math.max(0, Math.round(data.totalQuestions)),
    b: (data.badge || "").slice(0, 48),
    r: data.tier,
  };
  if (data.partialCount && data.partialCount > 0) compact.p = Math.round(data.partialCount);
  if (data.quizTitle) compact.q = data.quizTitle.slice(0, 120);
  if (data.userName) compact.n = data.userName.slice(0, 64);
  if (data.dateLabel) compact.d = data.dateLabel.slice(0, 32);
  if (data.isoDate) compact.i = data.isoDate.slice(0, 16);
  return toBase64Url(JSON.stringify(compact));
}

const VALID_TIERS = new Set<QuizPerformanceTier>([
  "mastery",
  "strong",
  "progressing",
  "needs_review",
]);

export function decodeQuizShareToken(token: string): ScopedQuizShareData | null {
  if (!token || typeof token !== "string" || token.length > 2000) return null;
  const jsonText = fromBase64Url(token.trim());
  if (!jsonText) return null;
  try {
    const raw = JSON.parse(jsonText) as Record<string, unknown>;
    if (!raw || typeof raw !== "object") return null;
    const score = typeof raw.s === "number" && Number.isFinite(raw.s)
      ? Math.max(0, Math.min(100, Math.round(raw.s)))
      : null;
    if (score === null) return null;
    const totalQuestions = typeof raw.t === "number" && Number.isFinite(raw.t)
      ? Math.max(0, Math.round(raw.t))
      : 0;
    const correctCount = typeof raw.c === "number" && Number.isFinite(raw.c)
      ? Math.max(0, totalQuestions > 0 ? Math.min(totalQuestions, Math.round(raw.c)) : Math.round(raw.c))
      : 0;
    const partialCount = typeof raw.p === "number" && Number.isFinite(raw.p) && raw.p > 0
      ? Math.round(raw.p)
      : undefined;
    const fallback = evaluateQuizPerformance(score, []);
    const tier: QuizPerformanceTier =
      typeof raw.r === "string" && VALID_TIERS.has(raw.r as QuizPerformanceTier)
        ? (raw.r as QuizPerformanceTier)
        : fallback.tier;
    const badge = typeof raw.b === "string" && raw.b.trim() ? raw.b.trim().slice(0, 48) : fallback.badge;
    const quizTitle = typeof raw.q === "string" && raw.q.trim() ? raw.q.trim().slice(0, 120) : undefined;
    const userName = typeof raw.n === "string" && raw.n.trim() ? raw.n.trim().slice(0, 64) : undefined;
    const dateLabel = typeof raw.d === "string" && raw.d.trim() ? raw.d.trim().slice(0, 32) : undefined;
    const isoDate = typeof raw.i === "string" && raw.i.trim() ? raw.i.trim().slice(0, 16) : undefined;

    return {
      score,
      correctCount,
      totalQuestions,
      ...(partialCount ? { partialCount } : {}),
      badge,
      tier,
      ...(quizTitle ? { quizTitle } : {}),
      ...(userName ? { userName } : {}),
      ...(dateLabel ? { dateLabel } : {}),
      ...(isoDate ? { isoDate } : {}),
    };
  } catch {
    return null;
  }
}

export function buildQuizSharePageUrl(origin: string, data: ScopedQuizShareData): string {
  const cleanOrigin = (origin || "").replace(/\/+$/, "");
  const token = encodeQuizShareToken(data);
  return cleanOrigin ? `${cleanOrigin}/share?d=${encodeURIComponent(token)}` : `/share?d=${encodeURIComponent(token)}`;
}

export function buildQuizShareSummary(input: {
  quizTitle: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  badge?: string;
  shareUrl?: string;
  userName?: string;
  dateLabel?: string;
}): QuizSharePayload {
  const cleanTitle = input.quizTitle.trim() || "StudyWeb Quiz";
  const safeScore = Number.isFinite(input.score)
    ? Math.max(0, Math.min(100, Math.round(input.score)))
    : 0;
  const safeTotal = Number.isFinite(input.totalQuestions)
    ? Math.max(0, Math.round(input.totalQuestions))
    : 0;
  const safeCorrect = Number.isFinite(input.correctCount)
    ? Math.max(0, safeTotal > 0 ? Math.min(safeTotal, Math.round(input.correctCount)) : Math.round(input.correctCount))
    : 0;
  const badgeText = input.badge?.trim() || "Completed";
  const url = (input.shareUrl || "").trim();
  const bylineParts = [input.userName?.trim(), input.dateLabel?.trim()].filter(Boolean);
  const byline = bylineParts.length > 0 ? ` — ${bylineParts.join(" · ")}` : "";

  const title = `${cleanTitle} — ${safeScore}% on StudyWeb`;
  const countSegment = safeTotal > 0 ? ` (${safeCorrect}/${safeTotal} correct)` : "";
  const text = `I scored ${safeScore}%${countSegment} · ${badgeText} on "${cleanTitle}" in StudyWeb!${byline}`;
  const clipboardText = url ? `${text}\n${url}` : text;

  const mailtoHref = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(clipboardText)}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(clipboardText)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}${
    url ? `&url=${encodeURIComponent(url)}` : ""
  }`;
  const linkedinHref = url
    ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
    : `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

  return {
    title,
    text,
    url,
    clipboardText,
    mailtoHref,
    whatsappHref,
    xHref,
    linkedinHref,
  };
}

export type QuizAttemptRecord = {
  score: number;
  takenAt: string;
};

export type QuizAttemptHistoryEntry = {
  attemptNumber: number;
  score: number;
  takenAt: string;
  isBest: boolean;
  isLatest: boolean;
};

export type QuizAttemptStats = {
  attemptCount: number;
  bestScore: number | null;
  lastScore: number | null;
  latestTakenAt: string | null;
  history: QuizAttemptHistoryEntry[];
};

export function summarizeQuizAttempts(
  attempts?: QuizAttemptRecord[] | null
): QuizAttemptStats {
  if (!attempts || attempts.length === 0) {
    return {
      attemptCount: 0,
      bestScore: null,
      lastScore: null,
      latestTakenAt: null,
      history: [],
    };
  }

  const normalized = attempts
    .filter((item) => item && typeof item.score === "number" && Number.isFinite(item.score))
    .map((item, idx) => ({
      attemptNumber: idx + 1,
      score: Math.max(0, Math.min(100, Math.round(item.score))),
      takenAt: typeof item.takenAt === "string" ? item.takenAt : "",
    }));

  if (normalized.length === 0) {
    return {
      attemptCount: 0,
      bestScore: null,
      lastScore: null,
      latestTakenAt: null,
      history: [],
    };
  }

  const bestScore = Math.max(...normalized.map((item) => item.score));
  const latest = normalized[normalized.length - 1];

  const history: QuizAttemptHistoryEntry[] = [...normalized]
    .reverse()
    .map((item, idx) => ({
      attemptNumber: item.attemptNumber,
      score: item.score,
      takenAt: item.takenAt,
      isBest: item.score === bestScore,
      isLatest: idx === 0,
    }));

  return {
    attemptCount: normalized.length,
    bestScore,
    lastScore: latest.score,
    latestTakenAt: latest.takenAt || null,
    history,
  };
}

export type CircularRingMilestone = {
  threshold: number;
  label: string;
  angleDeg: number;
  x: number;
  y: number;
  unlocked: boolean;
};

/**
 * Computes milestone marker positions along a circular SVG gauge rotated -90deg
 * (starting at 12 o'clock and progressing clockwise), inspired by Shots 1004712196.
 */
export function computeCircularRingMilestones(
  progressPercent: number,
  thresholds: readonly number[] = [50, 75, 90],
  radius = 72,
  center = 90
): CircularRingMilestone[] {
  const clamped = Number.isFinite(progressPercent)
    ? Math.max(0, Math.min(100, progressPercent))
    : 0;

  return thresholds
    .filter((t) => Number.isFinite(t) && t > 0 && t <= 100)
    .map((threshold) => {
      const angleDeg = -90 + (threshold / 100) * 360;
      const rad = (angleDeg * Math.PI) / 180;
      return {
        threshold,
        label: `${threshold}%`,
        angleDeg,
        x: Number((center + radius * Math.cos(rad)).toFixed(2)),
        y: Number((center + radius * Math.sin(rad)).toFixed(2)),
        unlocked: clamped >= threshold,
      };
    });
}


