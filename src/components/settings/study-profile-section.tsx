"use client";

import { useEffect, useState } from "react";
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
  AI_TOOL_SUGGESTIONS,
  BLOCKER_SUGGESTIONS,
  STUDYING_SUGGESTIONS,
  STUDYWEB_HELP_SUGGESTIONS,
  hasCommaSeparatedTag,
  studyProfileToFormValues,
  toggleCommaSeparatedTag,
  validateOnboardingProfile,
  type OnboardingFormValues,
} from "@/lib/onboarding-profile";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function StudyProfileSection() {
  const { user, setUser } = useAuth();
  const profile = user?.preferences?.studyProfile;

  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<OnboardingFormValues>(() =>
    studyProfileToFormValues(profile)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!editing) {
      setValues(studyProfileToFormValues(profile));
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
    setValues(studyProfileToFormValues(profile));
    setErrors({});
    setErrorMessage("");
    setStatusMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    setValues(studyProfileToFormValues(profile));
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

  const profileFields = profile
    ? [
        {
          id: "age",
          label: "Age",
          value: `${profile.age} years old`,
          icon: Calendar,
        },
        {
          id: "location",
          label: "From",
          value: profile.location,
          icon: MapPin,
        },
        {
          id: "school",
          label: "School / University",
          value: profile.school,
          icon: GraduationCap,
        },
        {
          id: "studying",
          label: "Currently studying",
          value: profile.studying,
          icon: BookOpen,
        },
        {
          id: "aiToolUsed",
          label: "AI tool used for studying",
          value: profile.aiToolUsed,
          icon: Bot,
        },
        {
          id: "biggestBlocker",
          label: "Biggest thing stopping you from studying",
          value: profile.biggestBlocker,
          icon: Compass,
          wide: true,
        },
        {
          id: "studyWebHelp",
          label: "How StudyWeb can help you",
          value: profile.studyWebHelp,
          icon: Sparkles,
          wide: true,
        },
      ]
    : [];

  return (
    <section
      data-testid="study-profile-section"
      className="space-y-4 border-t border-[var(--panel-divider)] pt-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Student Study Profile
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Your background, current studies, challenges, and AI preferences.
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

      {editing ? (
        <form
          onSubmit={handleSave}
          noValidate
          data-testid="study-profile-edit-form"
          className="space-y-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-age"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                What&apos;s your age?
              </label>
              <Input
                id="profile-age"
                type="number"
                min={5}
                max={120}
                value={values.age}
                onChange={(e) => updateField("age", e.target.value)}
                placeholder="e.g. 19"
              />
              {errors.age ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.age}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="profile-location"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                From where you are?
              </label>
              <Input
                id="profile-location"
                type="text"
                value={values.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="City, Country"
              />
              {errors.location ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.location}
                </p>
              ) : null}
            </div>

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
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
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
                        "rounded-md border px-2 py-0.5 text-[11px] transition",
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
                        "rounded-lg border px-2 py-0.5 text-[11px] transition",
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
                className="min-h-[72px]"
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
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] transition",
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
              <Textarea
                id="profile-help"
                value={values.studyWebHelp}
                onChange={(e) => updateField("studyWebHelp", e.target.value)}
                placeholder="How would you like StudyWeb to support your learning?"
                className="min-h-[72px]"
              />
              {errors.studyWebHelp ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.studyWebHelp}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-ai-tool"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Which AI tool you use for studying?
              </label>
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {AI_TOOL_SUGGESTIONS.map((item) => {
                  const active = hasCommaSeparatedTag(values.aiToolUsed, item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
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
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] transition",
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
                id="profile-ai-tool"
                type="text"
                value={values.aiToolUsed}
                onChange={(e) => updateField("aiToolUsed", e.target.value)}
                placeholder="e.g. Gemini, ChatGPT, Claude, or None yet"
              />
              {errors.aiToolUsed ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.aiToolUsed}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={cancelEdit}
              disabled={saving}
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              data-testid="save-study-profile-button"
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
        </form>
      ) : profile ? (
        <div
          data-testid="study-profile-summary"
          className="grid gap-3 sm:grid-cols-2"
        >
          {profileFields.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                data-testid={`study-profile-item-${item.id}`}
                className={cn(
                  "rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-3.5 py-3",
                  item.wide && "sm:col-span-2"
                )}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                  <span>{item.label}</span>
                </div>
                <p className="mt-1 break-words text-sm font-medium text-foreground">
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 p-4 text-xs leading-relaxed text-muted">
          You haven&apos;t added your study profile answers yet. Click{" "}
          <span className="font-semibold text-foreground">Add study profile</span>{" "}
          above to share your school, study goals, and preferred tools.
        </div>
      )}
    </section>
  );
}
