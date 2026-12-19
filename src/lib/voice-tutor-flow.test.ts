import test from "node:test";
import assert from "node:assert/strict";
import {
  canResumeHandsFreeListening,
  HANDS_FREE_MIN_ELAPSED_MS,
  HANDS_FREE_SILENCE_MS,
  shouldAutoSubmitSpeech,
} from "./voice-tutor-flow";

test("shouldAutoSubmitSpeech triggers only after min duration, silence, and speech", () => {
  assert.equal(
    shouldAutoSubmitSpeech({
      continuousMode: true,
      isListening: true,
      isAsking: false,
      elapsedMs: HANDS_FREE_MIN_ELAPSED_MS + 200,
      silentMs: HANDS_FREE_SILENCE_MS + 100,
      hasSpeechActivity: true,
      liveTranscript: "explain photosynthesis",
    }),
    true
  );

  // Silence too short
  assert.equal(
    shouldAutoSubmitSpeech({
      continuousMode: true,
      isListening: true,
      isAsking: false,
      elapsedMs: 3000,
      silentMs: 400,
      hasSpeechActivity: true,
      liveTranscript: "explain photosynthesis",
    }),
    false
  );

  // Continuous mode off
  assert.equal(
    shouldAutoSubmitSpeech({
      continuousMode: false,
      isListening: true,
      isAsking: false,
      elapsedMs: 3000,
      silentMs: 2500,
      hasSpeechActivity: true,
      liveTranscript: "explain photosynthesis",
    }),
    false
  );

  // Ambient silence without speech activity
  assert.equal(
    shouldAutoSubmitSpeech({
      continuousMode: true,
      isListening: true,
      isAsking: false,
      elapsedMs: 3000,
      silentMs: 2500,
      hasSpeechActivity: false,
      liveTranscript: "",
    }),
    false
  );
});

test("canResumeHandsFreeListening respects continuous mode, error state, and lifecycle", () => {
  assert.equal(
    canResumeHandsFreeListening({
      continuousMode: true,
      mounted: true,
      isAsking: false,
      isListening: false,
      hasError: false,
    }),
    true
  );
  assert.equal(
    canResumeHandsFreeListening({
      continuousMode: true,
      mounted: true,
      isAsking: false,
      isListening: false,
      hasError: true,
    }),
    false
  );
  assert.equal(
    canResumeHandsFreeListening({
      continuousMode: false,
      mounted: true,
      isAsking: false,
      isListening: false,
      hasError: false,
    }),
    false
  );
});
