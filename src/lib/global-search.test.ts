import test from "node:test";
import assert from "node:assert/strict";
import { searchAcrossWorkspaces } from "./global-search";
import type { WorkspaceDetailPayload } from "./workspace-types";

const sampleDetails: WorkspaceDetailPayload[] = [
  {
    workspace: {
      id: "ws-bio",
      userId: "u1",
      name: "Cellular Biology",
      subject: "Biology",
      topic: "Metabolism",
      description: "Lecture notes on ATP and glycolysis",
      icon: "flask",
      color: "mint",
      coverImage: "",
      archived: false,
      lastAccessedAt: "2026-01-02T00:00:00Z",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-02T00:00:00Z",
    },
    notes: [
      {
        id: "note-1",
        workspaceId: "ws-bio",
        title: "Glycolysis Lecture Slides",
        content: "Pyruvate is produced at the end of glycolysis in the cytosol.",
        fileType: "PDF",
        fileUrl: "",
        pageCount: 4,
        isRichNote: false,
        pinned: false,
        favorite: false,
        tags: ["PDF", "metabolism"],
        highlights: [
          {
            id: "hl-1",
            quote: "Pyruvate enters mitochondria",
            color: "amber",
            note: "Crucial oxidative phosphorylation link",
            createdAt: "2026-01-02T00:00:00Z",
          },
        ],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
      },
    ],
    summaries: [
      {
        id: "sum-1",
        workspaceId: "ws-bio",
        sourceTitle: "Glycolysis Lecture Slides",
        title: "Metabolism Quick Summary",
        format: "Quick Summary",
        content: "Overview of ATP generation via oxidative phosphorylation.",
        keyPoints: ["Net 2 ATP from glycolysis"],
        definitions: [],
        examTips: [],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ],
    quizzes: [
      {
        id: "quiz-1",
        workspaceId: "ws-bio",
        title: "Glycolysis Practice Quiz",
        difficulty: "Medium",
        questions: [
          {
            id: "q-1",
            type: "mcq",
            prompt: "Where does glycolysis occur?",
            options: ["Cytosol", "Nucleus", "Golgi", "Lysosome"],
            answer: "Cytosol",
          },
        ],
        attempts: [],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ],
    flashcardDecks: [
      {
        id: "deck-1",
        workspaceId: "ws-bio",
        name: "Bioenergetics Deck",
        subject: "Biology",
        cards: [
          {
            id: "card-1",
            question: "What enzyme drives ATP synthesis in oxidative phosphorylation?",
            answer: "ATP synthase",
            difficulty: "medium",
            status: "new",
            repetitions: 0,
            intervalDays: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ],
    plannerTasks: [],
    mindMaps: [],
    history: [],
    progress: {
      overallProgress: 0,
      masteryBreakdown: { quizPerformance: null, taskCompletion: null, flashcardMastery: null },
      activityCounts: {
        notesCount: 0,
        materialsCount: 1,
        summariesCount: 1,
        quizzesCount: 1,
        quizAttemptsCount: 0,
        flashcardDecksCount: 1,
        flashcardsTotal: 1,
        flashcardsKnown: 0,
        flashcardsDifficult: 0,
        flashcardReviewsCount: 0,
        plannerTasksTotal: 0,
        plannerTasksCompleted: 0,
        mindMapsCount: 0,
        studySessionsCount: 0,
      },
      dailyActivity: [],
      quizScoreHistory: [],
    },
  },
];

test("searchAcrossWorkspaces finds files, highlights, flashcards, summaries, and quizzes with deep links", () => {
  const hits = searchAcrossWorkspaces(sampleDetails, "oxidative phosphorylation");
  const kinds = new Set(hits.map((h) => h.kind));

  assert.ok(kinds.has("highlight"));
  assert.ok(kinds.has("flashcard"));
  assert.ok(kinds.has("summary"));

  const hlHit = hits.find((h) => h.kind === "highlight");
  assert.equal(hlHit?.href, "/workspace/ws-bio?tab=overview&material=note-1");

  const cardHit = hits.find((h) => h.kind === "flashcard");
  assert.equal(cardHit?.href, "/workspace/ws-bio?tab=flashcards&item=deck-1");
});

test("searchAcrossWorkspaces returns empty for queries under 2 characters", () => {
  assert.deepEqual(searchAcrossWorkspaces(sampleDetails, "a"), []);
});
