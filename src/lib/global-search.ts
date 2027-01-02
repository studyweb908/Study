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
  if (!text) return "";
  const idx = text.toLowerCase().indexOf(queryLower);
  if (idx === -1) {
    const head = text.slice(0, maxLen * 2).replace(/\s+/g, " ").trim();
    return head.slice(0, maxLen);
  }
  const rawStart = Math.max(0, idx - 60);
  const rawEnd = Math.min(text.length, idx + queryLower.length + maxLen);
  const clean = text.slice(rawStart, rawEnd).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const cleanIdx = clean.toLowerCase().indexOf(queryLower);
  const start = cleanIdx === -1 ? 0 : Math.max(0, cleanIdx - 45);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = rawStart > 0 || start > 0 ? "…" : "";
  const suffix = rawEnd < text.length || end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

function scoreField(text: string, queryLower: string, weight: number): number {
  if (!text || text.length < queryLower.length) return 0;
  const lower = text.toLowerCase();
  if (lower === queryLower) return weight * 3;
  if (lower.startsWith(queryLower)) return weight * 2;
  if (lower.includes(queryLower)) return weight;
  return 0;
}

type PendingHit = Omit<GlobalSearchHit, "snippet"> & {
  rawSnippet: string;
  prebuiltSnippet?: string;
};

export function searchAcrossWorkspaces(
  details: WorkspaceDetailPayload[],
  rawQuery: string,
  options?: { limit?: number; includeArchived?: boolean }
): GlobalSearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  const limit = Math.max(1, Math.min(60, options?.limit ?? 30));
  if (q.length < 2) return [];

  const pending: PendingHit[] = [];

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
      pending.push({
        id: `ws-${ws.id}`,
        kind: "workspace",
        workspaceId: ws.id,
        workspaceName: ws.name,
        title: ws.name,
        subtitle: ws.subject || ws.topic || "Study Workspace",
        rawSnippet: ws.description || `${ws.subject} ${ws.topic}`,
        href: `/workspace/${ws.id}`,
        score: wsScore,
      });
    }

    // 2. Materials, Rich Notes, and their Highlights
    for (const note of detail.notes) {
      const tagsJoined = note.tags.length > 0 ? note.tags.join(" ") : "";
      const noteScore =
        scoreField(note.title, q, 12) +
        (tagsJoined ? scoreField(tagsJoined, q, 7) : 0) +
        scoreField(note.content, q, 4);
      if (noteScore > 0) {
        pending.push({
          id: `note-${note.id}`,
          kind: "material",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: note.title,
          subtitle: `${ws.name} · ${note.isRichNote ? "Note" : note.fileType}`,
          rawSnippet: note.content || (note.tags.length > 0 ? note.tags.join(", ") : ""),
          href: `/workspace/${ws.id}?tab=overview&material=${encodeURIComponent(note.id)}`,
          score: noteScore,
        });
      }

      for (const hl of note.highlights || []) {
        const hlScore = scoreField(hl.quote, q, 11) + scoreField(hl.note, q, 10);
        if (hlScore > 0) {
          pending.push({
            id: `hl-${note.id}-${hl.id}`,
            kind: "highlight",
            workspaceId: ws.id,
            workspaceName: ws.name,
            title: hl.note ? hl.note : `Highlight in ${note.title}`,
            subtitle: `${ws.name} · ${note.title}`,
            rawSnippet: `"${hl.quote}" ${hl.note}`,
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
        pending.push({
          id: `deck-${deck.id}`,
          kind: "flashcard",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: deck.name,
          subtitle: `${ws.name} · Deck (${deck.cards.length} cards)`,
          rawSnippet: "",
          prebuiltSnippet: deck.cards[0]
            ? `${deck.cards[0].question} — ${deck.cards[0].answer}`
            : "",
          href: `/workspace/${ws.id}?tab=flashcards&item=${encodeURIComponent(deck.id)}`,
          score: deckScore,
        });
      }
      for (const card of deck.cards) {
        const cardScore = scoreField(card.question, q, 11) + scoreField(card.answer, q, 8);
        if (cardScore > 0) {
          pending.push({
            id: `card-${deck.id}-${card.id}`,
            kind: "flashcard",
            workspaceId: ws.id,
            workspaceName: ws.name,
            title: card.question,
            subtitle: `${ws.name} · ${deck.name}`,
            rawSnippet: card.answer,
            href: `/workspace/${ws.id}?tab=flashcards&item=${encodeURIComponent(deck.id)}`,
            score: cardScore,
          });
        }
      }
    }

    // 4. Summaries
    for (const summary of detail.summaries) {
      const kpJoined = summary.keyPoints.length > 0 ? summary.keyPoints.join(" ") : "";
      const sumScore =
        scoreField(summary.title, q, 10) +
        (kpJoined ? scoreField(kpJoined, q, 6) : 0) +
        scoreField(summary.content, q, 4);
      if (sumScore > 0) {
        pending.push({
          id: `sum-${summary.id}`,
          kind: "summary",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: summary.title,
          subtitle: `${ws.name} · ${summary.format}`,
          rawSnippet: summary.content,
          href: `/workspace/${ws.id}?tab=summaries&item=${encodeURIComponent(summary.id)}`,
          score: sumScore,
        });
      }
    }

    // 5. Quizzes & questions
    for (const quiz of detail.quizzes) {
      const promptText =
        quiz.questions.length > 0
          ? quiz.questions.map((qq) => qq.prompt).join(" ")
          : "";
      const quizScore = scoreField(quiz.title, q, 10) + scoreField(promptText, q, 6);
      if (quizScore > 0) {
        pending.push({
          id: `quiz-${quiz.id}`,
          kind: "quiz",
          workspaceId: ws.id,
          workspaceName: ws.name,
          title: quiz.title,
          subtitle: `${ws.name} · ${quiz.questions.length} Qs (${quiz.difficulty})`,
          rawSnippet: promptText || quiz.title,
          href: `/workspace/${ws.id}?tab=quizzes&item=${encodeURIComponent(quiz.id)}`,
          score: quizScore,
        });
      }
    }
  }

  pending.sort((a, b) => b.score - a.score);
  const top = pending.slice(0, limit);
  const results: GlobalSearchHit[] = new Array(top.length);
  for (let i = 0; i < top.length; i++) {
    const item = top[i];
    results[i] = {
      id: item.id,
      kind: item.kind,
      workspaceId: item.workspaceId,
      workspaceName: item.workspaceName,
      title: item.title,
      subtitle: item.subtitle,
      snippet: item.prebuiltSnippet !== undefined
        ? item.prebuiltSnippet
        : excerptAround(item.rawSnippet, q),
      href: item.href,
      score: item.score,
    };
  }
  return results;
}
