import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceGemCrackState,
  buildGemShardVectors,
  computeArcLayoutState,
  computeCompressionStats,
  computeMasteryGemTier,
  computeOrbModeProfile,
  computeStaggeredFlipDelay,
  createInitialGemCrackState,
  resolveVoiceOrbMode,
} from "./phase2-motion";

test("computeMasteryGemTier maps scores into the right crystalline tiers", () => {
  assert.equal(computeMasteryGemTier(0).id, "quartz");
  assert.equal(computeMasteryGemTier(42).id, "sapphire");
  assert.equal(computeMasteryGemTier(68).id, "amethyst");
  assert.equal(computeMasteryGemTier(84).id, "emerald");
  assert.equal(computeMasteryGemTier(96).id, "diamond");
  assert.equal(computeMasteryGemTier(140).id, "diamond");
  assert.equal(computeMasteryGemTier(-10).id, "quartz");
});

test("advanceGemCrackState progresses sealed -> cracking -> unlocked and clamps", () => {
  const initial = createInitialGemCrackState(3);
  assert.equal(initial.phase, "sealed");
  assert.equal(initial.progress, 0);

  const step1 = advanceGemCrackState(initial);
  assert.equal(step1.phase, "cracking");
  assert.equal(step1.taps, 1);
  assert.ok(step1.progress > 0.3 && step1.progress < 0.4);

  const step2 = advanceGemCrackState(step1);
  assert.equal(step2.phase, "cracking");
  assert.equal(step2.taps, 2);

  const step3 = advanceGemCrackState(step2);
  assert.equal(step3.phase, "unlocked");
  assert.equal(step3.taps, 3);
  assert.equal(step3.progress, 1);

  const afterUnlock = advanceGemCrackState(step3);
  assert.equal(afterUnlock.phase, "unlocked");
  assert.equal(afterUnlock.taps, 3);
});

test("buildGemShardVectors returns bounded radial shard vectors", () => {
  const shards = buildGemShardVectors(["#fff", "#0af"], 12);
  assert.equal(shards.length, 12);
  for (const shard of shards) {
    assert.ok(Number.isFinite(shard.x));
    assert.ok(Number.isFinite(shard.y));
    assert.ok(shard.scale > 0);
    assert.ok(shard.delay >= 0);
  }
});

test("computeStaggeredFlipDelay creates monotonic domino stagger timing", () => {
  const d0 = computeStaggeredFlipDelay(0, 0.08, 0.05);
  const d1 = computeStaggeredFlipDelay(1, 0.08, 0.05);
  const d3 = computeStaggeredFlipDelay(3, 0.08, 0.05);
  assert.equal(d0, 0.05);
  assert.equal(d1, 0.13);
  assert.equal(d3, 0.29);
});

test("computeOrbModeProfile scales amplitude cleanly with audio level across phases", () => {
  assert.equal(resolveVoiceOrbMode("done", true), "speaking");
  assert.equal(resolveVoiceOrbMode("listening", true), "listening");

  const quiet = computeOrbModeProfile("listening", 0);
  const loud = computeOrbModeProfile("listening", 0.9);
  assert.ok(loud.deformAmplitude > quiet.deformAmplitude);
  assert.ok(loud.glowIntensity > quiet.glowIntensity);

  const thinking = computeOrbModeProfile("thinking", 0.2);
  assert.ok(thinking.rotationSpeed > computeOrbModeProfile("ready", 0).rotationSpeed);
  assert.equal(computeOrbModeProfile("listening", 5).glowIntensity, 1);
});

test("Arc layout state and compression stats handle empty and populated text", () => {
  assert.equal(computeArcLayoutState(false, true), "split");
  assert.equal(computeArcLayoutState(true, false), "split");
  assert.equal(computeArcLayoutState(true, true), "focused");

  const empty = computeCompressionStats("", "short summary text");
  assert.equal(empty.sourceWords, 0);
  assert.equal(empty.ratioPercent, 0);

  const src = Array.from({ length: 400 }, () => "concept").join(" ");
  const sum = Array.from({ length: 80 }, () => "summary").join(" ");
  const stats = computeCompressionStats(src, sum);
  assert.equal(stats.sourceWords, 400);
  assert.equal(stats.summaryWords, 80);
  assert.equal(stats.ratioPercent, 80);
  assert.ok(stats.savedMinutes > 1);
  assert.match(stats.label, /80% tighter/);
});
