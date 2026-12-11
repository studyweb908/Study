import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNotificationToneSequence,
  createAiCompletionNotification,
  stripMarkdownForPreview,
} from "./notification-sound";

test("buildNotificationToneSequence returns ascending pleasant chime steps", () => {
  const steps = buildNotificationToneSequence();
  assert.ok(steps.length >= 2);
  assert.ok(steps[0].frequencyHz < steps[1].frequencyHz);
  assert.ok(steps.every((s) => s.peakGain > 0 && s.peakGain <= 0.25));
  assert.ok(steps.every((s) => s.durationSec > 0 && s.durationSec < 1));
});

test("stripMarkdownForPreview strips markdown syntax and truncates cleanly", () => {
  const preview = stripMarkdownForPreview(
    "### Photosynthesis\n**Plants** convert `sunlight` into [chemical energy](https://example.com) using chlorophyll."
  );
  assert.equal(
    preview,
    "Photosynthesis Plants convert sunlight into chemical energy using chlorophyll."
  );

  const long = stripMarkdownForPreview("A".repeat(140), 40);
  assert.equal(long.length, 40);
  assert.ok(long.endsWith("…"));

  assert.equal(stripMarkdownForPreview("   "), "Your answer is ready to read.");
});

test("createAiCompletionNotification creates an assistant completion payload", () => {
  const payload = createAiCompletionNotification("**ATP** is the energy currency of cells.");
  assert.equal(payload.action, "AI answer ready");
  assert.equal(payload.subject, "ATP is the energy currency of cells.");
  assert.equal(payload.href, "/assistant");
  assert.equal(payload.kind, "ai");
  assert.equal(payload.ctaLabel, "View answer");
});
