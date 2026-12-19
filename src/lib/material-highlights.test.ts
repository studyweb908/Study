import test from "node:test";
import assert from "node:assert/strict";
import {
  formatHighlightsForAi,
  removeHighlight,
  sanitizeHighlights,
  splitTextWithHighlights,
  upsertHighlight,
} from "./material-highlights";
import type { WorkspaceMaterialHighlight } from "./workspace-types";

test("sanitizeHighlights filters invalid entries and normalizes fields", () => {
  const result = sanitizeHighlights([
    null,
    { id: "h1", quote: "   ATP   stores   energy  ", color: "blue", note: " Exam key ", createdAt: "2026-01-01T00:00:00Z" },
    { id: "h2", quote: "", color: "amber", note: "ignored" },
    { id: "h3", quote: "Mitochondria", color: "invalid-color", note: "" },
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].quote, "ATP stores energy");
  assert.equal(result[0].color, "blue");
  assert.equal(result[0].note, "Exam key");
  assert.equal(result[1].color, "amber");
});

test("splitTextWithHighlights renders matching spans without overlapping", () => {
  const highlights: WorkspaceMaterialHighlight[] = [
    {
      id: "h1",
      quote: "cellular respiration",
      color: "emerald",
      note: "Core process",
      createdAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "h2",
      quote: "ATP synthase",
      color: "violet",
      note: "",
      createdAt: "2026-01-01T00:00:00Z",
    },
  ];
  const segments = splitTextWithHighlights(
    "During cellular respiration, cells rely on ATP synthase for energy.",
    highlights
  );
  const marked = segments.filter((s) => s.highlight);
  assert.equal(marked.length, 2);
  assert.equal(marked[0].text, "cellular respiration");
  assert.equal(marked[0].highlight?.color, "emerald");
  assert.equal(marked[1].text, "ATP synthase");
  assert.equal(marked[1].highlight?.color, "violet");
});

test("upsertHighlight and removeHighlight update highlight list cleanly", () => {
  const h1: WorkspaceMaterialHighlight = {
    id: "h1",
    quote: "First quote",
    color: "amber",
    note: "Initial note",
    createdAt: "2026-01-01T00:00:00Z",
  };
  let list = upsertHighlight([], h1);
  assert.equal(list.length, 1);

  list = upsertHighlight(list, { ...h1, note: "Updated note", color: "blue" });
  assert.equal(list.length, 1);
  assert.equal(list[0].note, "Updated note");
  assert.equal(list[0].color, "blue");

  const aiSummary = formatHighlightsForAi("Biology Ch 1", list);
  assert.match(aiSummary, /Biology Ch 1/);
  assert.match(aiSummary, /Updated note/);

  list = removeHighlight(list, "h1");
  assert.equal(list.length, 0);
});
