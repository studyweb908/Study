import type {
  WorkspaceFlashcardDeck,
  WorkspaceHistoryEntry,
  WorkspaceMindMapRecord,
  WorkspaceNoteRecord,
  WorkspacePlannerTask,
  WorkspaceProgressMetrics,
  WorkspaceQuizRecord,
  WorkspaceSummaryRecord,
} from "./workspace-types";

const SESSION_ACTIVITY_TYPES = new Set([
  "note_created",
  "note_edited",
  "material_uploaded",
  "summary_generated",
  "quiz_created",
  "quiz_attempted",
  "flashcards_generated",
  "flashcards_reviewed",
  "task_completed",
  "mind_map_created",
  "mind_map_updated",
]);

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Transparently calculates Workspace Progress from real persisted records.
 * Strictly separates activity statistics from actual learning mastery:
 * - Opening a workspace NEVER increases progress.
 * - Creating a quiz counts as activity; completing it with correct answers contributes to mastery.
 * - Flashcard mastery reflects cards explicitly marked as known.
 * - Task mastery reflects completed planner tasks over total tasks.
 */
export function computeWorkspaceProgress(
  input: {
    notes: WorkspaceNoteRecord[];
    summaries: WorkspaceSummaryRecord[];
    quizzes: WorkspaceQuizRecord[];
    flashcardDecks: WorkspaceFlashcardDeck[];
    plannerTasks: WorkspacePlannerTask[];
    mindMaps: WorkspaceMindMapRecord[];
    history: WorkspaceHistoryEntry[];
  },
  now = new Date()
): WorkspaceProgressMetrics {
  const richNotes = input.notes.filter((n) => n.isRichNote);
  const uploadedMaterials = input.notes.filter((n) => !n.isRichNote);

  const allAttempts = input.quizzes
    .flatMap((q) =>
      q.attempts.map((a) => ({
        quizTitle: q.title,
        score: Math.max(0, Math.min(100, Number(a.score) || 0)),
        takenAt: a.takenAt,
      }))
    )
    .sort((a, b) => new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime());

  const quizPerformance =
    allAttempts.length > 0
      ? Math.round(allAttempts.reduce((sum, a) => sum + a.score, 0) / allAttempts.length)
      : null;

  const plannerTasksTotal = input.plannerTasks.length;
  const plannerTasksCompleted = input.plannerTasks.filter(
    (t) => t.status === "Completed"
  ).length;
  const taskCompletion =
    plannerTasksTotal > 0
      ? Math.round((plannerTasksCompleted / plannerTasksTotal) * 100)
      : null;

  const allCards = input.flashcardDecks.flatMap((d) => d.cards);
  const flashcardsTotal = allCards.length;
  const flashcardsKnown = allCards.filter((c) => c.status === "known").length;
  const flashcardsDifficult = allCards.filter((c) => c.status === "difficult").length;
  const flashcardReviewsCount = allCards.reduce(
    (sum, c) => sum + (Number(c.repetitions) || 0),
    0
  );
  const flashcardMastery =
    flashcardsTotal > 0
      ? Math.round((flashcardsKnown / flashcardsTotal) * 100)
      : null;

  // Weighted mastery only over active mastery dimensions (quiz scores, completed tasks, known flashcards).
  // If none of those have real progress yet, overallProgress is strictly 0.
  const weightedComponents: { score: number; weight: number }[] = [];
  if (quizPerformance !== null) {
    weightedComponents.push({ score: quizPerformance, weight: 0.45 });
  }
  if (taskCompletion !== null) {
    weightedComponents.push({ score: taskCompletion, weight: 0.3 });
  }
  if (flashcardMastery !== null) {
    weightedComponents.push({ score: flashcardMastery, weight: 0.25 });
  }

  const totalWeight = weightedComponents.reduce((sum, c) => sum + c.weight, 0);
  const overallProgress =
    totalWeight > 0
      ? Math.round(
          weightedComponents.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight
        )
      : 0;

  // Count distinct 30-minute study sessions from real recorded study actions
  const meaningfulEvents = input.history
    .filter((h) => SESSION_ACTIVITY_TYPES.has(h.activityType))
    .map((h) => new Date(h.createdAt).getTime())
    .filter((ts) => Number.isFinite(ts))
    .sort((a, b) => a - b);

  let studySessionsCount = 0;
  let lastSessionTs = -Infinity;
  const SESSION_GAP_MS = 30 * 60 * 1000;
  for (const ts of meaningfulEvents) {
    if (ts - lastSessionTs > SESSION_GAP_MS) {
      studySessionsCount += 1;
    }
    lastSessionTs = ts;
  }

  const dailyActivity: { day: string; date: string; count: number }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const count = input.history.filter((h) => {
      const parsed = new Date(h.createdAt);
      return Number.isFinite(parsed.getTime()) && sameLocalDay(parsed, d);
    }).length;
    dailyActivity.push({
      day: d.toLocaleDateString("en-US", { weekday: "short" }),
      date: d.toISOString().slice(0, 10),
      count,
    });
  }

  const quizScoreHistory = allAttempts.slice(-10).map((a, idx) => ({
    label: a.quizTitle.length > 18 ? `${a.quizTitle.slice(0, 17)}…` : a.quizTitle || `Attempt ${idx + 1}`,
    score: a.score,
    date: a.takenAt,
  }));

  return {
    overallProgress,
    masteryBreakdown: {
      quizPerformance,
      taskCompletion,
      flashcardMastery,
    },
    activityCounts: {
      notesCount: richNotes.length,
      materialsCount: uploadedMaterials.length,
      summariesCount: input.summaries.length,
      quizzesCount: input.quizzes.length,
      quizAttemptsCount: allAttempts.length,
      flashcardDecksCount: input.flashcardDecks.length,
      flashcardsTotal,
      flashcardsKnown,
      flashcardsDifficult,
      flashcardReviewsCount,
      plannerTasksTotal,
      plannerTasksCompleted,
      mindMapsCount: input.mindMaps.length,
      studySessionsCount,
    },
    dailyActivity,
    quizScoreHistory,
  };
}

/**
 * Computes next spaced-repetition interval using SM-2-inspired rules.
 */
export function computeNextFlashcardReview(
  current: { repetitions: number; intervalDays: number },
  rating: "known" | "difficult",
  now = new Date()
): {
  status: "known" | "difficult";
  repetitions: number;
  intervalDays: number;
  lastReviewedAt: string;
  nextReviewAt: string;
} {
  const nowIso = now.toISOString();
  if (rating === "difficult") {
    const next = new Date(now.getTime() + 12 * 60 * 60 * 1000); // 12 hours
    return {
      status: "difficult",
      repetitions: (current.repetitions || 0) + 1,
      intervalDays: 1,
      lastReviewedAt: nowIso,
      nextReviewAt: next.toISOString(),
    };
  }
  const nextReps = (current.repetitions || 0) + 1;
  const nextInterval =
    nextReps <= 1 ? 1 : nextReps === 2 ? 3 : Math.min(30, Math.round((current.intervalDays || 3) * 2));
  const next = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);
  return {
    status: "known",
    repetitions: nextReps,
    intervalDays: nextInterval,
    lastReviewedAt: nowIso,
    nextReviewAt: next.toISOString(),
  };
}
