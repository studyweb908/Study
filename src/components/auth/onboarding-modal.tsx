"use client";

import { useState } from "react";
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
  Compass,
  GraduationCap,
  Loader2,
  LogOut,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { authApi } from "@/lib/api";
import { emitAuthToast } from "@/lib/auth-toast";
import {
  AI_TOOL_SUGGESTIONS,
  BLOCKER_SUGGESTIONS,
  EMPTY_ONBOARDING_VALUES,
  STUDYING_SUGGESTIONS,
  STUDYWEB_HELP_SUGGESTIONS,
  hasCommaSeparatedTag,
  shouldShowOnboarding,
  studyProfileToFormValues,
  toggleCommaSeparatedTag,
  validateOnboardingStep,
  type OnboardingFormValues,
} from "@/lib/onboarding-profile";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const STEP_META = [
  {
    step: 1 as const,
    title: "Tell us a little about yourself",
    subtitle: "We use this to personalize your StudyWeb experience.",
  },
  {
    step: 2 as const,
    title: "What are you working on right now?",
    subtitle: "Help us understand your current studies and biggest roadblock.",
  },
  {
    step: 3 as const,
    title: "How should StudyWeb support you?",
    subtitle: "Pick the tools and workflow that fit how you learn best.",
  },
];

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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!visible || !user) return null;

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
      setUser(updatedUser);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-heading"
      data-testid="onboarding-modal"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-md sm:p-6"
    >
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="glass-stage relative my-auto w-full max-w-2xl overflow-hidden rounded-3xl p-5 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--panel-divider)] pb-4">
          <div className="flex items-center gap-3">
            <BrandEmblem className="h-9 w-9 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                Welcome to StudyWeb, {firstName}
              </p>
              <h2
                id="onboarding-heading"
                className="text-lg font-bold tracking-tight text-foreground sm:text-xl"
              >
                {currentMeta.title}
              </h2>
              <p className="mt-0.5 text-xs text-muted sm:text-sm">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestLogout}
            aria-label="Sign out of account"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>

        {/* Step progress bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="grid flex-1 grid-cols-3 gap-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-colors duration-200",
                  idx <= step
                    ? "bg-[var(--primary)]"
                    : "bg-[var(--panel-border)]"
                )}
              />
            ))}
          </div>
          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-muted">
            Step {step} of 3
          </span>
        </div>

        {serverError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <AnimatePresence mode="wait" initial={false}>
            {step === 1 ? (
              <motion.div
                key="onboarding-step-1"
                initial={prefersReduced ? false : { opacity: 0, x: direction * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, x: direction * -14 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="onboarding-age"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Calendar className="h-4 w-4 text-[var(--primary)]" />
                    What&apos;s your age?
                  </label>
                  <Input
                    id="onboarding-age"
                    name="age"
                    type="number"
                    min={5}
                    max={120}
                    inputMode="numeric"
                    value={values.age}
                    onChange={(e) => updateField("age", e.target.value)}
                    placeholder="e.g. 19"
                    autoFocus
                  />
                  {errors.age ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.age}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="onboarding-location"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <MapPin className="h-4 w-4 text-[var(--primary)]" />
                    From where you are?
                  </label>
                  <Input
                    id="onboarding-location"
                    name="location"
                    type="text"
                    value={values.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="City, Country (e.g. Mumbai, India or Toronto, Canada)"
                  />
                  {errors.location ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.location}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="onboarding-school"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <GraduationCap className="h-4 w-4 text-[var(--primary)]" />
                    In which school you are?
                  </label>
                  <Input
                    id="onboarding-school"
                    name="school"
                    type="text"
                    value={values.school}
                    onChange={(e) => updateField("school", e.target.value)}
                    placeholder="School, College, or University name"
                  />
                  {errors.school ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.school}
                    </p>
                  ) : null}
                </div>
              </motion.div>
            ) : null}

            {step === 2 ? (
              <motion.div
                key="onboarding-step-2"
                initial={prefersReduced ? false : { opacity: 0, x: direction * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, x: direction * -14 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="onboarding-studying"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <BookOpen className="h-4 w-4 text-[var(--primary)]" />
                    What are you currently studying?
                  </label>
                  <Input
                    id="onboarding-studying"
                    name="studying"
                    type="text"
                    value={values.studying}
                    onChange={(e) => updateField("studying", e.target.value)}
                    placeholder="e.g. Computer Science, Grade 12 Biology, MBBS, SAT Prep"
                    autoFocus
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STUDYING_SUGGESTIONS.map((item) => {
                      const active =
                        values.studying.trim().toLowerCase() === item.toLowerCase();
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => updateField("studying", item)}
                          aria-pressed={active}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            active
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                          )}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  {errors.studying ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.studying}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="onboarding-blocker"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Compass className="h-4 w-4 text-[var(--primary)]" />
                    What is your biggest thing stopping you from studying?
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {BLOCKER_SUGGESTIONS.map((item) => {
                      const active =
                        values.biggestBlocker.trim().toLowerCase() ===
                        item.toLowerCase();
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => updateField("biggestBlocker", item)}
                          aria-pressed={active}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            active
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                          )}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <Textarea
                    id="onboarding-blocker"
                    name="biggestBlocker"
                    value={values.biggestBlocker}
                    onChange={(e) => updateField("biggestBlocker", e.target.value)}
                    placeholder="Choose above or describe what gets in your way..."
                    className="min-h-[82px]"
                  />
                  {errors.biggestBlocker ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.biggestBlocker}
                    </p>
                  ) : null}
                </div>
              </motion.div>
            ) : null}

            {step === 3 ? (
              <motion.div
                key="onboarding-step-3"
                initial={prefersReduced ? false : { opacity: 0, x: direction * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, x: direction * -14 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="onboarding-help"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                    How can StudyWeb help you?
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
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
                              toggleCommaSeparatedTag(values.studyWebHelp, item)
                            )
                          }
                          aria-pressed={active}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            active
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                          )}
                        >
                          {active ? <Check className="h-3 w-3" /> : null}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <Textarea
                    id="onboarding-help"
                    name="studyWebHelp"
                    value={values.studyWebHelp}
                    onChange={(e) => updateField("studyWebHelp", e.target.value)}
                    placeholder="Select options above or write how StudyWeb can help you succeed..."
                    className="min-h-[82px]"
                  />
                  {errors.studyWebHelp ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.studyWebHelp}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="onboarding-ai-tool"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Bot className="h-4 w-4 text-[var(--primary)]" />
                    Which AI tool you use for studying?
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {AI_TOOL_SUGGESTIONS.map((item) => {
                      const active = hasCommaSeparatedTag(
                        values.aiToolUsed,
                        item
                      );
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            updateField(
                              "aiToolUsed",
                              item === "None yet"
                                ? "None yet"
                                : toggleCommaSeparatedTag(
                                    values.aiToolUsed === "None yet"
                                      ? ""
                                      : values.aiToolUsed,
                                    item
                                  )
                            )
                          }
                          aria-pressed={active}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            active
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
                          )}
                        >
                          {active ? <Check className="h-3 w-3" /> : null}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <Input
                    id="onboarding-ai-tool"
                    name="aiToolUsed"
                    type="text"
                    value={values.aiToolUsed}
                    onChange={(e) => updateField("aiToolUsed", e.target.value)}
                    placeholder="e.g. ChatGPT, Gemini, Claude, or None yet"
                  />
                  {errors.aiToolUsed ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {errors.aiToolUsed}
                    </p>
                  ) : null}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--panel-divider)] pt-4">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={saving}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : (
              <span className="text-xs text-muted">
                Saved to your StudyWeb profile
              </span>
            )}

            {step < 3 ? (
              <Button key="onboarding-continue-btn" type="button" onClick={handleNext}>
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                key="onboarding-submit-btn"
                type="submit"
                disabled={saving}
                data-testid="onboarding-submit-button"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving profile…
                  </>
                ) : (
                  <>
                    Save &amp; Enter StudyWeb
                    <Check className="h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
      </motion.div>
    </div>
  );
}
