import type { WorkspaceDetailPayload } from "@/lib/workspace-types";

export type WorkspaceExportOptions = {
  includeNotes: boolean;
  includeSummaries: boolean;
  includeQuizzes: boolean;
  includeFlashcards: boolean;
  includeMindMaps: boolean;
  includePlanner: boolean;
};

export const DEFAULT_EXPORT_OPTIONS: WorkspaceExportOptions = {
  includeNotes: true,
  includeSummaries: true,
  includeQuizzes: true,
  includeFlashcards: true,
  includeMindMaps: true,
  includePlanner: true,
};

export function sanitizeExportFilename(name: string, ext: string): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "studyweb_workspace";
  return `${base}_study_pack.${ext}`;
}

export function buildWorkspaceReadmeMarkdown(data: WorkspaceDetailPayload): string {
  const lines: string[] = [
    `# ${data.workspace.name} — StudyWeb Export Pack`,
    "",
    `- **Subject:** ${data.workspace.subject || "General Study"}`,
    `- **Mastery Progress:** ${data.progress.overallProgress}%`,
    `- **Exported At:** ${new Date().toISOString()}`,
    "",
    "## Included Contents",
    "",
    `- **Materials & Notes:** ${data.notes.length}`,
    `- **AI Summaries:** ${data.summaries.length}`,
    `- **Practice Quizzes:** ${data.quizzes.length}`,
    `- **Flashcard Decks:** ${data.flashcardDecks.length}`,
    `- **Mind Maps:** ${data.mindMaps.length}`,
    `- **Planner Tasks:** ${data.plannerTasks.length}`,
    "",
    "## Files in This Archive",
    "",
    "- `STUDY_GUIDE.md` — Printable, human-readable study guide combining your analysis, notes, summaries, quizzes, flashcards, and plan.",
    "- `workspace.json` — Workspace metadata & analysis snapshot (re-importable in StudyWeb).",
    "- `notes.json`, `summaries.json`, `quizzes.json`, `flashcards.json`, `mindmaps.json`, `planner.json` — Structured data files.",
    "",
  ];
  return lines.join("\n");
}

export function buildWorkspaceStudyGuideMarkdown(
  data: WorkspaceDetailPayload,
  options: WorkspaceExportOptions = DEFAULT_EXPORT_OPTIONS
): string {
  const lines: string[] = [
    `# ${data.workspace.name}`,
    "",
    `> Subject: ${data.workspace.subject || "General Study"} · Progress: ${data.progress.overallProgress}%`,
    "",
  ];

  if (data.workspace.description) {
    lines.push(data.workspace.description, "");
  }

  if (data.workspace.analysis) {
    const a = data.workspace.analysis;
    lines.push("## Material Analysis", "");
    lines.push(a.overview, "");
    if (a.keyTopics.length) {
      lines.push("### Core Topics");
      a.keyTopics.forEach((t) => lines.push(`- ${t}`));
      lines.push("");
    }
    if (a.recommendedFocus.length) {
      lines.push("### Recommended Study Focus");
      a.recommendedFocus.forEach((f) => lines.push(`- ${f}`));
      lines.push("");
    }
  }

  if (options.includeNotes && data.notes.length > 0) {
    lines.push("## Materials & Notes", "");
    for (const note of data.notes) {
      lines.push(`### ${note.title} (${note.fileType})`, "");
      lines.push((note.content || "").trim() || "_No text content recorded._", "");
    }
  }

  if (options.includeSummaries && data.summaries.length > 0) {
    lines.push("## AI Summaries", "");
    for (const s of data.summaries) {
      lines.push(`### ${s.title} — ${s.format}`, "");
      lines.push(s.content, "");
      if (s.keyPoints.length) {
        lines.push("**Key Points:**");
        s.keyPoints.forEach((kp) => lines.push(`- ${kp}`));
        lines.push("");
      }
      if (s.examTips.length) {
        lines.push("**Exam Tips:**");
        s.examTips.forEach((tip) => lines.push(`- ${tip}`));
        lines.push("");
      }
    }
  }

  if (options.includeQuizzes && data.quizzes.length > 0) {
    lines.push("## Practice Quizzes", "");
    for (const quiz of data.quizzes) {
      lines.push(`### ${quiz.title} (${quiz.difficulty})`, "");
      quiz.questions.forEach((q, idx) => {
        lines.push(`${idx + 1}. **${q.prompt}**`);
        if (q.options?.length) {
          q.options.forEach((opt) => lines.push(`   - ${opt}`));
        }
        lines.push(`   - *Answer:* ${q.answer}`);
        if (q.explanation) {
          lines.push(`   - *Explanation:* ${q.explanation}`);
        }
      });
      lines.push("");
    }
  }

  if (options.includeFlashcards && data.flashcardDecks.length > 0) {
    lines.push("## Active Recall Flashcards", "");
    for (const deck of data.flashcardDecks) {
      lines.push(`### ${deck.name} (${deck.cards.length} cards)`, "");
      deck.cards.forEach((c, idx) => {
        lines.push(`${idx + 1}. **Q:** ${c.question}`);
        lines.push(`   **A:** ${c.answer}`);
      });
      lines.push("");
    }
  }

  if (options.includeMindMaps && data.mindMaps.length > 0) {
    lines.push("## Concept Mind Maps", "");
    for (const mm of data.mindMaps) {
      lines.push(`### ${mm.title}`, "");
      mm.nodes.forEach((node) => {
        const prefix = node.parentId ? "  -" : "-";
        lines.push(`${prefix} **${node.label}**${node.detail ? `: ${node.detail}` : ""}`);
      });
      lines.push("");
    }
  }

  if (options.includePlanner && data.plannerTasks.length > 0) {
    lines.push("## Study Planner", "");
    for (const task of data.plannerTasks) {
      const box = task.status === "Completed" ? "[x]" : "[ ]";
      lines.push(
        `- ${box} **${task.title}** (${task.priority}${task.dueDate ? ` · Due ${task.dueDate}` : ""})`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function buildFilteredWorkspaceJson(
  data: WorkspaceDetailPayload,
  options: WorkspaceExportOptions = DEFAULT_EXPORT_OPTIONS
) {
  return {
    exportedAt: new Date().toISOString(),
    formatVersion: 2,
    workspace: data.workspace,
    analysis: data.workspace.analysis ?? null,
    notes: options.includeNotes ? data.notes : [],
    summaries: options.includeSummaries ? data.summaries : [],
    quizzes: options.includeQuizzes ? data.quizzes : [],
    flashcardDecks: options.includeFlashcards ? data.flashcardDecks : [],
    mindMaps: options.includeMindMaps ? data.mindMaps : [],
    plannerTasks: options.includePlanner ? data.plannerTasks : [],
    progress: data.progress,
  };
}
