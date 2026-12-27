import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLectureNoteMarkdown,
  buildTimestampSnippet,
  buildWeakHighlightDrillContext,
  collectWeakHighlights,
  formatDurationClock,
  parseSlideOrSectionCards,
} from "./study-desk";
import { sanitizeHighlights } from "./material-highlights";
import type { WorkspaceNoteRecord } from "./workspace-types";

test("parseSlideOrSectionCards splits PPTX slides and DOCX sections into navigable cards", () => {
  const pptxText = [
    "Cellular Respiration\nATP overview and mitochondria",
    "Glycolysis\nSplits glucose into 2 pyruvate + 2 net ATP",
    "Electron Transport Chain\nProton gradient drives ATP synthase",
  ].join("\n\n---\n\n");

  const slideCards = parseSlideOrSectionCards(pptxText, "PPTX");
  assert.equal(slideCards.length, 3);
  assert.match(slideCards[0]!.heading, /^Slide 1/);
  assert.match(slideCards[1]!.body, /Splits glucose/);

  const mdDoc = "# Overview\nIntro text.\n\n## Mechanisms\nDetailed mechanism.";
  const docCards = parseSlideOrSectionCards(mdDoc, "DOCX");
  assert.equal(docCards.length, 2);
  assert.equal(docCards[0]!.heading, "Overview");
  assert.equal(docCards[1]!.heading, "Mechanisms");
});

test("formatDurationClock and buildTimestampSnippet format clean [mm:ss] markers", () => {
  assert.equal(formatDurationClock(0), "00:00");
  assert.equal(formatDurationClock(252), "04:12");
  assert.equal(formatDurationClock(3665), "1:01:05");
  assert.equal(buildTimestampSnippet(252), "\n- **[04:12]** ");
  assert.equal(buildTimestampSnippet(65, "Exam trap:"), "\n- **[01:05]** Exam trap: ");
});

test("sanitizeHighlights and collectWeakHighlights preserve needsReview and timestampLabel", () => {
  const cleaned = sanitizeHighlights([
    {
      id: "hl-1",
      quote: "Chemiosmotic coupling requires an intact inner membrane.",
      color: "amber",
      note: "Review proton leak edge cases",
      needsReview: true,
      timestampLabel: "04:12",
      createdAt: "2026-12-27T05:00:00.000Z",
    },
    {
      id: "hl-2",
      quote: "Already mastered definition.",
      color: "emerald",
      note: "",
      needsReview: false,
      createdAt: "2026-12-27T04:00:00.000Z",
    },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0]?.needsReview, true);
  assert.equal(cleaned[0]?.timestampLabel, "04:12");
  assert.equal(cleaned[1]?.needsReview, undefined);

  const notes: WorkspaceNoteRecord[] = [
    {
      id: "n1",
      workspaceId: "w1",
      title: "Bio Lecture 3",
      content: "...",
      fileType: "MP3",
      fileUrl: "#",
      pageCount: 1,
      isRichNote: false,
      pinned: false,
      favorite: false,
      tags: ["Audio"],
      highlights: cleaned,
      createdAt: "2026-12-27T05:00:00.000Z",
      updatedAt: "2026-12-27T05:00:00.000Z",
    },
  ];
  const weak = collectWeakHighlights(notes);
  assert.equal(weak.length, 1);
  assert.equal(weak[0]?.highlight.id, "hl-1");

  const context = buildWeakHighlightDrillContext("Biology 101", weak);
  assert.match(context, /Bio Lecture 3 \[04:12\]/);
  assert.match(context, /Chemiosmotic coupling/);
});

test("buildLectureNoteMarkdown compiles key exam terms, checkpoints, and transcript", () => {
  const md = buildLectureNoteMarkdown({
    title: "Organic Chem Lecture 7",
    overview: "Covers SN1 vs SN2 substitution mechanisms.",
    keyTerms: [{ term: "SN2", meaning: "Bimolecular concerted backside attack" }],
    weakCheckpoints: ["Predict stereochemical inversion in SN2 reactions"],
    transcript: "Today we compare carbocation stability...",
    durationSeconds: 185,
  });
  assert.match(md, /# Organic Chem Lecture 7/);
  assert.match(md, /_Duration: 03:05_/);
  assert.match(md, /\*\*SN2\*\*: Bimolecular concerted backside attack/);
  assert.match(md, /- \[ \] Predict stereochemical inversion/);
  assert.match(md, /## Transcript/);
});
