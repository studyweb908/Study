import test from "node:test";
import assert from "node:assert/strict";
import {
  applyLiveSessionAction,
  computeGroupIsActive,
  computeLiveSessionRemainingSeconds,
  createDefaultLiveSession,
  prunePresenceList,
  rankChallengeSubmissions,
  stripChallengeAnswerKeys,
  upsertPresenceEntry,
  type GroupQuizChallenge,
} from "./group-room";

test("live session timer state transitions calculate exact remaining seconds", () => {
  const now = 1_700_000_000_000;
  const idle = createDefaultLiveSession();
  assert.equal(computeLiveSessionRemainingSeconds(idle, now), 25 * 60);

  const started = applyLiveSessionAction(idle, {
    action: "start",
    userId: "u1",
    userName: "Alex",
    durationMinutes: 30,
    nowMs: now,
  });
  assert.equal(started.status, "running");
  assert.equal(started.targetEndMs, now + 30 * 60 * 1000);
  assert.equal(computeLiveSessionRemainingSeconds(started, now + 10_000), 30 * 60 - 10);

  const paused = applyLiveSessionAction(started, {
    action: "pause",
    userId: "u1",
    userName: "Alex",
    nowMs: now + 10_000,
  });
  assert.equal(paused.status, "paused");
  assert.equal(paused.remainingSecondsOnPause, 30 * 60 - 10);
  assert.equal(computeLiveSessionRemainingSeconds(paused, now + 500_000), 30 * 60 - 10);

  const resumed = applyLiveSessionAction(paused, {
    action: "resume",
    userId: "u2",
    userName: "Sam",
    nowMs: now + 20_000,
  });
  assert.equal(resumed.status, "running");
  assert.deepEqual(resumed.participantIds, ["u1", "u2"]);
  assert.equal(resumed.targetEndMs, now + 20_000 + (30 * 60 - 10) * 1000);
});

test("presence pruning drops stale entries and respects explicit leave", () => {
  const now = 1_700_000_000_000;
  const list = [
    {
      userId: "u1",
      userName: "Alex",
      status: "online" as const,
      lastSeenAt: new Date(now - 120_000).toISOString(),
    },
    {
      userId: "u2",
      userName: "Maya",
      status: "studying" as const,
      lastSeenAt: new Date(now - 15_000).toISOString(),
    },
  ];
  const pruned = prunePresenceList(list, now);
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].userId, "u2");

  const updated = upsertPresenceEntry(pruned, {
    userId: "u3",
    userName: "Priya",
    status: "in_quiz",
    nowMs: now,
  });
  assert.deepEqual(
    updated.map((p) => p.userId),
    ["u3", "u2"]
  );

  const afterLeave = upsertPresenceEntry(updated, {
    userId: "u3",
    userName: "Priya",
    action: "leave",
    nowMs: now + 1000,
  });
  assert.deepEqual(
    afterLeave.map((p) => p.userId),
    ["u2"]
  );
});

test("challenge leaderboard ranks by highest score then fastest time and strips keys", () => {
  const ranked = rankChallengeSubmissions([
    {
      userId: "u1",
      userName: "Alex",
      score: 85,
      correctCount: 4,
      totalQuestions: 5,
      durationSeconds: 42,
      submittedAt: "2026-01-01T10:00:00.000Z",
    },
    {
      userId: "u2",
      userName: "Maya",
      score: 85,
      correctCount: 4,
      totalQuestions: 5,
      durationSeconds: 29,
      submittedAt: "2026-01-01T10:02:00.000Z",
    },
    {
      userId: "u3",
      userName: "Liam",
      score: 100,
      correctCount: 5,
      totalQuestions: 5,
      durationSeconds: 60,
      submittedAt: "2026-01-01T10:05:00.000Z",
    },
  ]);
  assert.deepEqual(
    ranked.map((r) => r.userId),
    ["u3", "u2", "u1"]
  );

  const challenge: GroupQuizChallenge = {
    id: "c1",
    title: "Neuroscience",
    difficulty: "Medium",
    createdByUserId: "u1",
    createdByName: "Alex",
    createdAt: "2026-01-01T09:00:00.000Z",
    questions: [
      {
        id: "q1",
        type: "mcq",
        prompt: "What carries action potentials?",
        options: ["Axon", "Dendrite"],
        answer: "Axon",
        explanation: "Axons conduct action potentials away from the soma.",
      },
    ],
    submissions: ranked,
  };
  const stripped = stripChallengeAnswerKeys(challenge);
  assert.equal(stripped.questions[0].answer, undefined);
  assert.equal(stripped.questions[0].explanation, undefined);
  assert.equal(stripped.submissions[0].userId, "u3");
});

test("computeGroupIsActive distinguishes live or recent groups from quiet groups", () => {
  const now = 1_700_000_000_000;
  const old = new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString();

  assert.equal(
    computeGroupIsActive({ updatedAt: old, tasks: [{ status: "Done" }] }, now),
    false
  );
  assert.equal(
    computeGroupIsActive({ updatedAt: old, tasks: [{ status: "Pending" }] }, now),
    true
  );
});
