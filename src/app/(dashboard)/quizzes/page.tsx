"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Loader2, Sparkles } from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { ProgressRing } from "@/components/charts/lazy-charts";
import {
  aiApi,
  notesApi,
  progressApi,
  quizzesApi,
  type NoteRecord,
  type QuizRecord,
} from "@/lib/api";
import { NoteSelect } from "@/components/notes/note-select";

type Difficulty = "Easy" | "Medium" | "Hard";
type QuizFilter = "all" | "completed" | "pending";

const difficultyVariant = {
  Easy: "success",
  Medium: "warning",
  Hard: "danger",
} as const;

const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: "Easy", label: "Easy" },
  { value: "Medium", label: "Medium" },
  { value: "Hard", label: "Hard" },
];

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [noteId, setNoteId] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [filter, setFilter] = useState<QuizFilter>("all");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [avgScore, setAvgScore] = useState(0);

  const load = useCallback(async () => {
    try {
      const [quizRes, noteRes, progressRes] = await Promise.all([
        quizzesApi.list(),
        notesApi.list(),
        progressApi.get(),
      ]);
      setQuizzes(quizRes.quizzes);
      setNotes(noteRes.notes);
      setAvgScore(progressRes.stats.averageScore);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load quizzes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function generateQuiz() {
    if (!noteId) {
      setError("Select a note first to generate a quiz.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      await aiApi.generateQuiz(noteId, difficulty);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Quiz generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function getLastScore(quiz: QuizRecord): number | null {
    const list = quiz.attempts;
    if (!list || list.length === 0) return null;
    const last = list[list.length - 1];
    return typeof last?.score === "number" ? last.score : null;
  }

  const completedCount = useMemo(
    () => quizzes.filter((q) => getLastScore(q) !== null).length,
    [quizzes]
  );

  const filteredQuizzes = useMemo(() => {
    if (filter === "completed") return quizzes.filter((q) => getLastScore(q) !== null);
    if (filter === "pending") return quizzes.filter((q) => getLastScore(q) === null);
    return quizzes;
  }, [quizzes, filter]);

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Quizzes"
          subtitle="Practice assessments generated directly from your uploaded notes"
        />
      }
    >
      <div className="space-y-4 pb-3 sm:pb-2">
        <GlassCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
              {notes.length > 0 ? (
                <div className="w-full sm:max-w-xs sm:flex-1">
                  <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    Source note
                  </label>
                  <NoteSelect
                    notes={notes}
                    value={noteId}
                    onChange={(next) => {
                      setNoteId(next);
                      setError("");
                    }}
                    placeholder="Choose a note"
                    triggerClassName="h-10 rounded-xl"
                  />
                </div>
              ) : null}

              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                  Difficulty
                </p>
                <SlidingTabs<Difficulty>
                  layoutId="quiz-difficulty-pill"
                  value={difficulty}
                  onChange={setDifficulty}
                  size="sm"
                  ariaLabel="Quiz difficulty"
                  items={DIFFICULTY_OPTIONS}
                />
              </div>
            </div>

            <Button
              className="w-full shrink-0 sm:w-auto"
              onClick={() => void generateQuiz()}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate quiz
                </>
              )}
            </Button>
          </div>
        </GlassCard>

        {error ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SlidingTabs<QuizFilter>
                layoutId="quiz-filter-pill"
                value={filter}
                onChange={setFilter}
                size="sm"
                ariaLabel="Filter quizzes"
                items={[
                  { value: "all", label: "All", count: quizzes.length },
                  { value: "pending", label: "Unattempted", count: quizzes.length - completedCount },
                  { value: "completed", label: "Completed", count: completedCount },
                ]}
              />
            </div>

            {loading ? (
              <GlassCard className="p-8 text-center">
                <p className="text-sm text-muted">Loading quizzes…</p>
              </GlassCard>
            ) : filteredQuizzes.length === 0 ? (
              <GlassCard className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {quizzes.length === 0
                    ? "No quizzes yet"
                    : "No quizzes match this filter"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {quizzes.length === 0
                    ? "Select one of your notes above to build your first practice quiz."
                    : "Switch tabs to view your other quizzes."}
                </p>
              </GlassCard>
            ) : (
              <div className="space-y-2.5">
                {filteredQuizzes.map((quiz) => {
                  const lastScore = getLastScore(quiz);
                  const hasScore = lastScore !== null;
                  return (
                    <GlassCard key={quiz._id} interactive className="p-4 sm:px-5 sm:py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                            {quiz.title}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                            <span className="font-mono tabular-nums">
                              {quiz.questions?.length || 0} questions
                            </span>
                            {hasScore ? (
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Last score {lastScore}%
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <Badge
                            variant={
                              difficultyVariant[
                                quiz.difficulty as keyof typeof difficultyVariant
                              ] || "muted"
                            }
                          >
                            {quiz.difficulty}
                          </Badge>
                          <Button size="sm" asChild>
                            <Link href={`/quizzes/${quiz._id}`}>
                              {hasScore ? "Retake" : "Attempt"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>

          <GlassCard className="p-5">
            <h2 className="text-sm font-semibold text-foreground">Performance</h2>
            <p className="mt-0.5 text-xs text-muted">Rolling quiz average across attempts</p>
            <div className="mt-5 flex justify-center">
              <ProgressRing value={avgScore} label="Average" />
            </div>
            <dl className="mt-6 space-y-2.5 border-t border-[var(--panel-divider)] pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">Total quizzes</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground">
                  {quizzes.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">Completed</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground">
                  {completedCount}
                </dd>
              </div>
            </dl>
          </GlassCard>
        </div>
      </div>
    </PageShell>
  );
}
