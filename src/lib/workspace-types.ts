export type WorkspaceColorKey = "lavender" | "rose" | "peach" | "mint" | "stone" | "ink";

export type WorkspaceIconKey =
  | "book"
  | "atom"
  | "code"
  | "calculator"
  | "globe"
  | "palette"
  | "flask"
  | "brain"
  | "briefcase"
  | "music";

export type SummaryFormat =
  | "Quick Summary"
  | "Detailed Summary"
  | "Chapter-wise Summary"
  | "Key Concepts"
  | "Important Points"
  | "Exam Revision Notes";

export const SUMMARY_FORMATS: SummaryFormat[] = [
  "Quick Summary",
  "Detailed Summary",
  "Chapter-wise Summary",
  "Key Concepts",
  "Important Points",
  "Exam Revision Notes",
];

export type QuizQuestionType =
  | "mcq"
  | "true_false"
  | "fill_blank"
  | "short"
  | "match"
  | "scenario"
  | "conceptual";

export const QUIZ_QUESTION_TYPES: { value: QuizQuestionType; label: string }[] = [
  { value: "mcq", label: "Multiple Choice" },
  { value: "true_false", label: "True or False" },
  { value: "fill_blank", label: "Fill in the Blanks" },
  { value: "short", label: "Short Answer" },
  { value: "match", label: "Match the Following" },
  { value: "scenario", label: "Scenario-Based" },
  { value: "conceptual", label: "Conceptual" },
];

export type QuizFormatPresetId =
  | "mixed"
  | "all"
  | "mcq"
  | "true_false"
  | "fill_blank"
  | "match"
  | "short"
  | "deep"
  | "custom";

export const QUIZ_FORMAT_PRESETS: {
  id: Exclude<QuizFormatPresetId, "custom">;
  label: string;
  description: string;
  types: QuizQuestionType[];
}[] = [
  {
    id: "mixed",
    label: "Mixed Interactive",
    description: "MCQs, True/False, Fill in the Blanks & Match the Following",
    types: ["mcq", "true_false", "fill_blank", "match"],
  },
  {
    id: "all",
    label: "All 7 Types",
    description: "Full blend including Short Answer, Scenario & Conceptual",
    types: ["mcq", "true_false", "fill_blank", "match", "short", "scenario", "conceptual"],
  },
  {
    id: "mcq",
    label: "Only MCQs",
    description: "Classic 4-option multiple choice",
    types: ["mcq"],
  },
  {
    id: "true_false",
    label: "Only True / False",
    description: "Rapid conceptual statement checks",
    types: ["true_false"],
  },
  {
    id: "fill_blank",
    label: "Only Fill in Blanks",
    description: "Recall key terms & formulas verbatim",
    types: ["fill_blank"],
  },
  {
    id: "match",
    label: "Only Match Following",
    description: "Pair related terms, mechanisms, and definitions",
    types: ["match"],
  },
  {
    id: "short",
    label: "Only Short Answer",
    description: "Concise written recall explanations",
    types: ["short"],
  },
  {
    id: "deep",
    label: "Scenario & Conceptual",
    description: "Applied case-based & deep reasoning questions",
    types: ["scenario", "conceptual"],
  },
];

export const QUIZ_COUNT_OPTIONS = [3, 5, 8, 10, 12, 15, 20] as const;

export function inferQuizFormatPreset(types: QuizQuestionType[]): QuizFormatPresetId {
  const normalized = [...new Set(types)].sort().join(",");
  for (const preset of QUIZ_FORMAT_PRESETS) {
    if ([...preset.types].sort().join(",") === normalized) {
      return preset.id;
    }
  }
  return "custom";
}

export type WorkspaceAnalysisRecord = {
  overview: string;
  keyTopics: string[];
  recommendedFocus: string[];
  materialCount: number;
  analyzedAt: string;
};

export type WorkspaceRecord = {
  id: string;
  userId: string;
  name: string;
  subject: string;
  topic: string;
  description: string;
  icon: WorkspaceIconKey;
  color: WorkspaceColorKey;
  coverImage: string;
  archived: boolean;
  analysis?: WorkspaceAnalysisRecord | null;
  lastAccessedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceHighlightColor = "amber" | "blue" | "emerald" | "violet";

export type WorkspaceMaterialHighlight = {
  id: string;
  quote: string;
  color: WorkspaceHighlightColor;
  note: string;
  needsReview?: boolean;
  timestampLabel?: string;
  createdAt: string;
};

export type WorkspaceNoteRecord = {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  fileType: string;
  fileUrl: string;
  pageCount: number;
  isRichNote: boolean;
  pinned: boolean;
  favorite: boolean;
  tags: string[];
  mimeType?: string;
  posterUrl?: string;
  highlights?: WorkspaceMaterialHighlight[];
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceSummaryRecord = {
  id: string;
  workspaceId: string;
  sourceNoteId?: string;
  sourceTitle: string;
  title: string;
  format: SummaryFormat;
  content: string;
  keyPoints: string[];
  definitions: { term: string; meaning: string }[];
  examTips: string[];
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceQuizQuestion = {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options?: string[];
  matchPairs?: { left: string; right: string }[];
  answer: string;
  explanation?: string;
};

export type WorkspaceQuizAttempt = {
  id: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  answers: string[];
  results: {
    index: number;
    correct: boolean;
    points: number;
    expected: string;
    explanation?: string;
  }[];
  takenAt: string;
};

export type WorkspaceQuizRecord = {
  id: string;
  workspaceId: string;
  sourceNoteId?: string;
  sourceSummaryId?: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  questions: WorkspaceQuizQuestion[];
  attempts: WorkspaceQuizAttempt[];
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceFlashcardItem = {
  id: string;
  question: string;
  answer: string;
  difficulty: "easy" | "medium" | "hard";
  status: "new" | "known" | "difficult";
  repetitions: number;
  intervalDays: number;
  nextReviewAt?: string;
  lastReviewedAt?: string;
};

export type WorkspaceFlashcardDeck = {
  id: string;
  workspaceId: string;
  sourceNoteId?: string;
  name: string;
  subject: string;
  cards: WorkspaceFlashcardItem[];
  lastReviewedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceTaskStatus = "To Do" | "In Progress" | "Completed";
export type WorkspaceTaskPriority = "Low" | "Medium" | "High";

export type WorkspacePlannerTask = {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  status: WorkspaceTaskStatus;
  priority: WorkspaceTaskPriority;
  dueDate: string;
  scheduledTime: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMindMapNode = {
  id: string;
  label: string;
  parentId: string | null;
  detail?: string;
  keyPoints?: string[];
  examples?: string[];
};

export type WorkspaceMindMapRecord = {
  id: string;
  workspaceId: string;
  sourceNoteId?: string;
  title: string;
  nodes: WorkspaceMindMapNode[];
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceResourceSection =
  | "overview"
  | "study-desk"
  | "notes"
  | "summaries"
  | "quizzes"
  | "flashcards"
  | "planner"
  | "mind-maps"
  | "progress"
  | "history";

export type WorkspaceHistoryEntry = {
  id: string;
  workspaceId: string;
  activityType: string;
  title: string;
  action: string;
  resourceType: WorkspaceResourceSection;
  resourceId?: string;
  createdAt: string;
};

export type WorkspaceProgressMetrics = {
  overallProgress: number;
  masteryBreakdown: {
    quizPerformance: number | null;
    taskCompletion: number | null;
    flashcardMastery: number | null;
  };
  activityCounts: {
    notesCount: number;
    materialsCount: number;
    summariesCount: number;
    quizzesCount: number;
    quizAttemptsCount: number;
    flashcardDecksCount: number;
    flashcardsTotal: number;
    flashcardsKnown: number;
    flashcardsDifficult: number;
    flashcardReviewsCount: number;
    plannerTasksTotal: number;
    plannerTasksCompleted: number;
    mindMapsCount: number;
    studySessionsCount: number;
  };
  dailyActivity: { day: string; date: string; count: number }[];
  quizScoreHistory: { label: string; score: number; date: string }[];
};

export type WorkspaceCardSummary = WorkspaceRecord & {
  counts: {
    notes: number;
    materials: number;
    summaries: number;
    quizzes: number;
    flashcardDecks: number;
    flashcards: number;
    plannerTasks: number;
    completedTasks: number;
    mindMaps: number;
  };
  progress: number;
  lastActivity: {
    action: string;
    title: string;
    createdAt: string;
  } | null;
};

export type WorkspaceDashboardOverview = {
  totalWorkspaces: number;
  archivedWorkspaces: number;
  totalMaterials: number;
  totalNotes: number;
  totalSummaries: number;
  totalQuizzes: number;
  totalFlashcards: number;
  overallProgress: number;
  recentlyAccessed: WorkspaceCardSummary[];
};

export type WorkspaceDetailPayload = {
  workspace: WorkspaceRecord;
  notes: WorkspaceNoteRecord[];
  summaries: WorkspaceSummaryRecord[];
  quizzes: WorkspaceQuizRecord[];
  flashcardDecks: WorkspaceFlashcardDeck[];
  plannerTasks: WorkspacePlannerTask[];
  mindMaps: WorkspaceMindMapRecord[];
  history: WorkspaceHistoryEntry[];
  progress: WorkspaceProgressMetrics;
};
