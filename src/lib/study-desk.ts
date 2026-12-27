import type {
  WorkspaceMaterialHighlight,
  WorkspaceNoteRecord,
} from "@/lib/workspace-types";

export type StudyDeskSectionCard = {
  index: number;
  heading: string;
  body: string;
};

export type WeakHighlightEntry = {
  noteId: string;
  noteTitle: string;
  highlight: WorkspaceMaterialHighlight;
};

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function buildTimestampSnippet(totalSeconds: number, prefix?: string): string {
  const clock = formatDurationClock(totalSeconds);
  const cleanPrefix = (prefix || "").trim();
  return cleanPrefix ? `\n- **[${clock}]** ${cleanPrefix} ` : `\n- **[${clock}]** `;
}

/**
 * Splits extracted `.pptx` (`---` slide delimiters), `.docx`, or long text materials
 * into clean navigable reader cards so students can read section-by-section side-by-side
 * with their notes and pull quotes directly into Markdown or Weak Review highlights.
 */
export function parseSlideOrSectionCards(
  content: string,
  fileType?: string
): StudyDeskSectionCard[] {
  const trimmed = (content || "").trim();
  if (!trimmed) return [];

  const isPresentation = (fileType || "").toUpperCase() === "PPTX" || trimmed.includes("\n\n---\n\n");
  if (isPresentation && trimmed.includes("\n---\n") || trimmed.includes("\n\n---\n\n")) {
    const rawSlides = trimmed
      .split(/\n{1,2}---+\n{1,2}/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawSlides.length > 0) {
      return rawSlides.map((chunk, idx) => {
        const lines = chunk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const firstLine = lines[0] || `Slide ${idx + 1}`;
        const heading =
          firstLine.length <= 90
            ? firstLine.replace(/^#+\s*/, "")
            : `Slide ${idx + 1}`;
        const body =
          firstLine.length <= 90 && lines.length > 1
            ? lines.slice(1).join("\n")
            : chunk;
        return {
          index: idx + 1,
          heading: heading.startsWith("Slide ") ? heading : `Slide ${idx + 1} · ${heading}`,
          body: body.trim(),
        };
      });
    }
  }

  // Try splitting on Markdown headings first
  const headingParts = trimmed.split(/(?=^#{1,3}\s+.+$)/m).map((p) => p.trim()).filter(Boolean);
  if (headingParts.length > 1) {
    return headingParts.map((part, idx) => {
      const nl = part.indexOf("\n");
      const rawHead = nl >= 0 ? part.slice(0, nl) : part;
      const body = nl >= 0 ? part.slice(nl + 1).trim() : "";
      return {
        index: idx + 1,
        heading: rawHead.replace(/^#+\s*/, "").slice(0, 96) || `Section ${idx + 1}`,
        body: body || rawHead.replace(/^#+\s*/, ""),
      };
    });
  }

  // Chunk paragraphs smoothly (~900 chars per card) for DOCX/long text
  const paragraphs = trimmed.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const cards: StudyDeskSectionCard[] = [];
  let bucket: string[] = [];
  let bucketChars = 0;

  const flush = () => {
    if (bucket.length === 0) return;
    const text = bucket.join("\n\n");
    const firstSentence = text.split(/(?<=[.!?])\s+|\n/)[0] || "";
    const heading =
      firstSentence.length > 6 && firstSentence.length <= 72
        ? firstSentence
        : `Section ${cards.length + 1}`;
    cards.push({
      index: cards.length + 1,
      heading,
      body: text,
    });
    bucket = [];
    bucketChars = 0;
  };

  for (const para of paragraphs) {
    if (bucket.length > 0 && bucketChars + para.length > 900) {
      flush();
    }
    bucket.push(para);
    bucketChars += para.length;
  }
  flush();
  return cards;
}

export function buildLectureNoteMarkdown(params: {
  title: string;
  transcript: string;
  overview?: string;
  structuredNotes?: string;
  keyTerms?: { term: string; meaning: string }[];
  weakCheckpoints?: string[];
  durationSeconds?: number;
}): string {
  const lines: string[] = [];
  lines.push(`# ${params.title.trim() || "Recorded Lecture Notes"}`);
  if (typeof params.durationSeconds === "number" && params.durationSeconds > 0) {
    lines.push(`_Duration: ${formatDurationClock(params.durationSeconds)}_`);
  }
  if (params.overview?.trim()) {
    lines.push("", "## Lecture Overview", params.overview.trim());
  }
  if (params.structuredNotes?.trim()) {
    lines.push("", "## Structured Study Notes", params.structuredNotes.trim());
  }
  if (params.keyTerms && params.keyTerms.length > 0) {
    lines.push("", "## Key Exam Terms");
    for (const item of params.keyTerms) {
      if (item.term?.trim() && item.meaning?.trim()) {
        lines.push(`- **${item.term.trim()}**: ${item.meaning.trim()}`);
      }
    }
  }
  if (params.weakCheckpoints && params.weakCheckpoints.length > 0) {
    lines.push("", "## Self-Test Checkpoints (Review Before Exam)");
    for (const cp of params.weakCheckpoints) {
      if (cp?.trim()) lines.push(`- [ ] ${cp.trim()}`);
    }
  }
  if (params.transcript?.trim()) {
    lines.push("", "## Transcript", params.transcript.trim());
  }
  return lines.join("\n").trim();
}

export function collectWeakHighlights(
  notes: WorkspaceNoteRecord[]
): WeakHighlightEntry[] {
  const out: WeakHighlightEntry[] = [];
  for (const note of notes) {
    for (const hl of note.highlights || []) {
      if (hl.needsReview) {
        out.push({
          noteId: note.id,
          noteTitle: note.title,
          highlight: hl,
        });
      }
    }
  }
  return out.sort((a, b) =>
    (b.highlight.createdAt || "").localeCompare(a.highlight.createdAt || "")
  );
}

export function buildWeakHighlightDrillContext(
  workspaceName: string,
  entries: WeakHighlightEntry[]
): string {
  const lines = entries.slice(0, 15).map((entry, idx) => {
    const ts = entry.highlight.timestampLabel ? ` [${entry.highlight.timestampLabel}]` : "";
    const noteText = entry.highlight.note ? ` — Student note: ${entry.highlight.note}` : "";
    return `${idx + 1}. (${entry.noteTitle}${ts}): "${entry.highlight.quote}"${noteText}`;
  });
  return `Workspace "${workspaceName}" — Flagged Weak Concepts & Highlights to Drill:\n${lines.join("\n")}`;
}
