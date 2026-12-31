"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Plus, Sparkles, Trash2, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import {
  ApiError,
  groupsApi,
  quizzesApi,
  type GroupQuizChallenge,
  type QuizRecord,
} from "@/lib/api";
import { getQuickChallengeTemplates } from "@/lib/group-room";
import { cn } from "@/lib/utils";

type LaunchMode = "template" | "quiz" | "custom" | "ai_topic";

type CustomDraftQuestion = {
  type: "mcq" | "true_false";
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
};

function makeEmptyQuestion(): CustomDraftQuestion {
  return {
    type: "mcq",
    prompt: "",
    options: ["", "", "", ""],
    answer: "",
    explanation: "",
  };
}

export function ChallengeLauncherModal({
  open,
  groupId,
  onClose,
  onCreated,
}: {
  open: boolean;
  groupId: string;
  onClose: () => void;
  onCreated: (challenges: GroupQuizChallenge[], created: GroupQuizChallenge) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<LaunchMode>("template");
  const [templates] = useState(() => getQuickChallengeTemplates());
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => getQuickChallengeTemplates()[0]?.id || ""
  );
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [customQuestions, setCustomQuestions] = useState<CustomDraftQuestion[]>([
    makeEmptyQuestion(),
  ]);
  const [aiTopic, setAiTopic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const [quotaBlocked, setQuotaBlocked] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setQuotaBlocked(false);
    setLoadingQuizzes(true);
    quizzesApi
      .list()
      .then(({ quizzes: list }) => {
        setQuizzes(list);
        if (list.length > 0) {
          setSelectedQuizId((prev) => prev || list[0]._id);
        }
      })
      .catch(() => setQuizzes([]))
      .finally(() => setLoadingQuizzes(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  async function handleLaunch() {
    setError("");
    setSubmitting(true);
    try {
      let res: { challenge: GroupQuizChallenge; challenges: GroupQuizChallenge[] };
      if (mode === "template") {
        res = await groupsApi.createChallenge(groupId, {
          mode: "template",
          templateId: selectedTemplateId,
          title: customTitle.trim() || undefined,
        });
      } else if (mode === "quiz") {
        if (!selectedQuizId) {
          setError("Select one of your saved quizzes first.");
          setSubmitting(false);
          return;
        }
        res = await groupsApi.createChallenge(groupId, {
          mode: "quiz",
          sourceQuizId: selectedQuizId,
          title: customTitle.trim() || undefined,
        });
      } else if (mode === "ai_topic") {
        if (aiTopic.trim().length < 3) {
          setError("Enter a topic of at least 3 characters.");
          setSubmitting(false);
          return;
        }
        res = await groupsApi.createChallenge(groupId, {
          mode: "ai_topic",
          topic: aiTopic.trim(),
          title: customTitle.trim() || undefined,
          difficulty,
        });
      } else {
        const cleaned = customQuestions
          .filter((q) => q.prompt.trim().length >= 4 && q.answer.trim().length >= 1)
          .map((q) => {
            if (q.type === "true_false") {
              return {
                type: "true_false",
                prompt: q.prompt.trim(),
                options: ["True", "False"],
                answer: q.answer.trim(),
                explanation: q.explanation.trim(),
              };
            }
            const opts = q.options.map((o) => o.trim()).filter(Boolean);
            return {
              type: "mcq",
              prompt: q.prompt.trim(),
              options: opts,
              answer: q.answer.trim(),
              explanation: q.explanation.trim(),
            };
          });
        if (cleaned.length === 0) {
          setError("Add at least 1 complete question with a prompt and answer.");
          setSubmitting(false);
          return;
        }
        res = await groupsApi.createChallenge(groupId, {
          mode: "custom",
          title: customTitle.trim() || "Custom Group Challenge",
          difficulty,
          questions: cleaned,
        });
      }
      onCreated(res.challenges, res.challenge);
      setCustomTitle("");
      setAiTopic("");
      setCustomQuestions([makeEmptyQuestion()]);
      onClose();
    } catch (e) {
      const hitQuota =
        e instanceof ApiError && (e.status === 429 || Boolean(e.quotaExceeded));
      setQuotaBlocked(hitQuota);
      setError(e instanceof Error ? e.message : "Could not launch challenge");
    } finally {
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          data-section="groups"
          className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-launcher-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 my-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="challenge-launcher-title"
                    className="text-base font-semibold text-foreground"
                  >
                    Launch Shared Quiz Challenge
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Everyone answers the same question set and ranks by score and speed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                disabled={submitting}
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <SlidingTabs<LaunchMode>
                layoutId="challenge-launcher-mode"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError("");
                  setQuotaBlocked(false);
                }}
                size="sm"
                className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto"
                ariaLabel="Challenge creation mode"
                items={[
                  { value: "template", label: "Starter Drill" },
                  { value: "quiz", label: "Saved Quiz" },
                  { value: "custom", label: "Custom" },
                  { value: "ai_topic", label: "AI Topic", icon: Sparkles },
                ]}
              />

              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">
                  Challenge title {mode === "custom" ? "" : "(optional override)"}
                </label>
                <Input
                  data-testid="challenge-title-input"
                  placeholder={
                    mode === "template"
                      ? "Leave blank to use drill title"
                      : mode === "quiz"
                        ? "Leave blank to use saved quiz title"
                        : "e.g. Chapter 4 Speed Round"
                  }
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                />
              </div>

              {mode === "template" ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-muted">
                    Choose an instant starter drill (no setup needed)
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {templates.map((tpl) => {
                      const active = tpl.id === selectedTemplateId;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          data-testid={`challenge-template-${tpl.id}`}
                          onClick={() => setSelectedTemplateId(tpl.id)}
                          className={cn(
                            "rounded-2xl border p-3.5 text-left transition",
                            active
                              ? "border-[var(--primary)] bg-[var(--accent-soft)]/50"
                              : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/50 hover:bg-[var(--panel-hover)]"
                          )}
                        >
                          <p className="text-sm font-semibold text-foreground">
                            {tpl.title}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {tpl.difficulty} · {tpl.questions.length} questions
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {mode === "quiz" ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted">
                    Pick a saved quiz from your library
                  </p>
                  {loadingQuizzes ? (
                    <p className="text-xs text-muted">Loading your saved quizzes…</p>
                  ) : quizzes.length === 0 ? (
                    <p className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 py-3 text-xs text-muted">
                      No saved quizzes yet. Pick Starter Drill, Custom, or create a quiz first.
                    </p>
                  ) : (
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {quizzes.map((q) => {
                        const active = q._id === selectedQuizId;
                        return (
                          <button
                            key={q._id}
                            type="button"
                            onClick={() => setSelectedQuizId(q._id)}
                            className={cn(
                              "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition",
                              active
                                ? "border-[var(--primary)] bg-[var(--accent-soft)]/50"
                                : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/40 hover:bg-[var(--panel-hover)]"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {q.title}
                              </p>
                              <p className="text-xs text-muted">
                                {q.difficulty} · {q.questions.length} questions
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {mode === "custom" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted">
                      Questions ({customQuestions.length}/15)
                    </span>
                    <div className="flex items-center gap-1.5 text-xs">
                      {(["Easy", "Medium", "Hard"] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDifficulty(lvl)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                            difficulty === lvl
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--panel-border)] text-muted hover:text-foreground"
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {customQuestions.map((q, qIndex) => (
                    <div
                      key={qIndex}
                      className="space-y-2.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/45 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-muted">
                          Question {qIndex + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Question ${qIndex + 1} type`}
                            value={q.type}
                            onChange={(e) => {
                              const nextType = e.target.value as "mcq" | "true_false";
                              setCustomQuestions((prev) =>
                                prev.map((item, idx) =>
                                  idx === qIndex
                                    ? {
                                        ...item,
                                        type: nextType,
                                        answer:
                                          nextType === "true_false" ? "True" : "",
                                      }
                                    : item
                                )
                              );
                            }}
                            className="h-8 rounded-lg border border-[var(--panel-border)] bg-[var(--input-bg)] px-2 text-xs text-foreground"
                          >
                            <option value="mcq">Multiple Choice</option>
                            <option value="true_false">True / False</option>
                          </select>
                          {customQuestions.length > 1 ? (
                            <button
                              type="button"
                              aria-label="Remove question"
                              onClick={() =>
                                setCustomQuestions((prev) =>
                                  prev.filter((_, idx) => idx !== qIndex)
                                )
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <Input
                        placeholder="Question prompt"
                        value={q.prompt}
                        onChange={(e) =>
                          setCustomQuestions((prev) =>
                            prev.map((item, idx) =>
                              idx === qIndex ? { ...item, prompt: e.target.value } : item
                            )
                          )
                        }
                      />

                      {q.type === "true_false" ? (
                        <div className="flex gap-2">
                          {["True", "False"].map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                setCustomQuestions((prev) =>
                                  prev.map((item, idx) =>
                                    idx === qIndex ? { ...item, answer: val } : item
                                  )
                                )
                              }
                              className={cn(
                                "flex-1 rounded-xl border py-2 text-xs font-semibold transition",
                                q.answer === val
                                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                                  : "border-[var(--panel-border)] text-muted hover:text-foreground"
                              )}
                            >
                              Correct: {val}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => {
                            const isAns = Boolean(opt.trim()) && q.answer === opt;
                            return (
                              <div key={optIdx} className="flex items-center gap-1.5">
                                <input
                                  type="radio"
                                  name={`custom-ans-${qIndex}`}
                                  aria-label={`Mark option ${optIdx + 1} correct`}
                                  checked={isAns}
                                  onChange={() =>
                                    setCustomQuestions((prev) =>
                                      prev.map((item, idx) =>
                                        idx === qIndex
                                          ? { ...item, answer: opt }
                                          : item
                                      )
                                    )
                                  }
                                />
                                <Input
                                  placeholder={`Option ${optIdx + 1}`}
                                  value={opt}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setCustomQuestions((prev) =>
                                      prev.map((item, idx) => {
                                        if (idx !== qIndex) return item;
                                        const nextOpts = [...item.options];
                                        const prevOpt = nextOpts[optIdx];
                                        nextOpts[optIdx] = nextVal;
                                        return {
                                          ...item,
                                          options: nextOpts,
                                          answer:
                                            item.answer === prevOpt || !item.answer
                                              ? nextVal
                                              : item.answer,
                                        };
                                      })
                                    );
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <Input
                        placeholder="Optional explanation shown after submission"
                        value={q.explanation}
                        onChange={(e) =>
                          setCustomQuestions((prev) =>
                            prev.map((item, idx) =>
                              idx === qIndex
                                ? { ...item, explanation: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                  ))}

                  {customQuestions.length < 15 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setCustomQuestions((prev) => [...prev, makeEmptyQuestion()])
                      }
                      className="w-full"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add another question
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {mode === "ai_topic" ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-muted">
                      Topic or chapter for 5 quick questions
                    </label>
                    <Textarea
                      placeholder="e.g. Cellular respiration and ATP yield"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      className="min-h-[84px]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">Difficulty:</span>
                    {(["Easy", "Medium", "Hard"] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficulty(lvl)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                          difficulty === lvl
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                            : "border-[var(--panel-border)] text-muted hover:text-foreground"
                        )}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-600 dark:text-red-400"
                >
                  <p>{error}</p>
                  {quotaBlocked ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Button asChild size="sm">
                        <Link href="/settings#plan-usage" onClick={onClose}>
                          Upgrade or Test Pro
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMode("template");
                          setError("");
                          setQuotaBlocked(false);
                        }}
                      >
                        Use Starter Drill Instead
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--panel-divider)] px-5 py-3.5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="submit-launch-challenge-btn"
                disabled={submitting}
                onClick={() => void handleLaunch()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Launching…
                  </>
                ) : (
                  "Launch Challenge"
                )}
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
