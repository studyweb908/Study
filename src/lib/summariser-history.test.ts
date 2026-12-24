import test from "node:test";
import assert from "node:assert/strict";
import {
  filterSavedAiSummaries,
  parseSavedAiSummaries,
  removeSavedAiSummary,
  upsertSavedAiSummary,
  type SavedAiSummaryItem,
} from "./summariser-history";

const sampleA: SavedAiSummaryItem = {
  id: "s1",
  title: "Photosynthesis Overview",
  summary: "Light-dependent reactions and Calvin cycle overview.",
  keyPoints: ["ATP synthesis", "Carbon fixation"],
  definitions: [{ term: "Chloroplast", meaning: "Organelle where photosynthesis occurs" }],
  examTips: ["Contrast photosystem I and II"],
  formatLabel: "Key Concepts",
  workspaceId: "w1",
  workspaceName: "AP Biology",
  createdAt: "2026-12-23T10:00:00.000Z",
};

const sampleB: SavedAiSummaryItem = {
  id: "s2",
  title: "Derivatives Cheat Sheet",
  summary: "Power rule, chain rule, and product rule.",
  keyPoints: ["Chain rule"],
  definitions: [],
  examTips: [],
  formatLabel: "Exam Revision Notes",
  createdAt: "2026-12-23T11:00:00.000Z",
};

test("upsertSavedAiSummary prepends newest and deduplicates by id", () => {
  const list1 = upsertSavedAiSummary([], sampleA);
  const list2 = upsertSavedAiSummary(list1, sampleB);
  assert.deepEqual(list2.map((x) => x.id), ["s2", "s1"]);

  const updatedA = { ...sampleA, title: "Updated Photosynthesis" };
  const list3 = upsertSavedAiSummary(list2, updatedA);
  assert.deepEqual(list3.map((x) => x.id), ["s1", "s2"]);
  assert.equal(list3[0].title, "Updated Photosynthesis");
});

test("parseSavedAiSummaries and removeSavedAiSummary handle invalid JSON and deletions safely", () => {
  assert.deepEqual(parseSavedAiSummaries("not-json"), []);
  const serialized = JSON.stringify([sampleA, { broken: true }, sampleB]);
  const parsed = parseSavedAiSummaries(serialized);
  assert.equal(parsed.length, 2);
  assert.equal(removeSavedAiSummary(parsed, "s1").length, 1);
});

test("filterSavedAiSummaries matches title, workspace, format, and key points", () => {
  const items = [sampleA, sampleB];
  assert.deepEqual(filterSavedAiSummaries(items, "biology").map((x) => x.id), ["s1"]);
  assert.deepEqual(filterSavedAiSummaries(items, "chain rule").map((x) => x.id), ["s2"]);
  assert.equal(filterSavedAiSummaries(items, "").length, 2);
});
