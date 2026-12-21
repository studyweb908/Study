import test from "node:test";
import assert from "node:assert/strict";
import {
  AGE_OPTIONS,
  AI_TOOL_OPTIONS,
  EMPTY_ONBOARDING_VALUES,
  formatStudyAge,
  getWelcomeBackStorageKey,
  hasCommaSeparatedTag,
  sanitizeStudyProfile,
  shouldShowOnboarding,
  shouldShowWelcomeBack,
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

test("validateOnboardingStep validates numeric ages, preset age bracket options, and step fields", () => {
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

  const step1BracketAge = validateOnboardingStep(1, {
    ...EMPTY_ONBOARDING_VALUES,
    age: AGE_OPTIONS[2].value, // "18–20"
    location: "Toronto, Ontario, Canada",
    school: "University of Toronto",
  });
  assert.equal(step1BracketAge.valid, true);
  assert.deepEqual(step1BracketAge.errors, {});

  const step1NumericAge = validateOnboardingStep(1, {
    ...EMPTY_ONBOARDING_VALUES,
    age: "20",
    location: "Toronto, Canada",
    school: "University of Toronto",
  });
  assert.equal(step1NumericAge.valid, true);
  assert.deepEqual(step1NumericAge.errors, {});
});

test("sanitizeStudyProfile normalizes whitespace, supports age brackets and integers, and preserves completedAt", () => {
  const invalid = sanitizeStudyProfile({ age: "abc", location: "x" });
  assert.equal(invalid.valid, false);

  const validNumeric = sanitizeStudyProfile(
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

  assert.equal(validNumeric.valid, true);
  if (validNumeric.valid) {
    assert.equal(validNumeric.profile.age, 19);
    assert.equal(formatStudyAge(validNumeric.profile.age), "19 years old");
    assert.equal(validNumeric.profile.location, "Mumbai, India");
    assert.equal(validNumeric.profile.school, "IIT Bombay");
    assert.equal(validNumeric.profile.studying, "Computer Science");
    assert.equal(validNumeric.profile.completedAt, "2026-01-01T00:00:00.000Z");
    assert.equal(validNumeric.profile.updatedAt, "2026-02-01T00:00:00.000Z");

    const backToForm = studyProfileToFormValues(validNumeric.profile);
    assert.equal(backToForm.age, "19");
    assert.equal(backToForm.aiToolUsed, "Gemini");
  }

  const validBracket = sanitizeStudyProfile({
    age: "21–24",
    location: "Austin, TX, United States",
    school: "UT Austin",
    studying: "Biology",
    biggestBlocker: "Exam stress",
    studyWebHelp: "Flashcards",
    aiToolUsed: AI_TOOL_OPTIONS[1].value,
  });
  assert.equal(validBracket.valid, true);
  if (validBracket.valid) {
    assert.equal(validBracket.profile.age, "21–24");
    assert.equal(formatStudyAge(validBracket.profile.age), "21–24 years old");
    assert.equal(studyProfileToFormValues(validBracket.profile).age, "21–24");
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

test("shouldShowWelcomeBack respects onboarding, autostart, and session dismissal", () => {
  const completedUser = {
    id: "user-123",
    email: "returning@example.com",
    preferences: { onboardingCompleted: true },
  };
  assert.equal(shouldShowWelcomeBack(completedUser), true);
  assert.equal(shouldShowWelcomeBack(completedUser, { autostart: true }), false);
  assert.equal(shouldShowWelcomeBack(completedUser, { onboardingVisible: true }), false);
  assert.equal(shouldShowWelcomeBack(completedUser, { alreadySeenInSession: true }), false);
  assert.equal(
    shouldShowWelcomeBack({
      id: "user-new",
      email: "new@example.com",
      preferences: { onboardingCompleted: false },
    }),
    false
  );
  assert.equal(getWelcomeBackStorageKey("user-123"), "studyweb_welcome_seen:user-123");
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
