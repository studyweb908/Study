import type {
  WorkspaceHighlightColor,
  WorkspaceMaterialHighlight,
} from "@/lib/workspace-types";

const VALID_HIGHLIGHT_COLORS = new Set<WorkspaceHighlightColor>([
  "amber",
  "blue",
  "emerald",
  "violet",
]);

export function sanitizeHighlightColor(value: unknown): WorkspaceHighlightColor {
  if (typeof value === "string" && VALID_HIGHLIGHT_COLORS.has(value as WorkspaceHighlightColor)) {
    return value as WorkspaceHighlightColor;
  }
  return "amber";
}

export function sanitizeHighlights(raw: unknown): WorkspaceMaterialHighlight[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: WorkspaceMaterialHighlight[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const quote = typeof obj.quote === "string" ? obj.quote.replace(/\s+/g, " ").trim().slice(0, 600) : "";
    if (!quote) continue;
    const rawId = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 80) : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : `hl-${out.length + 1}-${Date.now()}`;
    seenIds.add(id);
    const note = typeof obj.note === "string" ? obj.note.trim().slice(0, 1000) : "";
    const needsReview = Boolean(obj.needsReview);
    const timestampLabel =
      typeof obj.timestampLabel === "string" && obj.timestampLabel.trim()
        ? obj.timestampLabel.trim().slice(0, 24)
        : undefined;
    const createdAt =
      typeof obj.createdAt === "string" && obj.createdAt.trim()
        ? obj.createdAt
        : new Date().toISOString();
    out.push({
      id,
      quote,
      color: sanitizeHighlightColor(obj.color),
      note,
      ...(needsReview ? { needsReview: true } : {}),
      ...(timestampLabel ? { timestampLabel } : {}),
      createdAt,
    });
    if (out.length >= 100) break;
  }
  return out;
}

export function upsertHighlight(
  existing: WorkspaceMaterialHighlight[],
  next: WorkspaceMaterialHighlight
): WorkspaceMaterialHighlight[] {
  const cleanNext = sanitizeHighlights([next])[0];
  if (!cleanNext) return existing;
  const idx = existing.findIndex((h) => h.id === cleanNext.id);
  if (idx >= 0) {
    const copy = [...existing];
    copy[idx] = cleanNext;
    return copy;
  }
  return [cleanNext, ...existing].slice(0, 100);
}

export function removeHighlight(
  existing: WorkspaceMaterialHighlight[],
  highlightId: string
): WorkspaceMaterialHighlight[] {
  return existing.filter((h) => h.id !== highlightId);
}

export type HighlightedTextSegment = {
  text: string;
  highlight?: WorkspaceMaterialHighlight;
};

/**
 * Splits material content into plain and highlighted segments using case-insensitive substring matching,
 * choosing the earliest non-overlapping highlight at each pass.
 */
export function splitTextWithHighlights(
  content: string,
  highlights: WorkspaceMaterialHighlight[]
): HighlightedTextSegment[] {
  if (!content) return [];
  if (!highlights || highlights.length === 0) {
    return [{ text: content }];
  }

  const lower = content.toLowerCase();
  const spans: { start: number; end: number; highlight: WorkspaceMaterialHighlight }[] = [];

  for (const h of highlights) {
    const needle = h.quote.trim().toLowerCase();
    if (needle.length < 2) continue;
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      const overlaps = spans.some((s) => idx < s.end && end > s.start);
      if (!overlaps) {
        spans.push({ start: idx, end, highlight: h });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  if (spans.length === 0) {
    return [{ text: content }];
  }

  spans.sort((a, b) => a.start - b.start);
  const segments: HighlightedTextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: content.slice(cursor, span.start) });
    }
    segments.push({
      text: content.slice(span.start, span.end),
      highlight: span.highlight,
    });
    cursor = span.end;
  }

  if (cursor < content.length) {
    segments.push({ text: content.slice(cursor) });
  }

  return segments;
}

export function formatHighlightsForAi(
  materialTitle: string,
  highlights: WorkspaceMaterialHighlight[]
): string {
  if (!highlights.length) return "";
  const lines = highlights.map((h, idx) =>
    h.note
      ? `${idx + 1}. "${h.quote}"\n   Student note: ${h.note}`
      : `${idx + 1}. "${h.quote}"`
  );
  return `Highlighted excerpts from "${materialTitle}":\n${lines.join("\n")}`;
}
