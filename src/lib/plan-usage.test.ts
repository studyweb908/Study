import test from "node:test";
import assert from "node:assert/strict";
import {
  FREE_AI_DAILY_LIMIT,
  FREE_VOICE_DAILY_LIMIT,
  buildUpiPaymentUri,
  checkQuotaAllowance,
  consumeQuotaCounter,
  resolveEffectivePlanState,
  validateUpiUtr,
} from "./plan-usage";
import { generateQrMatrix } from "./qr-svg";

test("Free tier defaults to 5 AI and 2 Voice sessions per day and enforces cap", () => {
  const dateKey = "2026-12-27";
  let prefs: Record<string, unknown> = {};

  for (let i = 0; i < FREE_AI_DAILY_LIMIT; i++) {
    const before = resolveEffectivePlanState(prefs, dateKey);
    const check = checkQuotaAllowance(before, "ai");
    assert.equal(check.allowed, true);
    const consumed = consumeQuotaCounter(prefs, "ai", dateKey);
    prefs = consumed.nextPreferences;
  }

  const afterLimit = resolveEffectivePlanState(prefs, dateKey);
  const blocked = checkQuotaAllowance(afterLimit, "ai");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(afterLimit.used.ai, FREE_AI_DAILY_LIMIT);

  // Voice quota still available independently
  const voiceCheck = checkQuotaAllowance(afterLimit, "voice");
  assert.equal(voiceCheck.allowed, true);
  assert.equal(voiceCheck.remaining, FREE_VOICE_DAILY_LIMIT);
});

test("Usage counters reset automatically on a new day", () => {
  const day1 = "2026-12-27";
  const day2 = "2026-12-28";
  const prefs = {
    _usageCounters: { dateKey: day1, aiUsed: 5, voiceUsed: 2 },
  };
  const nextDaySummary = resolveEffectivePlanState(prefs, day2);
  assert.equal(nextDaySummary.used.ai, 0);
  assert.equal(nextDaySummary.used.voice, 0);
  assert.equal(nextDaySummary.remaining.ai, FREE_AI_DAILY_LIMIT);
  assert.equal(nextDaySummary.remaining.voice, FREE_VOICE_DAILY_LIMIT);
});

test("Demo Test Mode toggle unlocks unlimited quotas while keeping baseTier accurate", () => {
  const dateKey = "2026-12-27";
  const prefs = {
    plan: "free",
    demoTestTier: "pro",
    _usageCounters: { dateKey, aiUsed: 9, voiceUsed: 4 },
  };
  const summary = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(summary.baseTier, "free");
  assert.equal(summary.tier, "pro");
  assert.equal(checkQuotaAllowance(summary, "ai").allowed, true);
  assert.equal(checkQuotaAllowance(summary, "voice").allowed, true);
  assert.equal(summary.remaining.ai, null);
});

test("Pending UPI UTR request preserves idempotencyKey and never auto-unlocks Pro tier", () => {
  const prefs = {
    plan: "free",
    _upiRequests: [
      {
        id: "upi_1",
        utr: "432198765432",
        planId: "pro",
        planLabel: "Pro Student",
        billingCycle: "monthly",
        amountInr: 299,
        status: "pending_verification",
        idempotencyKey: "order_key_12345",
        submittedAt: "2026-12-27T05:00:00.000Z",
      },
    ],
  };
  const summary = resolveEffectivePlanState(prefs, "2026-12-27");
  assert.equal(summary.tier, "free");
  assert.equal(summary.pendingUpgrade, true);
  assert.equal(summary.upiRequests.length, 1);
  assert.equal(summary.upiRequests[0]?.status, "pending_verification");
  assert.equal(summary.upiRequests[0]?.idempotencyKey, "order_key_12345");
});

test("UTR validator and UPI URI builder format valid payloads", () => {
  assert.equal(validateUpiUtr("123").valid, false);
  assert.equal(validateUpiUtr(" 4321 9876 5432 ").cleaned, "432198765432");
  assert.equal(validateUpiUtr(" 4321 9876 5432 ").valid, true);

  const uri = buildUpiPaymentUri({
    upiId: "study@okaxis",
    payeeName: "StudyWeb",
    amountInr: 299,
    note: "Pro Monthly",
  });
  assert.match(uri, /^upi:\/\/pay\?pa=study%40okaxis&pn=StudyWeb&am=299\.00&cu=INR/);
});

test("Offline QR generator encodes UPI URIs cleanly with finder squares", () => {
  const uri = buildUpiPaymentUri({
    upiId: "study@okaxis",
    payeeName: "StudyWeb",
    amountInr: 299,
    note: "Pro Monthly",
  });
  const matrix = generateQrMatrix(uri);
  assert.equal(matrix.length >= 29, true);
  assert.equal(matrix.length, matrix[0]?.length);
  // Top-left finder corners are dark
  assert.equal(matrix[0][0], true);
  assert.equal(matrix[0][6], true);
  assert.equal(matrix[6][0], true);
  assert.equal(matrix[1][1], false);
});

test("Bonus AI and Voice credits extend free tier after daily cap and decrement only after daily limit", () => {
  const dateKey = "2026-12-28";
  let prefs: Record<string, unknown> = {
    plan: "free",
    _bonusAiCredits: 2,
    _bonusVoiceCredits: 1,
  };

  // Daily 5 AI calls use daily counter first, leaving bonusAiCredits untouched
  for (let i = 0; i < FREE_AI_DAILY_LIMIT; i++) {
    const before = resolveEffectivePlanState(prefs, dateKey);
    assert.equal(before.bonusAiCredits, 2);
    assert.equal(before.remaining.ai, FREE_AI_DAILY_LIMIT - i + 2);
    assert.equal(checkQuotaAllowance(before, "ai").allowed, true);
    prefs = consumeQuotaCounter(prefs, "ai", dateKey).nextPreferences;
  }

  const afterDaily = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(afterDaily.used.ai, FREE_AI_DAILY_LIMIT);
  assert.equal(afterDaily.bonusAiCredits, 2);
  assert.equal(afterDaily.remaining.ai, 2);
  assert.equal(checkQuotaAllowance(afterDaily, "ai").allowed, true);

  // Next 2 AI calls consume bonusAiCredits
  prefs = consumeQuotaCounter(prefs, "ai", dateKey).nextPreferences;
  const afterBonus1 = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(afterBonus1.used.ai, FREE_AI_DAILY_LIMIT);
  assert.equal(afterBonus1.bonusAiCredits, 1);
  assert.equal(afterBonus1.remaining.ai, 1);

  prefs = consumeQuotaCounter(prefs, "ai", dateKey).nextPreferences;
  const afterBonus2 = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(afterBonus2.bonusAiCredits, 0);
  assert.equal(afterBonus2.remaining.ai, 0);
  assert.equal(checkQuotaAllowance(afterBonus2, "ai").allowed, false);

  // Voice bonus works independently after 2 daily voice sessions
  for (let i = 0; i < FREE_VOICE_DAILY_LIMIT; i++) {
    prefs = consumeQuotaCounter(prefs, "voice", dateKey).nextPreferences;
  }
  const beforeVoiceBonus = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(beforeVoiceBonus.used.voice, FREE_VOICE_DAILY_LIMIT);
  assert.equal(beforeVoiceBonus.bonusVoiceCredits, 1);
  assert.equal(checkQuotaAllowance(beforeVoiceBonus, "voice").allowed, true);

  prefs = consumeQuotaCounter(prefs, "voice", dateKey).nextPreferences;
  const afterVoiceBonus = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(afterVoiceBonus.bonusVoiceCredits, 0);
  assert.equal(checkQuotaAllowance(afterVoiceBonus, "voice").allowed, false);
});

test("Pro tier stays unlimited and never decrements bonus credits", () => {
  const dateKey = "2026-12-28";
  let prefs: Record<string, unknown> = {
    plan: "pro",
    _usageCounters: { dateKey, aiUsed: 8, voiceUsed: 4 },
    _bonusAiCredits: 5,
    _bonusVoiceCredits: 3,
  };

  prefs = consumeQuotaCounter(prefs, "ai", dateKey).nextPreferences;
  prefs = consumeQuotaCounter(prefs, "voice", dateKey).nextPreferences;
  const summary = resolveEffectivePlanState(prefs, dateKey);
  assert.equal(summary.tier, "pro");
  assert.equal(summary.used.ai, 9);
  assert.equal(summary.used.voice, 5);
  assert.equal(summary.remaining.ai, null);
  assert.equal(summary.remaining.voice, null);
  assert.equal(summary.bonusAiCredits, 5);
  assert.equal(summary.bonusVoiceCredits, 3);
  assert.equal(checkQuotaAllowance(summary, "ai").allowed, true);
  assert.equal(checkQuotaAllowance(summary, "voice").allowed, true);
});

test("Invalid or negative bonus credits sanitize cleanly to 0 and verified UPI clears pendingUpgrade", () => {
  const summary = resolveEffectivePlanState(
    {
      plan: "pro",
      _bonusAiCredits: -4,
      _bonusVoiceCredits: "bad-value",
      _upiRequests: [
        {
          id: "upi_1",
          utr: "987654321012",
          planId: "pro",
          billingCycle: "monthly",
          amountInr: 299,
          status: "approved",
          submittedAt: "2026-12-28T01:00:00.000Z",
        },
      ],
    },
    "2026-12-28"
  );
  assert.equal(summary.bonusAiCredits, 0);
  assert.equal(summary.bonusVoiceCredits, 0);
  assert.equal(summary.upiRequests[0]?.status, "verified");
  assert.equal(summary.pendingUpgrade, false);
});

