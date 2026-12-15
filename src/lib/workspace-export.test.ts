import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFilteredWorkspaceJson,
  buildWorkspaceReadmeMarkdown,
  buildWorkspaceStudyGuideMarkdown,
  sanitizeExportFilename,
} from "./workspace-export";
import type { WorkspaceDetailPayload } from "./workspace-types";

const samplePayload: WorkspaceDetailPayload = {
  workspace: {
    id: "ws-1",
    userId: "u-1",
    name: "Organic Chemistry 101",
    subject: "Chemistry",
    topic: "Reaction Mechanisms",
    description: "SN1, SN2, and elimination prep.",
    icon: "flask",
    color: "lavender",
    coverImage: "",
    archived: false,
    lastAccessedAt: "2026-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    analysis: {
      overview: "Covers nucleophilic substitution mechanisms and solvent effects.",
      keyTopics: ["SN1 carbocation stability", "SN2 backside attack"],
      recommendedFocus: ["Compare polar protic vs aprotic solvents"],
      materialCount: 1,
      analyzedAt: "2026-01-01T00:00:00Z",
    },
  },
  notes: [
    {
      id: "n-1",
      workspaceId: "ws-1",
      title: "Lecture 1 Notes",
      content: "SN2 is concerted and results in inversion of stereochemistry.",
      fileType: "NOTE",
      fileUrl: "",
      pageCount: 1,
      isRichNote: true,
      pinned: false,
      favorite: false,
      tags: [],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ],
  summaries: [],
  quizzes: [
    {
      id: "q-1",
      workspaceId: "ws-1",
      title: "Mechanism Check",
      difficulty: "Medium",
      questions: [
        {
          id: "qq-1",
          type: "mcq",
          prompt: "Which mechanism is concerted?",
          options: ["SN1", "SN2"],
          answer: "SN2",
          explanation: "SN2 occurs in a single concerted step.",
        },
      ],
      attempts: [],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ],
  flashcardDecks: [
    {
      id: "d-1",
      workspaceId: "ws-1",
      name: "Core Mechanisms",
      subject: "Chemistry",
      cards: [
        {
          id: "c-1",
          question: "Stereochemical outcome of SN2?",
          answer: "Walden inversion",
          difficulty: "medium",
          status: "new",
          repetitions: 0,
          intervalDays: 1,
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
    overallProgress: 65,
    masteryBreakdown: {
      quizPerformance: 80,
      taskCompletion: 50,
      flashcardMastery: 65,
    },
    activityCounts: {
      notesCount: 1,
      materialsCount: 1,
      summariesCount: 0,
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
};

test("sanitizeExportFilename normalizes workspace titles safely", () => {
  assert.equal(
    sanitizeExportFilename("Organic Chemistry 101!", "md"),
    "organic_chemistry_101_study_pack.md"
  );
  assert.equal(sanitizeExportFilename("   ", "zip"), "studyweb_workspace_study_pack.zip");
});

test("buildWorkspaceStudyGuideMarkdown includes analysis and selected sections only", () => {
  const fullMd = buildWorkspaceStudyGuideMarkdown(samplePayload);
  assert.match(fullMd, /# Organic Chemistry 101/);
  assert.match(fullMd, /## Material Analysis/);
  assert.match(fullMd, /SN1 carbocation stability/);
  assert.match(fullMd, /## Practice Quizzes/);
  assert.match(fullMd, /## Active Recall Flashcards/);

  const notesOnlyMd = buildWorkspaceStudyGuideMarkdown(samplePayload, {
    includeNotes: true,
    includeSummaries: false,
    includeQuizzes: false,
    includeFlashcards: false,
    includeMindMaps: false,
    includePlanner: false,
  });
  assert.match(notesOnlyMd, /## Materials & Notes/);
  assert.doesNotMatch(notesOnlyMd, /## Practice Quizzes/);
  assert.doesNotMatch(notesOnlyMd, /## Active Recall Flashcards/);
});

test("buildWorkspaceReadmeMarkdown and buildFilteredWorkspaceJson reflect section toggles", () => {
  const readme = buildWorkspaceReadmeMarkdown(samplePayload);
  assert.match(readme, /STUDY_GUIDE\.md/);
  assert.match(readme, /Materials & Notes:\*\* 1/);

  const filtered = buildFilteredWorkspaceJson(samplePayload, {
    includeNotes: false,
    includeSummaries: false,
    includeQuizzes: true,
    includeFlashcards: false,
    includeMindMaps: false,
    includePlanner: false,
  });
  assert.equal(filtered.notes.length, 0);
  assert.equal(filtered.quizzes.length, 1);
  assert.equal(filtered.flashcardDecks.length, 0);
  assert.ok(filtered.analysis);
});
