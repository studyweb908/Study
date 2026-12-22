/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Textarea } from "@/components/ui/input";
import { QuizPerformanceOverlay } from "@/components/quizzes/quiz-performance-overlay";
import { useAuth } from "@/components/providers/auth-provider";
import { formatRelativeTime } from "@/components/workspace/workspace-theme";
import { workspacesApi } from "@/lib/api";
import { loadChatThreads } from "@/lib/chat-history";
import { listQuizChatContextOptions, type QuizChatContextSummary } from "@/lib/quiz-chat-context";
import { buildMistakeExplanationSummary, extractMissedQuizItems } from "@/lib/quiz-retest";
import {
  QUIZ_QUESTION_TYPES,
  type QuizQuestionType,
  type WorkspaceNoteRecord,
  type WorkspaceQuizAttempt,
  type WorkspaceQuizQuestion,
  type WorkspaceQuizRecord,
  type WorkspaceSummaryRecord,
} from "@/lib/workspace-types";

type ManualDraftQuestion = {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  optionsText: string;
  matchPairsText: string;
  answer: string;
  explanation: string;
};

function createEmptyManualQuestion(): ManualDraftQuestion {
  return {
    id: `mq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "mcq",
    prompt: "",
    optionsText: "Option A\nOption B\nOption C\nOption D",
    matchPairsText: "Term 1=Definition 1\nTerm 2=Definition 2\nTerm 3=Definition 3",
    answer: "Option A",
    explanation: "",
  };
}

function getQuestionTypeLabel(type: QuizQuestionType): string {
  return QUIZ_QUESTION_TYPES.find((q) => q.value === type)?.label || type;
}

export function WorkspaceQuizzesSection({
  workspaceId,
  notes,
  summaries,
  quizzes,
  initialSelectedQuizId,
  prefillSource,
  onClearPrefill,
  onWorkspaceMutated,
}: {
  workspaceId: string;
  notes: WorkspaceNoteRecord[];
  summaries: WorkspaceSummaryRecord[];
  quizzes: WorkspaceQuizRecord[];
  initialSelectedQuizId?: string;
  prefillSource?: { noteId?: string; summaryId?: string } | null;
  onClearPrefill?: () => void;
  onWorkspaceMutated: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [creatorMode, setCreatorMode] = useState<"closed" | "ai" | "manual">(
    prefillSource ? "ai" : quizzes.length === 0 ? "ai" : "closed"
  );

  // AI Generator state
  const [sourceKind, setSourceKind] = useState<"notes" | "summary" | "text">(
    prefillSource?.summaryId
      ? "summary"
      : notes.length > 0
        ? "notes"
        : summaries.length > 0
          ? "summary"
          : "text"
  );
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(() =>
    prefillSource?.noteId ? [prefillSource.noteId] : notes.map((n) => n.id)
  );
  const [selectedSummaryId, setSelectedSummaryId] = useState<string>(
    prefillSource?.summaryId || summaries[0]?.id || ""
  );
  const [customText, setCustomText] = useState("");
  const [chatOptions, setChatOptions] = useState<QuizChatContextSummary[]>([]);
  const [selectedChatId, setSelectedChatId] = useState("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [questionCount, setQuestionCount] = useState(6);
  const [selectedTypes, setSelectedTypes] = useState<QuizQuestionType[]>([
    "mcq",
    "true_false",
    "fill_blank",
    "short",
    "match",
    "scenario",
    "conceptual",
  ]);
  const [aiTitle, setAiTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    if (!user?.id) {
      setChatOptions([]);
      return;
    }
    const opts = listQuizChatContextOptions(loadChatThreads(user.id));
    setChatOptions(opts);
  }, [user?.id]);

  const activeChatContext = useMemo(
    () => chatOptions.find((c) => c.threadId === selectedChatId) || null,
    [chatOptions, selectedChatId]
  );

  // Manual builder state
  const [manualTitle, setManualTitle] = useState("");
  const [manualDifficulty, setManualDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [manualQuestions, setManualQuestions] = useState<ManualDraftQuestion[]>([
    createEmptyManualQuestion(),
  ]);
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState("");

  // Active quiz & attempt state
  const [activeQuizId, setActiveQuizId] = useState<string>(
    initialSelectedQuizId || quizzes[0]?.id || ""
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [reviewAttempt, setReviewAttempt] = useState<WorkspaceQuizAttempt | null>(null);
  const [showPerformanceOverlay, setShowPerformanceOverlay] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<WorkspaceQuizRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [retestingMissed, setRetestingMissed] = useState(false);
  const [retestError, setRetestError] = useState("");

  const notesIdKey = notes.map((n) => n.id).join(",");

  useEffect(() => {
    const allIds = notesIdKey ? notesIdKey.split(",") : [];
    setSelectedNoteIds((prev) => {
      const validPrev = prev.filter((id) => allIds.includes(id));
      return validPrev.length > 0 ? validPrev : allIds;
    });
  }, [notesIdKey]);

  useEffect(() => {
    if (!prefillSource) return;
    queueMicrotask(() => {
      setCreatorMode("ai");
      if (prefillSource.summaryId) {
        setSourceKind("summary");
        setSelectedSummaryId(prefillSource.summaryId);
      } else if (prefillSource.noteId) {
        setSourceKind("notes");
        setSelectedNoteIds([prefillSource.noteId]);
      }
      onClearPrefill?.();
    });
  }, [prefillSource, onClearPrefill]);

  useEffect(() => {
    if (initialSelectedQuizId && quizzes.some((q) => q.id === initialSelectedQuizId)) {
      queueMicrotask(() => setActiveQuizId(initialSelectedQuizId));
    }
  }, [initialSelectedQuizId, quizzes]);

  const activeQuiz = useMemo(
    () => quizzes.find((q) => q.id === activeQuizId) || quizzes[0] || null,
    [quizzes, activeQuizId]
  );

  const missedItems = useMemo(() => {
    if (!activeQuiz || !reviewAttempt) return [];
    return extractMissedQuizItems(
      activeQuiz.questions,
      reviewAttempt.answers,
      reviewAttempt.results
    );
  }, [activeQuiz, reviewAttempt]);

  const selectQuiz = (quizId: string) => {
    setActiveQuizId(quizId);
    setAnswers({});
    setMatchSelections({});
    setSubmitError("");
    const found = quizzes.find((q) => q.id === quizId);
    setReviewAttempt(found?.attempts[0] || null);
  };

  const toggleQuestionType = (type: QuizQuestionType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  const handleGenerateAiQuiz = async () => {
    setAiError("");
    const hasChatContext = Boolean(activeChatContext);
    if (sourceKind === "notes" && notes.length === 0 && !hasChatContext) {
      setAiError("Add materials to this workspace or attach a previous AI Tutor chat first.");
      return;
    }
    if (sourceKind === "summary" && !selectedSummaryId && !hasChatContext) {
      setAiError("Select a workspace summary or attach a previous AI Tutor chat.");
      return;
    }
    if (sourceKind === "text" && customText.trim().length < 20 && !hasChatContext) {
      setAiError("Enter at least a short paragraph of study text or attach a previous AI Tutor chat.");
      return;
    }

    setGenerating(true);
    try {
      const validSelectedIds = selectedNoteIds.filter((id) => notes.some((n) => n.id === id));
      const res = await workspacesApi.generateQuiz(workspaceId, {
        noteIds: sourceKind === "notes" && validSelectedIds.length > 0 ? validSelectedIds : undefined,
        summaryId: sourceKind === "summary" ? selectedSummaryId : undefined,
        customText: sourceKind === "text" ? customText.trim() : undefined,
        chatContext: activeChatContext?.contextText,
        chatThreadTitle: activeChatContext?.threadTitle,
        difficulty,
        questionCount,
        questionTypes: selectedTypes,
        title: aiTitle.trim() || undefined,
      });
      await onWorkspaceMutated();
      setActiveQuizId(res.quiz.id);
      setAnswers({});
      setMatchSelections({});
      setReviewAttempt(null);
      setAiTitle("");
      setCreatorMode("closed");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Quiz generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManualQuiz = async () => {
    setManualError("");
    if (!manualTitle.trim()) {
      setManualError("Enter a title for your quiz.");
      return;
    }
    const prepared: Partial<WorkspaceQuizQuestion>[] = [];
    for (const q of manualQuestions) {
      if (!q.prompt.trim()) continue;
      if (q.type === "mcq") {
        const opts = q.optionsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        prepared.push({
          type: "mcq",
          prompt: q.prompt.trim(),
          options: opts.length >= 2 ? opts : ["Option A", "Option B"],
          answer: q.answer.trim() || opts[0] || "Option A",
          explanation: q.explanation.trim(),
        });
      } else if (q.type === "true_false") {
        prepared.push({
          type: "true_false",
          prompt: q.prompt.trim(),
          options: ["True", "False"],
          answer: q.answer.trim().toLowerCase() === "false" ? "False" : "True",
          explanation: q.explanation.trim(),
        });
      } else if (q.type === "match") {
        const pairs = q.matchPairsText
          .split("\n")
          .map((line) => line.split("="))
          .filter((parts) => parts.length >= 2 && parts[0].trim() && parts[1].trim())
          .map(([left, ...rest]) => ({ left: left.trim(), right: rest.join("=").trim() }));
        if (pairs.length < 2) {
          setManualError("Match questions need at least 2 'Left=Right' lines.");
          return;
        }
        prepared.push({
          type: "match",
          prompt: q.prompt.trim(),
          matchPairs: pairs,
          answer: pairs.map((p) => `${p.left}=${p.right}`).join("; "),
          explanation: q.explanation.trim(),
        });
      } else {
        prepared.push({
          type: q.type,
          prompt: q.prompt.trim(),
          answer: q.answer.trim(),
          explanation: q.explanation.trim(),
        });
      }
    }
    if (prepared.length === 0) {
      setManualError("Add at least one question with a prompt.");
      return;
    }

    setSavingManual(true);
    try {
      const res = await workspacesApi.createQuiz(workspaceId, {
        title: manualTitle.trim(),
        difficulty: manualDifficulty,
        questions: prepared,
      });
      await onWorkspaceMutated();
      setActiveQuizId(res.quiz.id);
      setAnswers({});
      setMatchSelections({});
      setReviewAttempt(null);
      setManualTitle("");
      setManualQuestions([createEmptyManualQuestion()]);
      setCreatorMode("closed");
    } catch (err) {
      setManualError(err instanceof Error ? err.message : "Could not save quiz");
    } finally {
      setSavingManual(false);
    }
  };

  const handleMatchChange = (
    qIndex: number,
    leftKey: string,
    rightVal: string,
    pairs: { left: string; right: string }[]
  ) => {
    const nextSelections = { ...matchSelections, [`${qIndex}:${leftKey}`]: rightVal };
    setMatchSelections(nextSelections);
    const encoded = pairs
      .map((p) => {
        const chosen = nextSelections[`${qIndex}:${p.left}`] || "";
        return chosen ? `${p.left}=${chosen}` : "";
      })
      .filter(Boolean)
      .join("; ");
    setAnswers((prev) => ({ ...prev, [qIndex]: encoded }));
  };

  const handleSubmitAttempt = async () => {
    if (!activeQuiz) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const answerArray = activeQuiz.questions.map((_, i) => answers[i] || "");
      const res = await workspacesApi.submitQuizAttempt(workspaceId, activeQuiz.id, answerArray);
      setReviewAttempt(res.attempt);
      setShowPerformanceOverlay(true);
      await onWorkspaceMutated();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit quiz");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setMatchSelections({});
    setReviewAttempt(null);
    setShowPerformanceOverlay(false);
    setSubmitError("");
    setRetestError("");
  };

  const handleRetestMissed = async () => {
    if (!activeQuiz || missedItems.length === 0 || retestingMissed) return;
    setRetestingMissed(true);
    setRetestError("");
    try {
      const res = await workspacesApi.retestMissedQuestions(
        workspaceId,
        activeQuiz.id,
        missedItems.map((m) => ({
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          expectedAnswer: m.expectedAnswer,
        }))
      );
      await onWorkspaceMutated();
      setActiveQuizId(res.quiz.id);
      setAnswers({});
      setMatchSelections({});
      setReviewAttempt(null);
      setShowPerformanceOverlay(false);
    } catch (err) {
      setRetestError(
        err instanceof Error ? err.message : "Could not generate follow-up retest questions."
      );
    } finally {
      setRetestingMissed(false);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await workspacesApi.deleteQuiz(workspaceId, confirmDelete.id);
      if (activeQuizId === confirmDelete.id) {
        const rest = quizzes.filter((q) => q.id !== confirmDelete.id);
        setActiveQuizId(rest[0]?.id || "");
        setReviewAttempt(null);
      }
      setConfirmDelete(null);
      await onWorkspaceMutated();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Creator Header */}
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Workspace Quizzes</h2>
            <p className="text-xs text-muted">
              Generate adaptive quizzes across 7 question types or build custom assessments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "ai" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "ai" ? "closed" : "ai")}
              className="h-10 sm:h-8"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Generate
            </Button>
            <Button
              type="button"
              size="sm"
              variant={creatorMode === "manual" ? "default" : "outline"}
              onClick={() => setCreatorMode(creatorMode === "manual" ? "closed" : "manual")}
              className="h-10 sm:h-8"
            >
              <Plus className="h-3.5 w-3.5" /> Manual Quiz
            </Button>
          </div>
        </div>

        {/* AI Quiz Generator Panel */}
        {creatorMode === "ai" ? (
          <div className="mt-4 space-y-4 border-t border-[var(--panel-divider)] pt-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "notes", label: `Workspace Materials (${notes.length})` },
                  { id: "summary", label: `Summaries (${summaries.length})` },
                  { id: "text", label: "Pasted Text" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSourceKind(src.id)}
                  className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                    sourceKind === src.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {sourceKind === "notes" ? (
              notes.length === 0 ? (
                <p className="text-xs text-muted">No workspace materials yet. Upload files, images, or links in the Workspace tab, or paste text.</p>
              ) : (
                <div className="grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {notes.map((n) => {
                    const checked = selectedNoteIds.includes(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() =>
                          setSelectedNoteIds((prev) =>
                            prev.includes(n.id) ? prev.filter((x) => x !== n.id) : [...prev, n.id]
                          )
                        }
                        className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                          checked
                            ? "border-foreground/40 bg-[var(--surface-solid)] font-medium text-foreground"
                            : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-foreground bg-foreground text-background"
                              : "border-[var(--panel-border)]"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="truncate">{n.title}</span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : sourceKind === "summary" ? (
              summaries.length === 0 ? (
                <p className="text-xs text-muted">
                  No summaries yet. Generate a summary first or pick Workspace Materials.
                </p>
              ) : (
                <select
                  value={selectedSummaryId}
                  onChange={(e) => setSelectedSummaryId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-10 sm:text-xs"
                >
                  {summaries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.format})
                    </option>
                  ))}
                </select>
              )
            ) : (
              <Textarea
                rows={3}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Paste study material to turn into quiz questions..."
              />
            )}

            {chatOptions.length > 0 ? (
              <div
                data-testid="workspace-quiz-chat-context"
                className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquareText className="h-4 w-4 text-[var(--primary)]" />
                    <span className="text-xs font-semibold text-foreground">
                      Include Previous AI Tutor Chat Context
                    </span>
                  </div>
                  <select
                    value={selectedChatId}
                    onChange={(e) => setSelectedChatId(e.target.value)}
                    aria-label="Workspace quiz previous AI chat context"
                    className="h-11 rounded-lg border border-[var(--panel-border)] bg-[var(--input-bg)] px-2.5 text-base text-foreground sm:h-8 sm:w-64 sm:text-xs"
                  >
                    <option value="">None (workspace materials only)</option>
                    {chatOptions.map((c) => (
                      <option key={c.threadId} value={c.threadId}>
                        {c.threadTitle} ({c.messageCount} msgs)
                      </option>
                    ))}
                  </select>
                </div>
                {activeChatContext ? (
                  <p className="mt-2 text-[11px] text-muted">
                    {activeChatContext.previewText}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Question Types Included
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUIZ_QUESTION_TYPES.map((qt) => {
                  const active = selectedTypes.includes(qt.value);
                  return (
                    <button
                      key={qt.value}
                      type="button"
                      onClick={() => toggleQuestionType(qt.value)}
                      className={`min-h-9 rounded-lg border px-2.5 py-1 text-xs font-medium transition sm:min-h-0 ${
                        active
                          ? "border-foreground bg-foreground text-background"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
                      }`}
                    >
                      {qt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as "Easy" | "Medium" | "Hard")}
                  className="h-11 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-base text-foreground sm:h-9 sm:text-xs"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Questions ({questionCount})
                </label>
                <input
                  type="range"
                  min={4}
                  max={12}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="mt-2 h-8 w-full accent-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Quiz Title (optional)
                </label>
                <Input
                  value={aiTitle}
                  onChange={(e) => setAiTitle(e.target.value)}
                  placeholder="Auto-titled if blank"
                  className="h-11 text-base sm:h-9 sm:text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAiQuiz()}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating Quiz...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate Quiz
                  </>
                )}
              </Button>
            </div>

            {aiError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleGenerateAiQuiz()}
                  disabled={generating}
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Manual Quiz Builder */}
        {creatorMode === "manual" ? (
          <div className="mt-4 space-y-4 border-t border-[var(--panel-divider)] pt-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Quiz Title</label>
                <Input
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g. Chapter 4 Concept Check"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Difficulty</label>
                <select
                  value={manualDifficulty}
                  onChange={(e) =>
                    setManualDifficulty(e.target.value as "Easy" | "Medium" | "Hard")
                  }
                  className="h-10 w-full rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-sm text-foreground"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {manualQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="space-y-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">Question {idx + 1}</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.type}
                        onChange={(e) => {
                          const nextType = e.target.value as QuizQuestionType;
                          setManualQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id
                                ? {
                                    ...item,
                                    type: nextType,
                                    answer: nextType === "true_false" ? "True" : item.answer,
                                  }
                                : item
                            )
                          );
                        }}
                        className="h-8 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2 text-xs text-foreground"
                      >
                        {QUIZ_QUESTION_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      {manualQuestions.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setManualQuestions((prev) => prev.filter((item) => item.id !== q.id))
                          }
                          className="rounded-md p-1 text-muted hover:text-red-500"
                          aria-label="Remove question"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <Input
                    value={q.prompt}
                    onChange={(e) =>
                      setManualQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, prompt: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Question prompt..."
                    className="h-9 text-xs"
                  />

                  {q.type === "mcq" ? (
                    <Textarea
                      rows={3}
                      value={q.optionsText}
                      onChange={(e) =>
                        setManualQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, optionsText: e.target.value } : item
                          )
                        )
                      }
                      placeholder="One option per line..."
                      className="text-xs"
                    />
                  ) : null}

                  {q.type === "match" ? (
                    <Textarea
                      rows={3}
                      value={q.matchPairsText}
                      onChange={(e) =>
                        setManualQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, matchPairsText: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Left=Right (one pair per line)"
                      className="text-xs"
                    />
                  ) : null}

                  {q.type !== "match" ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.type === "true_false" ? (
                        <select
                          value={q.answer}
                          onChange={(e) =>
                            setManualQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? { ...item, answer: e.target.value } : item
                              )
                            )
                          }
                          className="h-9 rounded-xl border border-[var(--panel-border)] bg-[var(--input-bg)] px-3 text-xs text-foreground"
                        >
                          <option value="True">Correct Answer: True</option>
                          <option value="False">Correct Answer: False</option>
                        </select>
                      ) : (
                        <Input
                          value={q.answer}
                          onChange={(e) =>
                            setManualQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? { ...item, answer: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Expected answer..."
                          className="h-9 text-xs"
                        />
                      )}
                      <Input
                        value={q.explanation}
                        onChange={(e) =>
                          setManualQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id ? { ...item, explanation: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Explanation (shown after grading)"
                        className="h-9 text-xs"
                      />
                    </div>
                  ) : (
                    <Input
                      value={q.explanation}
                      onChange={(e) =>
                        setManualQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, explanation: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Explanation (optional)"
                      className="h-9 text-xs"
                    />
                  )}
                </div>
              ))}
            </div>

            {manualError ? (
              <p className="text-xs text-red-600 dark:text-red-400">{manualError}</p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setManualQuestions((prev) => [...prev, createEmptyManualQuestion()])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Question
              </Button>
              <Button
                type="button"
                disabled={savingManual}
                onClick={() => void handleCreateManualQuiz()}
              >
                {savingManual ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Quiz
              </Button>
            </div>
          </div>
        ) : null}
      </GlassCard>

      {/* Quiz List + Interactive Quiz Runner */}
      <div className="grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        <GlassCard className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Saved Quizzes ({quizzes.length})
          </h3>
          {quizzes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--panel-border)] p-6 text-center">
              <HelpCircle className="mx-auto h-6 w-6 text-muted" />
              <p className="mt-2 text-xs font-medium text-foreground">No quizzes yet</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Generate a quiz with AI or build one manually above.
              </p>
            </div>
          ) : (
            <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[520px]">
              {quizzes.map((quiz) => {
                const bestScore =
                  quiz.attempts.length > 0
                    ? Math.max(...quiz.attempts.map((a) => a.score))
                    : null;
                return (
                  <button
                    key={quiz.id}
                    type="button"
                    onClick={() => selectQuiz(quiz.id)}
                    className={`flex w-full min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition ${
                      activeQuiz?.id === quiz.id
                        ? "border-foreground/30 bg-[var(--surface-solid)] shadow-xs"
                        : "border-[var(--panel-border)] bg-[var(--panel-subtle)] hover:bg-[var(--panel-hover)]"
                    }`}
                  >
                    <span className="line-clamp-1 text-xs font-semibold text-foreground">
                      {quiz.title}
                    </span>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span>
                        {quiz.questions.length} Qs · {quiz.difficulty}
                      </span>
                      <span className="font-semibold text-foreground">
                        {bestScore !== null ? `Best ${bestScore}%` : "Not attempted"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        <GlassCard className="min-w-0">
          {!activeQuiz ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--panel-border)] p-8 text-center">
              <Trophy className="h-8 w-8 text-muted" />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Ready to test your mastery?
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Generate a quiz from your workspace notes or summaries, take it interactively, and
                review detailed explanations for every question.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Active Quiz Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="rounded-md bg-[var(--panel-subtle)] px-2 py-0.5 font-semibold text-foreground">
                      {activeQuiz.difficulty}
                    </span>
                    <span>{activeQuiz.questions.length} questions</span>
                    <span>· {activeQuiz.attempts.length} attempt{activeQuiz.attempts.length === 1 ? "" : "s"}</span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-foreground">{activeQuiz.title}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {reviewAttempt ? (
                    <>
                      {missedItems.length > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          data-testid="workspace-quiz-retest-missed-button"
                          disabled={retestingMissed}
                          onClick={() => void handleRetestMissed()}
                        >
                          {retestingMissed ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Building Retest…
                            </>
                          ) : (
                            <>
                              <Target className="h-3.5 w-3.5" /> Retest Missed ({missedItems.length})
                            </>
                          )}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowPerformanceOverlay(true)}
                      >
                        <Trophy className="h-3.5 w-3.5" /> Performance
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid="workspace-quiz-retake-button"
                        onClick={handleRetake}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Retake Quiz
                      </Button>
                    </>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-testid="workspace-quiz-delete-button"
                    onClick={() => setConfirmDelete(activeQuiz)}
                    className="text-muted hover:text-red-600 dark:hover:text-red-400"
                    title="Delete quiz"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {retestError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <span>{retestError}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={retestingMissed}
                    onClick={() => void handleRetestMissed()}
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </Button>
                </div>
              ) : null}

              {/* Score Summary Banner if Reviewing an Attempt */}
              {reviewAttempt ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-foreground text-base font-bold text-background">
                      {reviewAttempt.score}%
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Scored {reviewAttempt.correctCount} / {reviewAttempt.totalQuestions} correct
                      </p>
                      <p className="text-xs text-muted">
                        Completed {formatRelativeTime(reviewAttempt.takenAt)}
                        {missedItems.length > 0
                          ? ` · ${missedItems.length} missed question${missedItems.length === 1 ? "" : "s"} ready for follow-up retest`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {missedItems.length > 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={retestingMissed}
                        onClick={() => void handleRetestMissed()}
                      >
                        <Target className="h-3.5 w-3.5 text-[var(--primary)]" />
                        Retest Missed ({missedItems.length})
                      </Button>
                    ) : null}
                    {activeQuiz.attempts.length > 1 ? (
                      <select
                        value={reviewAttempt.id}
                        onChange={(e) => {
                          const found = activeQuiz.attempts.find((a) => a.id === e.target.value);
                          if (found) setReviewAttempt(found);
                        }}
                        aria-label="Select attempt to review"
                        className="h-8 rounded-lg border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2.5 text-xs text-foreground"
                      >
                        {activeQuiz.attempts.map((a, idx) => (
                          <option key={a.id} value={a.id}>
                            Attempt #{activeQuiz.attempts.length - idx} — {a.score}%
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Questions List */}
              <div className="space-y-3">
                {activeQuiz.questions.map((q, idx) => {
                  const res = reviewAttempt?.results.find((r) => r.index === idx);
                  const currentAns = reviewAttempt
                    ? reviewAttempt.answers[idx] || ""
                    : answers[idx] || "";
                  const rightOptions =
                    q.type === "match" && q.matchPairs
                      ? [...q.matchPairs.map((p) => p.right)].sort()
                      : [];

                  return (
                    <div
                      key={q.id || idx}
                      className={`rounded-2xl border p-4 ${
                        res
                          ? res.correct
                            ? "border-emerald-500/35 bg-emerald-500/5"
                            : "border-amber-500/40 bg-amber-500/8"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                        <span className="font-semibold text-foreground">
                          Q{idx + 1} · {getQuestionTypeLabel(q.type)}
                        </span>
                        {res ? (
                          res.correct ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                              <AlertCircle className="h-3.5 w-3.5" /> Needs review
                            </span>
                          )
                        ) : null}
                      </div>

                      <p className="mt-2 break-words text-sm font-medium text-foreground">{q.prompt}</p>

                      <div className="mt-3">
                        {q.type === "mcq" || q.type === "true_false" ? (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {(q.options?.length ? q.options : ["True", "False"]).map((opt) => {
                              const picked = currentAns === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={Boolean(reviewAttempt)}
                                  onClick={() =>
                                    setAnswers((prev) => ({ ...prev, [idx]: opt }))
                                  }
                                  className={`min-h-11 touch-manipulation break-words rounded-xl border px-3.5 py-2.5 text-left text-xs transition sm:min-h-0 sm:px-3 sm:py-2 ${
                                    picked
                                      ? "border-foreground bg-foreground font-medium text-background"
                                      : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground hover:bg-[var(--panel-hover)]"
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        ) : q.type === "match" && q.matchPairs?.length ? (
                          <div className="space-y-2">
                            {q.matchPairs.map((pair) => {
                              const key = `${idx}:${pair.left}`;
                              return (
                                <div
                                  key={pair.left}
                                  className="grid items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-2.5 sm:grid-cols-2"
                                >
                                  <span className="break-words text-xs font-medium text-foreground">
                                    {pair.left}
                                  </span>
                                  <select
                                    disabled={Boolean(reviewAttempt)}
                                    value={matchSelections[key] || ""}
                                    onChange={(e) =>
                                      handleMatchChange(idx, pair.left, e.target.value, q.matchPairs!)
                                    }
                                    className="h-10 rounded-lg border border-[var(--panel-border)] bg-[var(--input-bg)] px-2.5 text-base text-foreground sm:h-8 sm:px-2 sm:text-xs"
                                  >
                                    <option value="">Choose match...</option>
                                    {rightOptions.map((r) => (
                                      <option key={r} value={r}>
                                        {r}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })}
                          </div>
                        ) : q.type === "fill_blank" ? (
                          <Input
                            disabled={Boolean(reviewAttempt)}
                            value={currentAns}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                            }
                            placeholder="Fill in the blank..."
                            className="h-11 text-base sm:h-9 sm:text-xs"
                          />
                        ) : (
                          <Textarea
                            disabled={Boolean(reviewAttempt)}
                            rows={2}
                            value={currentAns}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                            }
                            placeholder="Write your answer..."
                            className="text-base sm:text-xs"
                          />
                        )}
                      </div>

                      {res ? (
                        <div className="mt-3 space-y-2 border-t border-[var(--panel-divider)] pt-2.5 text-xs">
                          <p className="break-words text-foreground">
                            <span className="font-semibold">Expected answer: </span>
                            {res.expected}
                          </p>
                          {!res.correct ? (
                            <div
                              data-testid={`workspace-quiz-mistake-explanation-${idx}`}
                              className="break-words rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 leading-relaxed text-foreground"
                            >
                              <span className="font-semibold">Mistake explanation: </span>
                              {buildMistakeExplanationSummary({
                                prompt: q.prompt,
                                userAnswer: currentAns,
                                expectedAnswer: res.expected,
                                explanation: res.explanation || q.explanation,
                                points: res.points,
                              })}
                            </div>
                          ) : res.explanation || q.explanation ? (
                            <p className="break-words text-muted">
                              <span className="font-semibold text-foreground">Explanation: </span>
                              {res.explanation || q.explanation}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {submitError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{submitError}</p>
              ) : null}

              {!reviewAttempt ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmitAttempt()}
                    className="h-11 w-full sm:h-10 sm:w-auto"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Submit &amp; Grade Quiz
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </GlassCard>
      </div>

      {activeQuiz && reviewAttempt ? (
        <QuizPerformanceOverlay
          open={showPerformanceOverlay}
          quizTitle={activeQuiz.title}
          score={reviewAttempt.score}
          results={reviewAttempt.results}
          onReviewAnswers={() => setShowPerformanceOverlay(false)}
          onRetake={handleRetake}
          onClose={() => setShowPerformanceOverlay(false)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete quiz?"
        description={
          confirmDelete
            ? `"${confirmDelete.title}" and all recorded attempts will be permanently removed.`
            : ""
        }
        confirmLabel="Delete quiz"
        destructive
        confirming={deleting}
        onConfirm={() => void handleDeleteQuiz()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
