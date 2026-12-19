import test from "node:test";
import assert from "node:assert/strict";
import {
  buildQuestionReviewTutorHref,
  buildWeakTopicTutorHref,
  computeWeakTopics,
  deriveTargetPracticeDifficulty,
} from "./weak-topics";

test("computeWeakTopics uses latest attempt so passed retakes clear weak topics", () => {
  const topics = computeWeakTopics([
    {
      _id: "q-passed",
      title: "Optics",
      difficulty: "Medium",
      attempts: [
        { score: 40, takenAt: "2026-12-10T10:00:00.000Z" },
        { score: 85, takenAt: "2026-12-12T10:00:00.000Z" },
      ],
    },
    {
      _id: "q-still-weak",
      title: "Thermodynamics",
      difficulty: "Hard",
      attempts: [
        { score: 80, takenAt: "2026-12-09T10:00:00.000Z" },
        { score: 52, takenAt: "2026-12-11T10:00:00.000Z" },
      ],
    },
  ]);

  assert.equal(topics.length, 1);
  assert.equal(topics[0]?.quizId, "q-still-weak");
  assert.equal(topics[0]?.score, 52);
  assert.equal(topics[0]?.attemptCount, 2);
});

test("computeWeakTopics deduplicates quiz ids and enriches workspace metadata", () => {
  const topics = computeWeakTopics(
    [
      {
        _id: "q1",
        title: "Cell Cycle",
        attempts: [{ score: 65, takenAt: "2026-12-10T10:00:00.000Z" }],
      },
      {
        _id: "q1",
        title: "Cell Cycle Duplicate",
        attempts: [{ score: 40, takenAt: "2026-12-10T10:00:00.000Z" }],
      },
      {
        _id: "q2",
        title: "Kinematics",
        attempts: [{ score: 35, takenAt: "2026-12-10T10:00:00.000Z" }],
      },
    ],
    {
      workspaceByQuizId: {
        q1: { workspaceId: "ws-bio", workspaceName: "AP Biology" },
        q2: { workspaceId: "ws-phys", workspaceName: "Physics" },
      },
    }
  );

  assert.equal(topics.length, 2);
  assert.equal(topics[0]?.quizId, "q2");
  assert.equal(topics[0]?.workspaceName, "Physics");
  assert.equal(topics[1]?.quizId, "q1");
  assert.equal(topics[1]?.workspaceId, "ws-bio");
});

test("deriveTargetPracticeDifficulty calibrates drill difficulty to score", () => {
  assert.equal(deriveTargetPracticeDifficulty(30, "Hard"), "Easy");
  assert.equal(deriveTargetPracticeDifficulty(58, "Hard"), "Medium");
  assert.equal(deriveTargetPracticeDifficulty(82, "Hard"), "Hard");
  assert.equal(deriveTargetPracticeDifficulty(undefined, "Easy"), "Easy");
});

test("buildWeakTopicTutorHref and buildQuestionReviewTutorHref encode workspace and prompt", () => {
  const topicHref = buildWeakTopicTutorHref({
    topic: "Wave Interference",
    score: 48,
    workspaceId: "ws-light",
  });
  assert.ok(topicHref.startsWith("/assistant?"));
  assert.ok(topicHref.includes("workspace=ws-light"));
  assert.ok(topicHref.includes("Wave+Interference"));
  assert.ok(topicHref.includes("48%25"));

  const qHref = buildQuestionReviewTutorHref({
    quizTitle: "Light Quiz",
    prompt: "What causes diffraction?",
    userAnswer: "Reflection",
    expectedAnswer: "Bending around obstacles",
    workspaceId: "ws-light",
  });
  assert.ok(qHref.includes("workspace=ws-light"));
  assert.ok(qHref.includes("ask=1"));
  assert.ok(qHref.includes("What+causes+diffraction"));
});
