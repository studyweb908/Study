import test from "node:test";
import assert from "node:assert/strict";
import {
  HERO_TRANSFORM_PRESETS,
  LANDING_PLAN_CARDS,
  LANDING_SPOTLIGHT_MODULES,
  STUDENT_WORKFLOWS,
  WORKFLOW_PROOF_BADGES,
  getHeroTransformPreset,
} from "./home-landing-data";

test("hero transform presets cover the 4 core disciplines with valid quizzes", () => {
  assert.equal(HERO_TRANSFORM_PRESETS.length, 4);
  const ids = HERO_TRANSFORM_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ["bio", "cs", "jee", "law"]);

  for (const preset of HERO_TRANSFORM_PRESETS) {
    assert.ok(preset.rawNote.trim().length > 20);
    assert.ok(preset.summaryPoints.length >= 2);
    assert.ok(preset.quizOptions.length === 3);
    assert.ok(
      preset.correctIndex >= 0 &&
        preset.correctIndex < preset.quizOptions.length
    );
    assert.ok(preset.flashcardFront.length > 5 && preset.flashcardBack.length > 5);
    assert.equal(getHeroTransformPreset(preset.id).id, preset.id);
  }
});

test("spotlight modules highlight 5 primary hooks with valid routes", () => {
  assert.equal(LANDING_SPOTLIGHT_MODULES.length, 5);
  for (const mod of LANDING_SPOTLIGHT_MODULES) {
    assert.ok(mod.route.startsWith("/"));
    assert.ok(mod.tabLabel.length > 0 && mod.headline.length > 0);
  }
});

test("workflow proof stays honest without synthetic user-count vanity metrics", () => {
  assert.equal(STUDENT_WORKFLOWS.length, 3);
  assert.ok(WORKFLOW_PROOF_BADGES.length >= 4);
  for (const badge of WORKFLOW_PROOF_BADGES) {
    assert.equal(/\b(users|students joined|million|100k|50k)\b/i.test(badge), false);
  }
});

test("landing plans expose 3 tiers starting with $0 Free Student", () => {
  assert.equal(LANDING_PLAN_CARDS.length, 3);
  assert.equal(LANDING_PLAN_CARDS[0].price, "$0");
  assert.equal(LANDING_PLAN_CARDS[0].href, "/signup");
});
