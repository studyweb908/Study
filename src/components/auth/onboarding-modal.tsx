"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  GraduationCap,
  Loader2,
  LogOut,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { authApi, type ApiUser } from "@/lib/api";
import { emitAuthToast } from "@/lib/auth-toast";
import {
  AGE_OPTIONS,
  AI_TOOL_OPTIONS,
  BLOCKER_SUGGESTIONS,
  EMPTY_ONBOARDING_VALUES,
  STUDYING_SUGGESTIONS,
  STUDYWEB_HELP_SUGGESTIONS,
  getWelcomeBackStorageKey,
  hasCommaSeparatedTag,
  isPresetAgeOption,
  shouldShowOnboarding,
  studyProfileToFormValues,
  toggleCommaSeparatedTag,
  validateOnboardingStep,
  type OnboardingFormValues,
} from "@/lib/onboarding-profile";
import { LocationPicker } from "@/components/auth/location-picker";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const STEP_META = [
  {
    step: 1 as const,
    eyebrow: "Questions 1–3 of 7 · About You",
    title: "Tell us who you are and where you study",
    subtitle:
      "Pick your age group, country and city, and your school so StudyWeb feels built for you.",
  },
  {
    step: 2 as const,
    eyebrow: "Questions 4–5 of 7 · Your Focus",
    title: "What are you studying and what holds you back?",
    subtitle:
      "We tailor your planner, AI Tutor, and study workflow around your real goals and blockers.",
  },
  {
    step: 3 as const,
    eyebrow: "Questions 6–7 of 7 · Your Toolkit",
    title: "How should StudyWeb power your sessions?",
    subtitle:
      "Choose how StudyWeb can help most and which AI study tools you already like.",
  },
];

type WizardPhase = "questions" | "celebrating" | "exiting" | "done";

export function OnboardingModal() {
  const { user, setUser, requestLogout } = useAuth();
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();

  const autostart = searchParams.get("autostart") === "1";
  const visible = shouldShowOnboarding(user, { autostart });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [values, setValues] = useState<OnboardingFormValues>(() =>
    user?.preferences?.studyProfile
      ? studyProfileToFormValues(user.preferences.studyProfile)
      : { ...EMPTY_ONBOARDING_VALUES }
  );
  const [customAgeMode, setCustomAgeMode] = useState(() =>
    Boolean(values.age && !isPresetAgeOption(values.age))
  );
  const [customAiMode, setCustomAiMode] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [phase, setPhase] = useState<WizardPhase>("questions");
  const [completedUser, setCompletedUser] = useState<ApiUser | null>(null);

  useEffect(() => {
    if (phase !== "celebrating" || !completedUser) return;
    const holdTimer = window.setTimeout(
      () => {
        setPhase("exiting");
      },
      prefersReduced ? 350 : 1250
    );
    return () => window.clearTimeout(holdTimer);
  }, [phase, completedUser, prefersReduced]);

  useEffect(() => {
    if (phase !== "exiting" || !completedUser) return;
    const finishTimer = window.setTimeout(
      () => {
        try {
          sessionStorage.setItem(
            getWelcomeBackStorageKey(completedUser.id),
            "1"
          );
        } catch {
          // Ignore storage error
        }
        setPhase("done");
        setUser(completedUser);
      },
      prefersReduced ? 60 : 420
    );
    return () => window.clearTimeout(finishTimer);
  }, [phase, completedUser, prefersReduced, setUser]);

  if ((!visible && phase === "questions") || phase === "done" || !user) return null;

  const firstName = (user.name || "there").split(" ")[0];
  const currentMeta = STEP_META[step - 1];

  function updateField<K extends keyof OnboardingFormValues>(
    field: K,
    nextValue: OnboardingFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (serverError) setServerError(null);
  }

  function handleNext() {
    const check = validateOnboardingStep(step, values);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setServerError(null);
    if (step < 3) {
      setDirection(1);
      setStep((s) => (s + 1) as 1 | 2 | 3);
    }
  }

  function handleBack() {
    if (step > 1) {
      setErrors({});
      setServerError(null);
      setDirection(-1);
      setStep((s) => (s - 1) as 1 | 2 | 3);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }

    const check = validateOnboardingStep(3, values);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setServerError(null);
    setSaving(true);
    try {
      const { user: updatedUser } = await authApi.completeOnboarding(values);
      setCompletedUser(updatedUser);
      setPhase("celebrating");
      emitAuthToast({
        type: "success",
        title: "Study profile saved",
        message: "Your personalized StudyWeb workspace is ready.",
      });
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : "Could not save your onboarding details. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleSkipCelebration() {
    if (!completedUser) return;
    setPhase("exiting");
  }

  const aiKnownValues = new Set(AI_TOOL_OPTIONS.map((o) => o.value.toLowerCase()));
  const customAiTags = values.aiToolUsed
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !aiKnownValues.has(p.toLowerCase()));

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-heading"
      data-testid="onboarding-modal"
      initial={prefersReduced ? false : { opacity: 0 }}
      animate={
        phase === "exiting"
          ? prefersReduced
            ? { opacity: 0 }
            : { x: "-100%", opacity: 0 }
          : { x: 0, opacity: 1 }
      }
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-y-auto bg-[var(--background)] text-foreground"
    >
      {/* Full-screen luminous atmospheric backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="editorial-grid-bg absolute inset-0 opacity-65" />
        <div
          className="ambient-orb-a absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full blur-3xl"
          style={{ background: "var(--orb-1)" }}
        />
        <div
          className="ambient-orb-b absolute -bottom-32 -right-24 h-[460px] w-[460px] rounded-full blur-3xl"
          style={{ background: "var(--orb-2)" }}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 shrink-0 border-b border-[var(--panel-divider)] bg-[var(--surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-3.5 py-2.5 sm:gap-4 sm:px-8 sm:py-3.5">
          <div className="flex items-center gap-3">
            <BrandEmblem className="h-9 w-9 shrink-0" />
            <div>
              <span className="text-base font-bold tracking-tight text-foreground">
                StudyWeb
              </span>
              <span className="ml-2 hidden text-xs font-medium text-muted sm:inline">
                Student Setup
              </span>
            </div>
          </div>

          {phase === "questions" ? (
            <div className="flex items-center gap-3 sm:gap-5">
              <div className="hidden items-center gap-2 sm:flex">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "h-2 w-10 rounded-full transition-all duration-300",
                      idx < step
                        ? "bg-[var(--primary)]"
                        : idx === step
                          ? "w-14 bg-[var(--primary)]"
                          : "bg-[var(--panel-border)]"
                    )}
                  />
                ))}
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-muted">
                Step {step} / 3
              </span>
              <button
                type="button"
                onClick={requestLogout}
                aria-label="Sign out of account"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3 py-2 text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : null}
        </div>
      </header>

      {/* Main Full-Screen Stage */}
      <div className="relative z-10 flex flex-1 flex-col px-3 py-5 sm:px-8 sm:py-8">
        <div
          className={cn(
            "mx-auto w-full max-w-3xl",
            phase === "celebrating" || phase === "exiting" ? "my-auto" : "pt-1 pb-6"
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            {phase === "celebrating" || phase === "exiting" ? (
              <motion.div
                key="onboarding-celebration"
                data-testid="onboarding-completion-slide"
                initial={prefersReduced ? false : { opacity: 0, x: 56 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, x: -56 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="glass-stage rounded-3xl p-8 text-center sm:p-12"
              >
                <motion.div
                  initial={prefersReduced ? false : { scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary)]/15 text-[var(--primary)] ring-1 ring-[var(--primary)]/30"
                >
                  <CheckCircle2 className="h-9 w-9" />
                </motion.div>

                <p className="mt-5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                  Setup Complete
                </p>
                <h2
                  id="onboarding-heading"
                  className="font-display mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
                >
                  You&apos;re ready to fly, {firstName}.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
                  Your StudyWeb profile is locked in for{" "}
                  <span className="font-semibold text-foreground">
                    {values.studying}
                  </span>{" "}
                  in{" "}
                  <span className="font-semibold text-foreground">
                    {values.location}
                  </span>
                  . Launching your workspace…
                </p>

                <div className="mx-auto mt-6 h-1.5 w-64 overflow-hidden rounded-full bg-[var(--panel-border)]">
                  <motion.div
                    initial={{ x: "-100%" }}
                    animate={{ x: "0%" }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full w-full rounded-full bg-[var(--primary)]"
                  />
                </div>

                <div className="mt-7">
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleSkipCelebration}
                    data-testid="onboarding-enter-now"
                  >
                    Enter StudyWeb
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="onboarding-form-stage"
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="mb-6">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                    {currentMeta.eyebrow}
                  </p>
                  <h2
                    id="onboarding-heading"
                    className="font-display mt-2 text-balance text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl"
                  >
                    {currentMeta.title}
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
                    {currentMeta.subtitle}
                  </p>
                </div>

                {serverError ? (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{serverError}</span>
                  </div>
                ) : null}

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="glass-stage overflow-visible rounded-3xl p-4 sm:p-8"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {step === 1 ? (
                      <motion.div
                        key="onboarding-step-1"
                        initial={
                          prefersReduced
                            ? false
                            : { opacity: 0, x: direction * 44 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          prefersReduced
                            ? undefined
                            : { opacity: 0, x: direction * -44 }
                        }
                        transition={{
                          duration: 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="space-y-6"
                      >
                        {/* Q1: Age options */}
                        <div>
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                              <Calendar className="h-4 w-4 text-[var(--primary)]" />
                              What&apos;s your age?
                            </span>
                            <button
                              type="button"
                              onClick={() => setCustomAgeMode((prev) => !prev)}
                              className="inline-flex min-h-9 items-center text-xs font-semibold text-[var(--primary)] hover:underline"
                            >
                              {customAgeMode
                                ? "Use age group cards"
                                : "Enter exact age"}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:grid-cols-3">
                            {AGE_OPTIONS.map((option) => {
                              const active = values.age === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  data-testid={`age-option-${option.value}`}
                                  aria-pressed={active}
                                  onClick={() => {
                                    setCustomAgeMode(false);
                                    updateField("age", option.value);
                                  }}
                                  className={cn(
                                    "flex flex-col items-start rounded-2xl border px-4 py-3 text-left transition",
                                    active
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                                  )}
                                >
                                  <span className="flex w-full items-center justify-between text-sm font-bold">
                                    <span>{option.label}</span>
                                    {active ? (
                                      <Check className="h-4 w-4 shrink-0" />
                                    ) : null}
                                  </span>
                                  <span
                                    className={cn(
                                      "mt-0.5 text-[11px]",
                                      active
                                        ? "text-[var(--primary-fg)]/80"
                                        : "text-muted"
                                    )}
                                  >
                                    {option.detail}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {customAgeMode ? (
                            <div className="mt-3">
                              <Input
                                id="onboarding-age"
                                name="age"
                                type="number"
                                min={5}
                                max={120}
                                inputMode="numeric"
                                value={
                                  isPresetAgeOption(values.age) ? "" : values.age
                                }
                                onChange={(e) =>
                                  updateField("age", e.target.value)
                                }
                                placeholder="Type your exact age (e.g. 19)"
                                autoFocus
                              />
                            </div>
                          ) : null}

                          {errors.age ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.age}
                            </p>
                          ) : null}
                        </div>

                        {/* Q2: Country & City/State */}
                        <div>
                          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                            <MapPin className="h-4 w-4 text-[var(--primary)]" />
                            Where are you from?
                          </label>
                          <LocationPicker
                            value={values.location}
                            onChange={(nextLoc) =>
                              updateField("location", nextLoc)
                            }
                            error={errors.location}
                            idPrefix="onboarding-location"
                          />
                        </div>

                        {/* Q3: School */}
                        <div>
                          <label
                            htmlFor="onboarding-school"
                            className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"
                          >
                            <GraduationCap className="h-4 w-4 text-[var(--primary)]" />
                            Which school or college do you attend?
                          </label>
                          <Input
                            id="onboarding-school"
                            name="school"
                            type="text"
                            value={values.school}
                            onChange={(e) =>
                              updateField("school", e.target.value)
                            }
                            placeholder="School, College, or University name"
                          />
                          {errors.school ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.school}
                            </p>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}

                    {step === 2 ? (
                      <motion.div
                        key="onboarding-step-2"
                        initial={
                          prefersReduced
                            ? false
                            : { opacity: 0, x: direction * 44 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          prefersReduced
                            ? undefined
                            : { opacity: 0, x: direction * -44 }
                        }
                        transition={{
                          duration: 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="space-y-6"
                      >
                        {/* Q4: What are you studying */}
                        <div>
                          <label
                            htmlFor="onboarding-studying"
                            className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"
                          >
                            <BookOpen className="h-4 w-4 text-[var(--primary)]" />
                            What are you currently studying?
                          </label>
                          <div className="mb-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-4">
                            {STUDYING_SUGGESTIONS.map((item) => {
                              const active =
                                values.studying.trim().toLowerCase() ===
                                item.toLowerCase();
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => updateField("studying", item)}
                                  aria-pressed={active}
                                  className={cn(
                                    "flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition",
                                    active
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                                  )}
                                >
                                  <span className="truncate">{item}</span>
                                  {active ? (
                                    <Check className="h-3.5 w-3.5 shrink-0" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                          <Input
                            id="onboarding-studying"
                            name="studying"
                            type="text"
                            value={values.studying}
                            onChange={(e) =>
                              updateField("studying", e.target.value)
                            }
                            placeholder="Or type your exact degree, course, or exam (e.g. Grade 12 Biology, MBBS)"
                          />
                          {errors.studying ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.studying}
                            </p>
                          ) : null}
                        </div>

                        {/* Q5: Biggest blocker */}
                        <div>
                          <label
                            htmlFor="onboarding-blocker"
                            className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"
                          >
                            <Compass className="h-4 w-4 text-[var(--primary)]" />
                            What is the biggest obstacle holding your studying back?
                          </label>
                          <div className="mb-3 grid gap-2 sm:grid-cols-2">
                            {BLOCKER_SUGGESTIONS.map((item) => {
                              const active =
                                values.biggestBlocker.trim().toLowerCase() ===
                                item.toLowerCase();
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() =>
                                    updateField("biggestBlocker", item)
                                  }
                                  aria-pressed={active}
                                  className={cn(
                                    "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition",
                                    active
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                                  )}
                                >
                                  <span>{item}</span>
                                  {active ? (
                                    <Check className="h-4 w-4 shrink-0" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                          <Textarea
                            id="onboarding-blocker"
                            name="biggestBlocker"
                            value={values.biggestBlocker}
                            onChange={(e) =>
                              updateField("biggestBlocker", e.target.value)
                            }
                            placeholder="Selected above or explain what gets in your way…"
                            className="min-h-[76px]"
                          />
                          {errors.biggestBlocker ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.biggestBlocker}
                            </p>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}

                    {step === 3 ? (
                      <motion.div
                        key="onboarding-step-3"
                        initial={
                          prefersReduced
                            ? false
                            : { opacity: 0, x: direction * 44 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          prefersReduced
                            ? undefined
                            : { opacity: 0, x: direction * -44 }
                        }
                        transition={{
                          duration: 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="space-y-6"
                      >
                        {/* Q6: How can StudyWeb help */}
                        <div>
                          <label
                            htmlFor="onboarding-help"
                            className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"
                          >
                            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                            How can StudyWeb help you?
                            <span className="text-xs font-normal text-muted">
                              (Select one or more)
                            </span>
                          </label>
                          <div className="mb-3 grid gap-2 sm:grid-cols-2">
                            {STUDYWEB_HELP_SUGGESTIONS.map((item) => {
                              const active = hasCommaSeparatedTag(
                                values.studyWebHelp,
                                item
                              );
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() =>
                                    updateField(
                                      "studyWebHelp",
                                      toggleCommaSeparatedTag(
                                        values.studyWebHelp,
                                        item
                                      )
                                    )
                                  }
                                  aria-pressed={active}
                                  className={cn(
                                    "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition",
                                    active
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                                  )}
                                >
                                  <span>{item}</span>
                                  {active ? (
                                    <Check className="h-4 w-4 shrink-0" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                          <Input
                            id="onboarding-help"
                            name="studyWebHelp"
                            type="text"
                            value={values.studyWebHelp}
                            onChange={(e) =>
                              updateField("studyWebHelp", e.target.value)
                            }
                            placeholder="Selected goals appear here — or add your own"
                          />
                          {errors.studyWebHelp ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.studyWebHelp}
                            </p>
                          ) : null}
                        </div>

                        {/* Q7: Which AI tool — Option Cards! */}
                        <div>
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                              <Bot className="h-4 w-4 text-[var(--primary)]" />
                              Which AI tool do you use for studying?
                            </span>
                            <span className="text-xs text-muted">
                              Pick any options
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:grid-cols-3">
                            {AI_TOOL_OPTIONS.map((tool) => {
                              const active = hasCommaSeparatedTag(
                                values.aiToolUsed,
                                tool.value
                              );
                              return (
                                <button
                                  key={tool.value}
                                  type="button"
                                  data-testid={`ai-tool-option-${tool.value}`}
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateField(
                                      "aiToolUsed",
                                      tool.value === "None yet"
                                        ? "None yet"
                                        : toggleCommaSeparatedTag(
                                            values.aiToolUsed === "None yet"
                                              ? ""
                                              : values.aiToolUsed,
                                            tool.value
                                          )
                                    )
                                  }
                                  className={cn(
                                    "flex flex-col items-start rounded-2xl border px-3.5 py-3 text-left transition",
                                    active
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                                  )}
                                >
                                  <span className="flex w-full items-center justify-between gap-1 text-xs font-bold">
                                    <span>{tool.label}</span>
                                    {active ? (
                                      <Check className="h-3.5 w-3.5 shrink-0" />
                                    ) : null}
                                  </span>
                                  <span
                                    className={cn(
                                      "mt-0.5 text-[11px] leading-snug",
                                      active
                                        ? "text-[var(--primary-fg)]/80"
                                        : "text-muted"
                                    )}
                                  >
                                    {tool.detail}
                                  </span>
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              data-testid="ai-tool-option-other"
                              aria-pressed={customAiMode || customAiTags.length > 0}
                              onClick={() => setCustomAiMode((prev) => !prev)}
                              className={cn(
                                "flex flex-col items-start rounded-2xl border px-3.5 py-3 text-left transition",
                                customAiMode || customAiTags.length > 0
                                  ? "border-[var(--primary)] bg-[var(--section-tint)] text-foreground"
                                  : "border-dashed border-[var(--panel-border)] bg-[var(--surface-solid)]/60 text-foreground hover:border-[var(--section-border)]"
                              )}
                            >
                              <span className="text-xs font-bold">
                                Other AI tool
                              </span>
                              <span className="mt-0.5 text-[11px] text-muted">
                                Specify another tool
                              </span>
                            </button>
                          </div>

                          {customAiMode || customAiTags.length > 0 ? (
                            <div className="mt-3">
                              <Input
                                id="onboarding-ai-tool"
                                name="aiToolUsed"
                                type="text"
                                value={values.aiToolUsed}
                                onChange={(e) =>
                                  updateField("aiToolUsed", e.target.value)
                                }
                                placeholder="Type another AI tool you use (e.g. NotebookLM, Poe)"
                              />
                            </div>
                          ) : null}

                          {errors.aiToolUsed ? (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              {errors.aiToolUsed}
                            </p>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[var(--panel-divider)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                    {step > 1 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={handleBack}
                        disabled={saving}
                        className="w-full sm:w-auto"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </Button>
                    ) : (
                      <span className="text-center text-xs text-muted sm:text-left">
                        Saved securely to your StudyWeb profile
                      </span>
                    )}

                    {step < 3 ? (
                      <Button
                        key="onboarding-continue-btn"
                        type="button"
                        size="lg"
                        onClick={handleNext}
                        className="w-full sm:w-auto"
                      >
                        Continue
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        key="onboarding-submit-btn"
                        type="submit"
                        size="lg"
                        disabled={saving}
                        data-testid="onboarding-submit-button"
                        className="w-full sm:w-auto"
                      >
                        {saving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Saving profile…
                          </>
                        ) : (
                          <>
                            Complete Setup
                            <Check className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
