import { isDemoEmail } from "./demo-seed";

export type StudentStudyProfile = {
  age: number | string;
  location: string;
  school: string;
  studying: string;
  biggestBlocker: string;
  studyWebHelp: string;
  aiToolUsed: string;
  completedAt: string;
  updatedAt: string;
};

export type OnboardingFormValues = {
  age: string;
  location: string;
  school: string;
  studying: string;
  biggestBlocker: string;
  studyWebHelp: string;
  aiToolUsed: string;
};

export type OnboardingUserLike = {
  id?: string | null;
  email?: string | null;
  preferences?: {
    onboardingCompleted?: boolean;
    studyProfile?: Partial<StudentStudyProfile> | null;
  } | null;
} | null | undefined;

export const AGE_OPTIONS = [
  { value: "Under 16", label: "Under 16", detail: "Middle / early high school" },
  { value: "16–17", label: "16–17", detail: "High school / sixth form" },
  { value: "18–20", label: "18–20", detail: "Early university / college" },
  { value: "21–24", label: "21–24", detail: "Upper-year / grad prep" },
  { value: "25–29", label: "25–29", detail: "Graduate / professional" },
  { value: "30+", label: "30+", detail: "Lifelong learner" },
] as const;

export const ALLOWED_AGE_LABELS: readonly string[] = AGE_OPTIONS.map(
  (o) => o.value
);

export const STUDYING_SUGGESTIONS = [
  "Computer Science",
  "Medicine & Biology",
  "Engineering",
  "Business & Finance",
  "Mathematics",
  "High School",
  "Law",
  "Psychology",
] as const;

export const BLOCKER_SUGGESTIONS = [
  "Procrastination & distractions",
  "Trouble staying consistent",
  "Hard to understand complex topics",
  "Lack of time / busy schedule",
  "Exam stress & overwhelm",
  "Disorganized notes & materials",
] as const;

export const STUDYWEB_HELP_SUGGESTIONS = [
  "Summarize notes & PDFs",
  "Generate practice quizzes",
  "Build flashcards for recall",
  "Explain concepts with AI Tutor",
  "Plan daily study schedule",
  "Create visual mind maps",
] as const;

export const AI_TOOL_OPTIONS = [
  { value: "ChatGPT", label: "ChatGPT", detail: "Conversational Q&A and explanations" },
  { value: "Gemini", label: "Gemini", detail: "Multimodal Google study assistant" },
  { value: "Claude", label: "Claude", detail: "Long-form reading & writing" },
  { value: "Perplexity", label: "Perplexity", detail: "Cited web & paper research" },
  { value: "Copilot", label: "Microsoft Copilot", detail: "Docs & coding companion" },
  { value: "Notion AI", label: "Notion AI", detail: "Notes & workspace summaries" },
  { value: "DeepSeek", label: "DeepSeek", detail: "STEM & math problem solving" },
  { value: "None yet", label: "None yet", detail: "Starting fresh inside StudyWeb" },
] as const;

export const AI_TOOL_SUGGESTIONS = AI_TOOL_OPTIONS.map((o) => o.value);

export const EMPTY_ONBOARDING_VALUES: OnboardingFormValues = {
  age: "",
  location: "",
  school: "",
  studying: "",
  biggestBlocker: "",
  studyWebHelp: "",
  aiToolUsed: "",
};

function normalizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function isPresetAgeOption(value: string): boolean {
  const trimmed = value.trim();
  return ALLOWED_AGE_LABELS.includes(trimmed);
}

export function formatStudyAge(
  age: number | string | null | undefined
): string {
  if (typeof age === "number" && Number.isFinite(age)) {
    return `${age} years old`;
  }
  if (typeof age === "string" && age.trim()) {
    const trimmed = age.trim();
    if (/^\d+$/.test(trimmed)) return `${trimmed} years old`;
    if (trimmed === "Under 16" || trimmed === "30+") return trimmed;
    return `${trimmed} years old`;
  }
  return "";
}

export function studyProfileToFormValues(
  profile?: Partial<StudentStudyProfile> | null
): OnboardingFormValues {
  if (!profile) return { ...EMPTY_ONBOARDING_VALUES };
  let ageStr = "";
  if (typeof profile.age === "number" && Number.isFinite(profile.age)) {
    ageStr = String(profile.age);
  } else if (typeof profile.age === "string") {
    ageStr = profile.age.trim();
  }
  return {
    age: ageStr,
    location: typeof profile.location === "string" ? profile.location : "",
    school: typeof profile.school === "string" ? profile.school : "",
    studying: typeof profile.studying === "string" ? profile.studying : "",
    biggestBlocker:
      typeof profile.biggestBlocker === "string" ? profile.biggestBlocker : "",
    studyWebHelp:
      typeof profile.studyWebHelp === "string" ? profile.studyWebHelp : "",
    aiToolUsed: typeof profile.aiToolUsed === "string" ? profile.aiToolUsed : "",
  };
}

function validateAgeString(rawAge: string): string | null {
  const trimmed = rawAge.trim();
  if (!trimmed) {
    return "Please select an age range or enter your age.";
  }
  if (isPresetAgeOption(trimmed)) {
    return null;
  }
  const parsedAge = Number(trimmed);
  if (!Number.isInteger(parsedAge) || parsedAge < 5 || parsedAge > 120) {
    return "Please choose an age option or enter an age between 5 and 120.";
  }
  return null;
}

export function validateOnboardingStep(
  step: 1 | 2 | 3,
  values: OnboardingFormValues
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1) {
    const ageError = validateAgeString(values.age);
    if (ageError) {
      errors.age = ageError;
    }

    const location = normalizeText(values.location, 120);
    if (location.length < 2) {
      errors.location = "Please choose your country and city/state.";
    }

    const school = normalizeText(values.school, 160);
    if (school.length < 2) {
      errors.school = "Please enter your school, college, or university.";
    }
  }

  if (step === 2) {
    const studying = normalizeText(values.studying, 160);
    if (studying.length < 2) {
      errors.studying = "Please tell us what you are currently studying.";
    }

    const biggestBlocker = normalizeText(values.biggestBlocker, 300);
    if (biggestBlocker.length < 2) {
      errors.biggestBlocker =
        "Please share the biggest thing stopping you from studying.";
    }
  }

  if (step === 3) {
    const studyWebHelp = normalizeText(values.studyWebHelp, 300);
    if (studyWebHelp.length < 2) {
      errors.studyWebHelp = "Please select how StudyWeb can help you.";
    }

    const aiToolUsed = normalizeText(values.aiToolUsed, 120);
    if (aiToolUsed.length < 2) {
      errors.aiToolUsed =
        "Please choose an AI tool option (or select 'None yet').";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateOnboardingProfile(
  values: OnboardingFormValues
): { valid: boolean; errors: Record<string, string> } {
  const s1 = validateOnboardingStep(1, values);
  const s2 = validateOnboardingStep(2, values);
  const s3 = validateOnboardingStep(3, values);
  const errors = { ...s1.errors, ...s2.errors, ...s3.errors };
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeStudyProfile(
  input: unknown,
  existingCompletedAt?: string,
  nowIso = new Date().toISOString()
):
  | { valid: true; profile: StudentStudyProfile }
  | { valid: false; errors: Record<string, string> } {
  const raw =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};

  const values: OnboardingFormValues = {
    age:
      typeof raw.age === "number" && Number.isFinite(raw.age)
        ? String(raw.age)
        : typeof raw.age === "string"
          ? raw.age
          : "",
    location: typeof raw.location === "string" ? raw.location : "",
    school: typeof raw.school === "string" ? raw.school : "",
    studying: typeof raw.studying === "string" ? raw.studying : "",
    biggestBlocker:
      typeof raw.biggestBlocker === "string" ? raw.biggestBlocker : "",
    studyWebHelp: typeof raw.studyWebHelp === "string" ? raw.studyWebHelp : "",
    aiToolUsed: typeof raw.aiToolUsed === "string" ? raw.aiToolUsed : "",
  };

  const validation = validateOnboardingProfile(values);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors };
  }

  const trimmedAge = values.age.trim();
  const normalizedAge: number | string = isPresetAgeOption(trimmedAge)
    ? trimmedAge
    : Number(trimmedAge);

  return {
    valid: true,
    profile: {
      age: normalizedAge,
      location: normalizeText(values.location, 120),
      school: normalizeText(values.school, 160),
      studying: normalizeText(values.studying, 160),
      biggestBlocker: normalizeText(values.biggestBlocker, 300),
      studyWebHelp: normalizeText(values.studyWebHelp, 300),
      aiToolUsed: normalizeText(values.aiToolUsed, 120),
      completedAt: existingCompletedAt || nowIso,
      updatedAt: nowIso,
    },
  };
}

export function shouldShowOnboarding(
  user: OnboardingUserLike,
  options?: { autostart?: boolean }
): boolean {
  if (!user) return false;
  if (options?.autostart) return false;
  if (isDemoEmail(user.email)) return false;
  return user.preferences?.onboardingCompleted === false;
}

export function getWelcomeBackStorageKey(userId: string): string {
  return `studyweb_welcome_seen:${userId}`;
}

export function shouldShowWelcomeBack(
  user: OnboardingUserLike,
  options?: {
    autostart?: boolean;
    onboardingVisible?: boolean;
    alreadySeenInSession?: boolean;
  }
): boolean {
  if (!user) return false;
  if (options?.autostart) return false;
  if (options?.onboardingVisible) return false;
  if (options?.alreadySeenInSession) return false;
  if (shouldShowOnboarding(user)) return false;
  return true;
}

export function toggleCommaSeparatedTag(current: string, tag: string): string {
  const parts = current
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const exists = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
  const next = exists
    ? parts.filter((p) => p.toLowerCase() !== tag.toLowerCase())
    : [...parts, tag];
  return next.join(", ");
}

export function hasCommaSeparatedTag(current: string, tag: string): boolean {
  return current
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .includes(tag.toLowerCase());
}
