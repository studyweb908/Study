import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_ONBOARDING_VALUES,
  hasCommaSeparatedTag,
  sanitizeStudyProfile,
  shouldShowOnboarding,
  studyProfileToFormValues,
  toggleCommaSeparatedTag,
  validateOnboardingProfile,
  validateOnboardingStep,
} from "./onboarding-profile";

test("shouldShowOnboarding triggers only for non-demo users with onboardingCompleted=false", () => {
  assert.equal(shouldShowOnboarding(null), false);
  assert.equal(
    shouldShowOnboarding({
      email: "demo@studymind.ai",
      preferences: { onboardingCompleted: false },
    }),
    false
  );
  assert.equal(
    shouldShowOnboarding({
      email: "student@example.com",
      preferences: {},
    }),
    false
  );
  assert.equal(
    shouldShowOnboarding({
      email: "student@example.com",
      preferences: { onboardingCompleted: true },
    }),
    false
  );
  assert.equal(
    shouldShowOnboarding({
      email: "newstudent@example.com",
      preferences: { onboardingCompleted: false },
    }),
    true
  );
  assert.equal(
    shouldShowOnboarding(
      {
        email: "newstudent@example.com",
        preferences: { onboardingCompleted: false },
      },
      { autostart: true }
    ),
    false
  );
});

test("validateOnboardingStep validates each step accurately", () => {
  const step1Empty = validateOnboardingStep(1, EMPTY_ONBOARDING_VALUES);
  assert.equal(step1Empty.valid, false);
  assert.ok(step1Empty.errors.age);
  assert.ok(step1Empty.errors.location);
  assert.ok(step1Empty.errors.school);

  const step1BadAge = validateOnboardingStep(1, {
    ...EMPTY_ONBOARDING_VALUES,
    age: "3",
    location: "Toronto, Canada",
    school: "University of Toronto",
  });
  assert.equal(step1BadAge.valid, false);
  assert.ok(step1BadAge.errors.age);

  const step1Valid = validateOnboardingStep(1, {
    ...EMPTY_ONBOARDING_VALUES,
    age: "20",
    location: "Toronto, Canada",
    school: "University of Toronto",
  });
  assert.equal(step1Valid.valid, true);
  assert.deepEqual(step1Valid.errors, {});
});

test("sanitizeStudyProfile normalizes whitespace, preserves completedAt, and rejects incomplete data", () => {
  const invalid = sanitizeStudyProfile({ age: "abc", location: "x" });
  assert.equal(invalid.valid, false);

  const valid = sanitizeStudyProfile(
    {
      age: "19",
      location: "  Mumbai,   India ",
      school: "  IIT Bombay ",
      studying: "Computer   Science",
      biggestBlocker: "Procrastination & distractions",
      studyWebHelp: "Generate practice quizzes, Summarize notes & PDFs",
      aiToolUsed: "Gemini",
    },
    "2026-01-01T00:00:00.000Z",
    "2026-02-01T00:00:00.000Z"
  );

  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.profile.age, 19);
    assert.equal(valid.profile.location, "Mumbai, India");
    assert.equal(valid.profile.school, "IIT Bombay");
    assert.equal(valid.profile.studying, "Computer Science");
    assert.equal(valid.profile.completedAt, "2026-01-01T00:00:00.000Z");
    assert.equal(valid.profile.updatedAt, "2026-02-01T00:00:00.000Z");

    const backToForm = studyProfileToFormValues(valid.profile);
    assert.equal(backToForm.age, "19");
    assert.equal(backToForm.aiToolUsed, "Gemini");
  }
});

test("validateOnboardingProfile checks all 7 fields together", () => {
  const res = validateOnboardingProfile({
    age: "21",
    location: "Austin, TX",
    school: "UT Austin",
    studying: "Biology",
    biggestBlocker: "Exam stress",
    studyWebHelp: "Flashcards and quizzes",
    aiToolUsed: "ChatGPT",
  });
  assert.equal(res.valid, true);
});

test("toggleCommaSeparatedTag adds and removes tags cleanly", () => {
  let value = "";
  value = toggleCommaSeparatedTag(value, "Summarize notes & PDFs");
  assert.equal(value, "Summarize notes & PDFs");
  assert.equal(hasCommaSeparatedTag(value, "Summarize notes & PDFs"), true);

  value = toggleCommaSeparatedTag(value, "Generate practice quizzes");
  assert.equal(value, "Summarize notes & PDFs, Generate practice quizzes");

  value = toggleCommaSeparatedTag(value, "Summarize notes & PDFs");
  assert.equal(value, "Generate practice quizzes");
  assert.equal(hasCommaSeparatedTag(value, "Summarize notes & PDFs"), false);
});
