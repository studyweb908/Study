"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  Bot,
  Calendar,
  Check,
  Compass,
  GraduationCap,
  Loader2,
  MapPin,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { authApi } from "@/lib/api";
import {
  AGE_OPTIONS,
  AI_TOOL_OPTIONS,
  BLOCKER_SUGGESTIONS,
  STUDYING_SUGGESTIONS,
  STUDYWEB_HELP_SUGGESTIONS,
  formatStudyAge,
  hasCommaSeparatedTag,
  isPresetAgeOption,
  studyProfileToFormValues,
  toggleCommaSeparatedTag,
  validateOnboardingProfile,
  type OnboardingFormValues,
} from "@/lib/onboarding-profile";
import { LocationPicker } from "@/components/auth/location-picker";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function StudyProfileSection() {
  const prefersReduced = useReducedMotion();
  const { user, setUser } = useAuth();
  const profile = user?.preferences?.studyProfile;

  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<OnboardingFormValues>(() =>
    studyProfileToFormValues(profile)
  );
  const [customAgeMode, setCustomAgeMode] = useState(() =>
    Boolean(values.age && !isPresetAgeOption(values.age))
  );
  const [customAiMode, setCustomAiMode] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!editing) {
      const next = studyProfileToFormValues(profile);
      setValues(next);
      setCustomAgeMode(Boolean(next.age && !isPresetAgeOption(next.age)));
    }
  }, [profile, editing]);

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
    if (errorMessage) setErrorMessage("");
  }

  function startEdit() {
    const next = studyProfileToFormValues(profile);
    setValues(next);
    setCustomAgeMode(Boolean(next.age && !isPresetAgeOption(next.age)));
    setCustomAiMode(false);
    setErrors({});
    setErrorMessage("");
    setStatusMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    const next = studyProfileToFormValues(profile);
    setValues(next);
    setCustomAgeMode(Boolean(next.age && !isPresetAgeOption(next.age)));
    setCustomAiMode(false);
    setErrors({});
    setErrorMessage("");
    setEditing(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    const check = validateOnboardingProfile(values);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const { user: updated } = await authApi.completeOnboarding(values);
      setUser(updated);
      setEditing(false);
      setStatusMessage("Your study profile has been saved.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not update your study profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const aiKnownValues = new Set(AI_TOOL_OPTIONS.map((o) => o.value.toLowerCase()));
  const customAiTags = values.aiToolUsed
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !aiKnownValues.has(p.toLowerCase()));

  const profileFields = profile
    ? [
        {
          id: "age",
          label: "Age",
          value: formatStudyAge(profile.age),
          icon: Calendar,
        },
        {
          id: "location",
          label: "From",
          value: profile.location || "",
          icon: MapPin,
        },
        {
          id: "school",
          label: "School / University",
          value: profile.school || "",
          icon: GraduationCap,
        },
        {
          id: "studying",
          label: "Currently studying",
          value: profile.studying || "",
          icon: BookOpen,
        },
        {
          id: "aiToolUsed",
          label: "AI tool used for studying",
          value: profile.aiToolUsed || "",
          icon: Bot,
        },
        {
          id: "biggestBlocker",
          label: "Biggest thing stopping you from studying",
          value: profile.biggestBlocker || "",
          icon: Compass,
          wide: true,
        },
        {
          id: "studyWebHelp",
          label: "How StudyWeb can help you",
          value: profile.studyWebHelp || "",
          icon: Sparkles,
          wide: true,
        },
      ]
    : [];

  const completedProfileCount = profileFields.filter(
    (item) => Boolean(item.value && item.value.trim())
  ).length;

  return (
    <section
      data-testid="study-profile-section"
      className="space-y-4 border-t border-[var(--panel-divider)] pt-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Student Study Profile
              </h3>
              {profile ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Check className="h-3 w-3" strokeWidth={2.6} />
                  {completedProfileCount}/{profileFields.length} set
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Your background, location, current studies, challenges, and AI preferences.
            </p>
          </div>
        </div>

        {!editing ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="edit-study-profile-button"
            onClick={startEdit}
            className="h-10 w-full sm:h-8 sm:w-auto"
          >
            <Pencil className="h-3.5 w-3.5" />
            {profile ? "Edit study profile" : "Add study profile"}
          </Button>
        ) : null}
      </div>

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
      {editing ? (
        <motion.form
          key="study-profile-form"
          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          onSubmit={handleSave}
          noValidate
          data-testid="study-profile-edit-form"
          className="space-y-5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:p-5"
        >
          {/* Age Option Cards + Optional Exact Age */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">
                What&apos;s your age?
              </span>
              <button
                type="button"
                onClick={() => setCustomAgeMode((prev) => !prev)}
                className="min-h-8 text-[11px] font-semibold text-[var(--primary)] hover:underline"
              >
                {customAgeMode ? "Use age group cards" : "Enter exact age"}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 min-[340px]:grid-cols-3 sm:grid-cols-6">
              {AGE_OPTIONS.map((option) => {
                const active = values.age === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCustomAgeMode(false);
                      updateField("age", option.value);
                    }}
                    className={cn(
                      "min-h-10 rounded-xl border px-2 py-2 text-center text-xs font-semibold transition",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)]"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            {customAgeMode ? (
              <div className="mt-2">
                <Input
                  id="profile-age"
                  type="number"
                  min={5}
                  max={120}
                  value={isPresetAgeOption(values.age) ? "" : values.age}
                  onChange={(e) => updateField("age", e.target.value)}
                  placeholder="Exact age (e.g. 19)"
                  className="text-base sm:text-sm"
                />
              </div>
            ) : null}
            {errors.age ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.age}
              </p>
            ) : null}
          </div>

          {/* World Location Picker */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              From where you are?
            </label>
            <LocationPicker
              compact
              value={values.location}
              onChange={(nextLoc) => updateField("location", nextLoc)}
              error={errors.location}
              idPrefix="settings-location"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-school"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                In which school you are?
              </label>
              <Input
                id="profile-school"
                type="text"
                value={values.school}
                onChange={(e) => updateField("school", e.target.value)}
                placeholder="School, College, or University"
                className="text-base sm:text-sm"
              />
              {errors.school ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.school}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="profile-studying"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                What are you currently studying?
              </label>
              <Input
                id="profile-studying"
                type="text"
                value={values.studying}
                onChange={(e) => updateField("studying", e.target.value)}
                placeholder="Major, degree, or subjects"
                className="text-base sm:text-sm"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {STUDYING_SUGGESTIONS.slice(0, 4).map((item) => {
                  const active =
                    values.studying.trim().toLowerCase() === item.toLowerCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateField("studying", item)}
                      className={cn(
                        "min-h-8 rounded-md border px-2.5 py-1 text-[11px] transition sm:min-h-0 sm:px-2 sm:py-0.5",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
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

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-blocker"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                What is your biggest thing stopping you from studying?
              </label>
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {BLOCKER_SUGGESTIONS.map((item) => {
                  const active =
                    values.biggestBlocker.trim().toLowerCase() ===
                    item.toLowerCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateField("biggestBlocker", item)}
                      className={cn(
                        "min-h-9 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition sm:min-h-0",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <Textarea
                id="profile-blocker"
                value={values.biggestBlocker}
                onChange={(e) => updateField("biggestBlocker", e.target.value)}
                placeholder="What gets in the way of your studying?"
                className="min-h-[72px] text-base sm:text-sm"
              />
              {errors.biggestBlocker ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.biggestBlocker}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-help"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                How can StudyWeb help you?
              </label>
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {STUDYWEB_HELP_SUGGESTIONS.map((item) => {
                  const active = hasCommaSeparatedTag(values.studyWebHelp, item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateField(
                          "studyWebHelp",
                          toggleCommaSeparatedTag(values.studyWebHelp, item)
                        )
                      }
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition sm:min-h-0",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-muted hover:text-foreground"
                      )}
                    >
                      {active ? <Check className="h-3 w-3" /> : null}
                      {item}
                    </button>
                  );
                })}
              </div>
              <Input
                id="profile-help"
                type="text"
                value={values.studyWebHelp}
                onChange={(e) => updateField("studyWebHelp", e.target.value)}
                placeholder="How would you like StudyWeb to support your learning?"
                className="text-base sm:text-sm"
              />
              {errors.studyWebHelp ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.studyWebHelp}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-muted">
                Which AI tool you use for studying?
              </span>
              <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
                {AI_TOOL_OPTIONS.map((tool) => {
                  const active = hasCommaSeparatedTag(
                    values.aiToolUsed,
                    tool.value
                  );
                  return (
                    <button
                      key={tool.value}
                      type="button"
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
                        "flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition sm:min-h-0",
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:border-[var(--section-border)]"
                      )}
                    >
                      <span className="truncate">{tool.label}</span>
                      {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={customAiMode || customAiTags.length > 0}
                  onClick={() => setCustomAiMode((prev) => !prev)}
                  className={cn(
                    "min-h-11 rounded-xl border border-dashed px-3 py-2 text-left text-xs font-semibold transition sm:min-h-0",
                    customAiMode || customAiTags.length > 0
                      ? "border-[var(--primary)] bg-[var(--section-tint)] text-foreground"
                      : "border-[var(--panel-border)] bg-[var(--surface-solid)]/60 text-muted hover:text-foreground"
                  )}
                >
                  Other AI tool…
                </button>
              </div>
              {customAiMode || customAiTags.length > 0 ? (
                <div className="mt-2">
                  <Input
                    id="profile-ai-tool"
                    type="text"
                    value={values.aiToolUsed}
                    onChange={(e) => updateField("aiToolUsed", e.target.value)}
                    placeholder="Type any other AI study tool"
                    className="text-base sm:text-sm"
                  />
                </div>
              ) : null}
              {errors.aiToolUsed ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.aiToolUsed}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={cancelEdit}
              disabled={saving}
              className="h-10 w-full sm:h-8 sm:w-auto"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              data-testid="save-study-profile-button"
              className="h-10 w-full sm:h-8 sm:w-auto"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Save study profile
                </>
              )}
            </Button>
          </div>
        </motion.form>
      ) : profile ? (
        <motion.div
          key="study-profile-summary"
          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          data-testid="study-profile-summary"
          className="grid gap-3 sm:grid-cols-2"
        >
          {profileFields.map((item) => {
            const Icon = item.icon;
            const hasVal = Boolean(item.value && item.value.trim());
            return (
              <div
                key={item.id}
                data-testid={`study-profile-item-${item.id}`}
                className={cn(
                  "rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-3 transition-colors hover:border-[var(--section-border)]",
                  item.wide && "sm:col-span-2"
                )}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-muted">
                  <span className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                    <span>{item.label}</span>
                  </span>
                  {hasVal ? (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-sm font-medium text-foreground">
                  {item.value}
                </p>
              </div>
            );
          })}
        </motion.div>
      ) : (
        <motion.div
          key="study-profile-empty"
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 p-4 text-xs leading-relaxed text-muted"
        >
          You haven&apos;t added your study profile answers yet. Click{" "}
          <span className="font-semibold text-foreground">Add study profile</span>{" "}
          above to share your school, location, study goals, and preferred tools.
        </motion.div>
      )}
      </AnimatePresence>
    </section>
  );
}
