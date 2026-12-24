export type SavedAiSummaryItem = {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  definitions: { term: string; meaning: string }[];
  examTips: string[];
  formatLabel: string;
  workspaceId?: string;
  workspaceName?: string;
  createdAt: string;
};

export const SUMMARISER_HISTORY_STORAGE_PREFIX = "studyweb_ai_summaries_v1";
export const MAX_SAVED_AI_SUMMARIES = 50;

export function getSummariserStorageKey(userId?: string | null): string {
  const clean = (userId || "").trim() || "default";
  return `${SUMMARISER_HISTORY_STORAGE_PREFIX}:${clean}`;
}

export function sanitizeSavedAiSummaryItem(
  raw: unknown
): SavedAiSummaryItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim().slice(0, 160)
      : "";
  const summary =
    typeof obj.summary === "string" ? obj.summary.trim().slice(0, 40000) : "";
  if (!id || (!title && !summary)) return null;

  const keyPoints = Array.isArray(obj.keyPoints)
    ? obj.keyPoints.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 30)
    : [];
  const definitions = Array.isArray(obj.definitions)
    ? obj.definitions
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
        .map((d) => ({
          term: String(d.term || "").trim(),
          meaning: String(d.meaning || "").trim(),
        }))
        .filter((d) => d.term && d.meaning)
        .slice(0, 20)
    : [];
  const examTips = Array.isArray(obj.examTips)
    ? obj.examTips.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 15)
    : [];

  return {
    id,
    title: title || "AI Study Summary",
    summary,
    keyPoints,
    definitions,
    examTips,
    formatLabel:
      typeof obj.formatLabel === "string" && obj.formatLabel.trim()
        ? obj.formatLabel.trim().slice(0, 48)
        : "AI Summary",
    ...(typeof obj.workspaceId === "string" && obj.workspaceId.trim()
      ? { workspaceId: obj.workspaceId.trim() }
      : {}),
    ...(typeof obj.workspaceName === "string" && obj.workspaceName.trim()
      ? { workspaceName: obj.workspaceName.trim().slice(0, 100) }
      : {}),
    createdAt:
      typeof obj.createdAt === "string" && obj.createdAt.trim()
        ? obj.createdAt.trim()
        : new Date().toISOString(),
  };
}

export function parseSavedAiSummaries(rawJson: string | null | undefined): SavedAiSummaryItem[] {
  if (!rawJson || typeof rawJson !== "string") return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: SavedAiSummaryItem[] = [];
    for (const entry of parsed) {
      const clean = sanitizeSavedAiSummaryItem(entry);
      if (clean && !seen.has(clean.id)) {
        seen.add(clean.id);
        items.push(clean);
      }
    }
    return items.slice(0, MAX_SAVED_AI_SUMMARIES);
  } catch {
    return [];
  }
}

export function upsertSavedAiSummary(
  list: SavedAiSummaryItem[],
  item: SavedAiSummaryItem
): SavedAiSummaryItem[] {
  const clean = sanitizeSavedAiSummaryItem(item);
  if (!clean) return list;
  const filtered = list.filter((existing) => existing.id !== clean.id);
  return [clean, ...filtered].slice(0, MAX_SAVED_AI_SUMMARIES);
}

export function removeSavedAiSummary(
  list: SavedAiSummaryItem[],
  id: string
): SavedAiSummaryItem[] {
  return list.filter((item) => item.id !== id);
}

export function filterSavedAiSummaries(
  list: SavedAiSummaryItem[],
  query: string
): SavedAiSummaryItem[] {
  const q = (query || "").trim().toLowerCase();
  if (!q) return list;
  return list.filter((item) => {
    const haystack = [
      item.title,
      item.summary,
      item.workspaceName || "",
      item.formatLabel,
      ...item.keyPoints,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function readLocalAiSummaries(userId?: string | null): SavedAiSummaryItem[] {
  if (typeof window === "undefined") return [];
  try {
    return parseSavedAiSummaries(window.localStorage.getItem(getSummariserStorageKey(userId)));
  } catch {
    return [];
  }
}

export function writeLocalAiSummaries(
  userId: string | null | undefined,
  items: SavedAiSummaryItem[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getSummariserStorageKey(userId),
      JSON.stringify(items.slice(0, MAX_SAVED_AI_SUMMARIES))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}
