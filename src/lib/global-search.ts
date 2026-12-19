import type { WorkspaceDetailPayload } from "@/lib/workspace-types";

export type GlobalSearchHitKind =
  | "workspace"
  | "material"
  | "highlight"
  | "flashcard"
  | "summary"
  | "quiz";

export type GlobalSearchHit = {
  id: string;
  kind: GlobalSearchHitKind;
  workspaceId: string;
  workspaceName: string;
  title: string;
  subtitle: string;
  snippet: string;
  href: string;
  score: number;
};

function excerptAround(text: string, queryLower: string, maxLen = 140): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const idx = clean.toLowerCase().indexOf(queryLower);
  if (idx === -1) return clean.slice(0, maxLen);
  const start = Math.max(0, idx - 45);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

function scoreField(text: string, queryLower: string, weight: number): number {
  const lower = text.toLowerCase();
  if (!lower) return 0;
  if (lower === queryLower) return weight * 3;
  if (lower.startsWith(queryLower)) return weight * 2;
  if (lower.includes(queryLower)) return weight;
  return 0;
}

export function searchAcrossWorkspaces(
  details: WorkspaceDetailPayload[],
  rawQuery: string,
  options?: { limit?: number; includeArchived?: boolean }
): GlobalSearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  const limit = Math.max(1, Math.min(60, options?.limit ?? 30));
  if (q.length < 2) return [];

  const hits: GlobalSearchHit[] = [];

  for (const detail of details) {
    const ws = detail.workspace;
    if (!options?.includeArchived && ws.archived) continue;

    // 1. Workspace title / subject / topic
    const wsScore =
      scoreField(ws.name, q, 10) +
      scoreField(ws.subject, q, 7) +
      scoreField(ws.topic, q, 6) +
      scoreField(ws.description, q, 3);
    if (wsScore > 0) {
      hits.push({
        id: `ws-${ws.id}`,
        kind: "workspace",
        workspaceId: ws.id,
        workspaceName: ws.name,
        title: ws.name,
        subtitle: ws.subject || ws.topic || "Study Workspace",
        snippet: excerptAround(ws.description || `${ws.subject} ${ws.topic}`, q),
        href: `/workspace/${ws.id}`,
        score: wsScore,
      });
    }

    // 2. Materials, Rich Notes, and their Highlights
    for (const note of detail.notes) {
      const noteScore =
        scoreField(note.title, q, 12) +
        scoreField(note.tags.join(" "), q, 7) +
        scoreField(note.content, q, 4);
      if (noteScore > 0) {
        hits.push({
          id: `note-${note.id}`,
          kind: "material",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: note.title,
          subtitle: `${ws.name} · ${note.isRichNote ? "Note" : note.fileType}`,
          snippet: excerptAround(note.content || note.tags.join(", "), q),
          href: `/workspace/${ws.id}?tab=overview&material=${encodeURIComponent(note.id)}`,
          score: noteScore,
        });
      }

      for (const hl of note.highlights || []) {
        const hlScore = scoreField(hl.quote, q, 11) + scoreField(hl.note, q, 10);
        if (hlScore > 0) {
          hits.push({
            id: `hl-${note.id}-${hl.id}`,
            kind: "highlight",
            workspaceId: ws.id,
            workspaceName: ws.name,
            title: hl.note ? hl.note : `Highlight in ${note.title}`,
            subtitle: `${ws.name} · ${note.title}`,
            snippet: excerptAround(`"${hl.quote}" ${hl.note}`, q),
            href: `/workspace/${ws.id}?tab=overview&material=${encodeURIComponent(note.id)}`,
            score: hlScore,
          });
        }
      }
    }

    // 3. Flashcards (both deck names and individual card fronts/backs)
    for (const deck of detail.flashcardDecks) {
      const deckScore = scoreField(deck.name, q, 10) + scoreField(deck.subject, q, 6);
      if (deckScore > 0) {
        hits.push({
          id: `deck-${deck.id}`,
          kind: "flashcard",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: deck.name,
          subtitle: `${ws.name} · Deck (${deck.cards.length} cards)`,
          snippet: deck.cards[0] ? `${deck.cards[0].question} — ${deck.cards[0].answer}` : "",
          href: `/workspace/${ws.id}?tab=flashcards&item=${encodeURIComponent(deck.id)}`,
          score: deckScore,
        });
      }
      for (const card of deck.cards) {
        const cardScore = scoreField(card.question, q, 11) + scoreField(card.answer, q, 8);
        if (cardScore > 0) {
          hits.push({
            id: `card-${deck.id}-${card.id}`,
            kind: "flashcard",
            workspaceId: ws.id,
            workspaceName: ws.name,
            title: card.question,
            subtitle: `${ws.name} · ${deck.name}`,
            snippet: excerptAround(card.answer, q),
            href: `/workspace/${ws.id}?tab=flashcards&item=${encodeURIComponent(deck.id)}`,
            score: cardScore,
          });
        }
      }
    }

    // 4. Summaries
    for (const summary of detail.summaries) {
      const sumScore =
        scoreField(summary.title, q, 10) +
        scoreField(summary.keyPoints.join(" "), q, 6) +
        scoreField(summary.content, q, 4);
      if (sumScore > 0) {
        hits.push({
          id: `sum-${summary.id}`,
          kind: "summary",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: summary.title,
          subtitle: `${ws.name} · ${summary.format}`,
          snippet: excerptAround(summary.content, q),
          href: `/workspace/${ws.id}?tab=summaries&item=${encodeURIComponent(summary.id)}`,
          score: sumScore,
        });
      }
    }

    // 5. Quizzes & questions
    for (const quiz of detail.quizzes) {
      const promptText = quiz.questions.map((qq) => qq.prompt).join(" ");
      const quizScore = scoreField(quiz.title, q, 10) + scoreField(promptText, q, 6);
      if (quizScore > 0) {
        hits.push({
          id: `quiz-${quiz.id}`,
          kind: "quiz",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: quiz.title,
          subtitle: `${ws.name} · ${quiz.questions.length} Qs (${quiz.difficulty})`,
          snippet: excerptAround(promptText || quiz.title, q),
          href: `/workspace/${ws.id}?tab=quizzes&item=${encodeURIComponent(quiz.id)}`,
          score: quizScore,
        });
      }
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
