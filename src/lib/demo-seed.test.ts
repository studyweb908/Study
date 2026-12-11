import test from "node:test";
import assert from "node:assert/strict";
import { buildDemoSeedData, DEMO_USER_PROFILE, isDemoEmail } from "./demo-seed";

test("isDemoEmail matches demo user regardless of casing or whitespace", () => {
  assert.equal(isDemoEmail(DEMO_USER_PROFILE.email), true);
  assert.equal(isDemoEmail("  DEMO@StudyMind.AI "), true);
  assert.equal(isDemoEmail("student@university.edu"), false);
  assert.equal(isDemoEmail(null), false);
});

test("buildDemoSeedData produces consistent notes, quizzes, flashcards, mind map, and today tasks", () => {
  const fixedNow = new Date("2026-12-11T10:00:00.000Z");
  const seed = buildDemoSeedData(fixedNow);

  assert.equal(seed.notes.length, 2);
  assert.ok(seed.notes.every((n) => n.title.length > 0 && n.extractedText.length > 50));

  assert.equal(seed.quizzes.length, 1);
  for (const q of seed.quizzes[0].questions) {
    if (q.options) {
      assert.ok(q.options.includes(q.answer), `Expected options to include answer for ${q.prompt}`);
    }
  }

  assert.equal(seed.flashcards.length, 1);
  assert.ok(seed.flashcards[0].cards.length >= 3);

  const nodes = seed.mindMaps[0].nodes;
  const roots = nodes.filter((n) => n.parentId === null);
  assert.equal(roots.length, 1);
  const nodeIds = new Set(nodes.map((n) => n.id));
  for (const node of nodes) {
    if (node.parentId !== null) {
      assert.ok(nodeIds.has(node.parentId), `Missing parentId ${node.parentId}`);
    }
  }

  assert.equal(seed.plannerTasks.length, 2);
  assert.ok(seed.plannerTasks.every((t) => t.dueDate === fixedNow.toISOString()));
});
