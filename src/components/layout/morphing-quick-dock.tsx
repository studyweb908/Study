"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Command,
  HelpCircle,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { ScrubbableFocusRing } from "@/components/focus/scrubbable-focus-ring";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";
import { plannerApi, STUDYWEB_STREAK_EXTENDED_EVENT } from "@/lib/api";
import { toLocalDateKey } from "@/lib/dashboard-calendar";
import {
  computeRingProgress,
  formatFocusClock,
} from "@/lib/phase3-flow";
import { SECTION_THEMES } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

type QuickDockMode = "collapsed" | "actions" | "timer" | "quick-task";

const SPRING_CONFIG = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.78,
};

export function MorphingQuickDock() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const { timer, toggleRun } = useFocusTimer();
  const [dockMode, setDockModeState] = useState<QuickDockMode>("collapsed");
  const setDockMode = useMemo(
    () => (mode: QuickDockMode, _withFocus?: boolean) => {
      setDockModeState(mode);
    },
    []
  );
  const shellRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [taskTitle, setTaskTitle] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [taskFeedback, setTaskFeedback] = useState<"idle" | "saved" | "error">("idle");
  const [taskError, setTaskError] = useState("");

  const isTimerActive = timer.status === "running" || timer.status === "paused";
  const progress = useMemo(
    () => computeRingProgress(timer.remainingSeconds, timer.durationMinutes * 60),
    [timer.remainingSeconds, timer.durationMinutes]
  );

  // Cmd/Ctrl + J global shortcut to toggle Quick-Action Dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setDockModeState((prev) => (prev === "collapsed" ? "actions" : "collapsed"));
        return;
      }
      if (e.key === "Escape" && dockMode !== "collapsed") {
        setDockModeState("collapsed");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dockMode]);

  // Collapse gracefully on outside click
  useEffect(() => {
    if (dockMode === "collapsed") return;
    const onPointerDown = (e: MouseEvent) => {
      if (shellRef.current && !shellRef.current.contains(e.target as Node)) {
        setDockModeState("collapsed");
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [dockMode]);

  // Auto-focus inline task input when morphing into quick-task mode
  useEffect(() => {
    if (dockMode === "quick-task") {
      setTaskFeedback("idle");
      setTaskError("");
      const id = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(id);
    }
  }, [dockMode]);

  async function handleAddQuickTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed || savingTask) return;
    setSavingTask(true);
    setTaskError("");
    try {
      const todayKey = toLocalDateKey(new Date()) ?? new Date().toISOString().slice(0, 10);
      await plannerApi.create({
        title: trimmed,
        dueDate: todayKey,
        scheduledTime: "18:00",
      });
      setTaskTitle("");
      setTaskFeedback("saved");
      window.dispatchEvent(new CustomEvent(STUDYWEB_STREAK_EXTENDED_EVENT));
      window.setTimeout(() => {
        setDockMode("collapsed");
        setTaskFeedback("idle");
      }, 900);
    } catch (err) {
      setTaskFeedback("error");
      setTaskError(err instanceof Error ? err.message : "Could not save task");
    } finally {
      setSavingTask(false);
    }
  }

  const miniCircumference = 2 * Math.PI * 9;
  const miniDashOffset = miniCircumference * (1 - progress);
  const accentStroke = timer.mode === "focus" ? "#6366f1" : "#10b981";

  const quickLinks = [
    {
      label: "Flashcards",
      href: "/flashcards",
      icon: Layers,
      iconClass: SECTION_THEMES.flashcards.iconClass,
    },
    {
      label: "Quizzes",
      href: "/quizzes",
      icon: HelpCircle,
      iconClass: SECTION_THEMES.quizzes.iconClass,
    },
    {
      label: "Summariser",
      href: "/summariser",
      icon: Sparkles,
      iconClass: SECTION_THEMES.summariser.iconClass,
    },
    {
      label: "Voice Tutor",
      href: "/voice-tutor",
      icon: Mic,
      iconClass: SECTION_THEMES["voice-tutor"].iconClass,
    },
  ];

  const isExpanded = dockMode !== "collapsed";

  return (
    <div
      ref={shellRef}
      data-testid="morphing-quick-dock"
      data-dock-mode={dockMode}
      className={cn(
        "pointer-events-none fixed z-30 flex justify-end",
        isExpanded
          ? "inset-x-3 bottom-[62px] md:inset-x-auto md:bottom-5 md:right-5"
          : "bottom-[62px] right-3 md:bottom-5 md:right-5"
      )}
    >
      <motion.div
        layout={!prefersReduced}
        transition={prefersReduced ? { duration: 0.01 } : SPRING_CONFIG}
        className={cn(
          "pointer-events-auto relative overflow-hidden border border-[var(--panel-border)] text-foreground shadow-[0_22px_54px_-12px_rgba(15,23,42,0.34)] backdrop-blur-2xl ring-1 ring-black/[0.04] dark:ring-white/[0.08] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.78)]",
          dockMode === "collapsed" &&
            "rounded-full bg-[var(--surface-solid)]/94",
          dockMode === "actions" &&
            "w-full max-w-[412px] md:w-[412px] rounded-3xl bg-[var(--surface-solid)]/97 p-3.5",
          dockMode === "timer" &&
            "w-full max-w-[308px] md:w-[308px] rounded-[28px] bg-[var(--surface-solid)]/97 p-4",
          dockMode === "quick-task" &&
            "w-full max-w-[360px] md:w-[360px] rounded-3xl bg-[var(--surface-solid)]/97 p-4"
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {dockMode === "collapsed" ? (
            <motion.div
              key="dock-collapsed"
              initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.14 }}
              className="flex h-10 items-center gap-1 px-1.5 sm:h-11"
            >
              {isTimerActive ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDockMode("timer")}
                    aria-label="Open focus timer"
                    data-testid="dock-collapsed-timer-trigger"
                    className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full pl-1.5 pr-2.5 text-xs font-semibold transition-colors hover:bg-[var(--panel-hover)]"
                  >
                    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
                      <circle
                        cx="11"
                        cy="11"
                        r="9"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        className="text-foreground/15"
                      />
                      <circle
                        cx="11"
                        cy="11"
                        r="9"
                        fill="none"
                        stroke={accentStroke}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeDasharray={miniCircumference}
                        strokeDashoffset={miniDashOffset}
                        transform="rotate(-90 11 11)"
                      />
                    </svg>
                    <span className="font-mono text-xs font-bold tabular-nums">
                      {formatFocusClock(timer.remainingSeconds)}
                    </span>
                    <span className="hidden text-[11px] font-medium text-muted sm:inline">
                      {timer.mode === "focus" ? "Focus" : "Break"}
                    </span>
                  </button>

                  <span aria-hidden="true" className="h-4 w-px bg-[var(--panel-divider)]" />

                  <button
                    type="button"
                    onClick={toggleRun}
                    aria-label={timer.status === "running" ? "Pause timer" : "Resume timer"}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-[var(--panel-hover)]"
                  >
                    {timer.status === "running" ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDockMode("actions")}
                    aria-label="Open quick actions"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                  >
                    <Command className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDockMode("actions")}
                    aria-label="Open quick actions"
                    data-testid="dock-expand-trigger"
                    className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-xs font-semibold text-foreground transition-colors hover:bg-[var(--panel-hover)]"
                  >
                    <Command className="h-3.5 w-3.5 text-[var(--primary)]" />
                    <span>Quick</span>
                    <kbd className="hidden rounded border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted md:inline-block">
                      ⌘J
                    </kbd>
                  </button>

                  <span aria-hidden="true" className="h-4 w-px bg-[var(--panel-divider)]" />

                  <button
                    type="button"
                    onClick={() => setDockMode("timer")}
                    aria-label="Open focus timer"
                    data-testid="dock-timer-shortcut"
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                  >
                    <Timer className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                    <span className="font-mono text-[11px] tabular-nums">
                      {timer.durationMinutes}m
                    </span>
                  </button>
                </>
              )}
            </motion.div>
          ) : null}

          {dockMode === "actions" ? (
            <motion.div
              key="dock-actions"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.16 }}
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">Quick flow</span>
                  <span className="text-[11px] text-muted">·</span>
                  <span className="font-mono text-[10px] text-muted">⌘J</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDockMode("collapsed")}
                  aria-label="Collapse quick actions"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setDockMode("timer")}
                  data-testid="dock-action-timer"
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 py-3 text-center transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-indigo-500/8"
                >
                  <Timer className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="whitespace-nowrap text-[11px] font-semibold text-foreground">
                    Focus timer
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDockMode("quick-task")}
                  data-testid="dock-action-task"
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-2 py-3 text-center transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-emerald-500/8"
                >
                  <Plus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="whitespace-nowrap text-[11px] font-semibold text-foreground">
                    Quick task
                  </span>
                </button>

                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={() => setDockMode("collapsed", false)}
                      className={cn(
                        "group flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5",
                        active
                          ? "border-[var(--primary)]/50 bg-[var(--section-tint)]"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)] hover:border-[var(--section-border)] hover:bg-[var(--panel-hover)]"
                      )}
                    >
                      <Icon className={cn("h-4 w-4", item.iconClass)} />
                      <span className="whitespace-nowrap text-[11px] font-semibold text-foreground">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </motion.div>
          ) : null}

          {dockMode === "timer" ? (
            <motion.div
              key="dock-timer"
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDockMode("actions")}
                  aria-label="Back to quick actions"
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Actions
                </button>
                <span className="text-[11px] font-semibold text-foreground">
                  Focus ring
                </span>
                <button
                  type="button"
                  onClick={() => setDockMode("collapsed")}
                  aria-label="Minimize focus timer"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <ScrubbableFocusRing size="dock" />
            </motion.div>
          ) : null}

          {dockMode === "quick-task" ? (
            <motion.form
              key="dock-quick-task"
              onSubmit={(e) => void handleAddQuickTask(e)}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDockMode("actions")}
                  aria-label="Back to quick actions"
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Actions
                </button>
                <span className="text-xs font-semibold text-foreground">
                  Quick task
                </span>
                <button
                  type="button"
                  onClick={() => setDockMode("collapsed")}
                  aria-label="Close quick task"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <input
                ref={inputRef}
                type="text"
                value={taskTitle}
                onChange={(e) => {
                  setTaskTitle(e.target.value);
                  if (taskFeedback !== "idle") setTaskFeedback("idle");
                }}
                placeholder="e.g. Review Chapter 4 flashcards"
                aria-label="Task title"
                data-testid="dock-task-input"
                className="w-full rounded-xl border border-[var(--panel-border)] bg-[var(--background)] px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              />

              {taskFeedback === "error" && taskError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">{taskError}</p>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Scheduled for today</span>
                <button
                  type="submit"
                  disabled={!taskTitle.trim() || savingTask || taskFeedback === "saved"}
                  data-testid="dock-task-submit"
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-white transition-all disabled:opacity-50",
                    taskFeedback === "saved"
                      ? "bg-emerald-600"
                      : "bg-[var(--primary)] hover:brightness-105"
                  )}
                >
                  {taskFeedback === "saved" ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Added
                    </>
                  ) : savingTask ? (
                    "Adding…"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      Add task
                    </>
                  )}
                </button>
              </div>
            </motion.form>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
