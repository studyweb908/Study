"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Lightbulb,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { ApiError, aiApi } from "@/lib/api";
import {
  buildLocalConceptScaffolding,
  type ExplainConceptInput,
} from "@/lib/study-engagement";
import { getFeelTransition } from "@/lib/motion-feel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useRegisterStackSheet,
  useStackRecedeControls,
} from "@/components/ui/stack-recede-provider";
import { cn } from "@/lib/utils";

type TutorMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

type ExplainBottomSheetProps = {
  open: boolean;
  concept: ExplainConceptInput | null;
  workspaceId?: string;
  continueLabel?: string;
  onContinue?: () => void;
  onClose: () => void;
};

const QUICK_FOLLOWUPS = [
  { id: "simple", label: "Explain simply", kind: "simple" as const },
  { id: "analogy", label: "Real-world analogy", kind: "analogy" as const },
  { id: "mnemonic", label: "Memory trick", kind: "mnemonic" as const },
];

function TypingDots({ reduced }: { reduced: boolean }) {
  return (
    <span
      aria-label="Thinking"
      className="inline-flex items-center gap-1 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2"
    >
      {[0, 1, 2].map((dot) => (
        <motion.span
          key={dot}
          animate={
            reduced
              ? { opacity: 0.7 }
              : { opacity: [0.35, 1, 0.35], y: [0, -2.5, 0] }
          }
          transition={
            reduced
              ? { duration: 0 }
              : {
                  duration: 0.9,
                  repeat: Infinity,
                  delay: dot * 0.14,
                  ease: "easeInOut",
                }
          }
          className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]"
        />
      ))}
    </span>
  );
}

function ExplainSheetSession({
  concept,
  workspaceId,
  continueLabel,
  onContinue,
  onClose,
  titleId,
}: {
  concept: ExplainConceptInput;
  workspaceId?: string;
  continueLabel: string;
  onContinue?: () => void;
  onClose: () => void;
  titleId: string;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  const { setDragDismissFraction, snapBackOpen } = useStackRecedeControls();
  const dragY = useMotionValue(0);
  const scaffold = buildLocalConceptScaffolding(concept);

  const [messages, setMessages] = useState<TutorMessage[]>(() => [
    {
      id: "intro-breakdown",
      role: "assistant",
      text: scaffold.summary,
    },
  ]);
  const [typing, setTyping] = useState(false);
  const [questionInput, setQuestionInput] = useState("");
  const [quotaError, setQuotaError] = useState("");
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "end",
    });
  }, [messages.length, typing, prefersReduced]);

  async function askTutor(
    promptText: string,
    fallbackKind?: "simple" | "analogy" | "mnemonic"
  ) {
    const trimmed = promptText.trim();
    if (!trimmed || typing) return;
    seqRef.current += 1;
    const userMsgId = `u-${seqRef.current}`;
    const nextHistory = [
      ...messages.map((m) => ({ role: m.role, content: m.text })),
      { role: "user" as const, content: trimmed },
    ];

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", text: trimmed },
    ]);
    setQuestionInput("");
    setQuotaError("");
    setTyping(true);

    const contextualPrompt = [
      `Concept question: "${concept.prompt}"`,
      concept.userAnswer ? `Student answered: "${concept.userAnswer}"` : "",
      `Correct answer: "${concept.expectedAnswer}"`,
      concept.explanation ? `Notes context: "${concept.explanation}"` : "",
      `Student request: ${trimmed}`,
      "Reply in 2-4 clear, encouraging sentences focused on intuition and recall.",
    ]
      .filter(Boolean)
      .join("\n");

    let replyText = "";
    try {
      const res = await aiApi.explain({
        message: contextualPrompt,
        workspaceId,
        history: nextHistory.slice(-6),
      });
      replyText = (res.reply || "").trim();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.quotaExceeded)) {
        setQuotaError(
          err.message ||
            "Free daily AI limit reached. Upgrade to Pro or enable Demo Pro Preview in Settings > Plan & Usage."
        );
      }
      replyText = "";
    }

    if (!replyText) {
      if (fallbackKind === "simple") {
        replyText = scaffold.simpleVersion;
      } else if (fallbackKind === "analogy") {
        replyText = scaffold.analogy;
      } else if (fallbackKind === "mnemonic") {
        replyText = scaffold.memoryHook;
      } else {
        replyText = `${scaffold.simpleVersion} ${scaffold.memoryHook}`;
      }
    }

    seqRef.current += 1;
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${seqRef.current}`,
        role: "assistant",
        text: replyText || scaffold.simpleVersion,
      },
    ]);
    setTyping(false);
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void askTutor(questionInput);
  }

  return (
    <motion.div
      drag="y"
      dragConstraints={{ top: 0, bottom: 420 }}
      dragElastic={{ top: 0.04, bottom: 0.35 }}
      dragMomentum={false}
      style={prefersReduced ? undefined : { y: dragY }}
      onDrag={(_, info) => {
        if (prefersReduced) return;
        setDragDismissFraction(Math.max(0, Math.min(1, info.offset.y / 260)));
      }}
      onDragEnd={(_, info) => {
        if (info.velocity.y > 420 || info.offset.y > 125) {
          setDragDismissFraction(1);
          onClose();
          return;
        }
        snapBackOpen();
        animate(dragY, 0, getFeelTransition(prefersReduced, "sheet"));
      }}
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 22 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={getFeelTransition(prefersReduced, "sheet")}
      className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl sm:rounded-3xl"
    >
      {/* Mobile Sheet Grabber */}
      <div className="flex cursor-grab justify-center pt-2.5 sm:hidden" aria-hidden="true">
        <span className="h-1.5 w-12 rounded-full bg-[var(--panel-border)]" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
            <Bot className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--primary)]">
              Concept breakdown
            </p>
            <h2
              id={titleId}
              className="mt-0.5 line-clamp-2 text-sm font-bold text-foreground sm:text-base"
            >
              {scaffold.headline}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close explanation sheet"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Prompt & Answer anchor chips */}
      <div className="border-b border-[var(--panel-divider)] bg-[var(--panel-subtle)]/70 px-4 py-3 sm:px-5">
        <p className="break-words text-xs font-medium text-foreground sm:text-sm">
          {concept.prompt}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {concept.userAnswer &&
          concept.userAnswer.trim().toLowerCase() !==
            concept.expectedAnswer.trim().toLowerCase() ? (
            <span className="inline-flex max-w-full flex-wrap items-start gap-1 rounded-lg border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-amber-800 dark:text-amber-300">
              <span className="shrink-0 font-semibold">Your pick:</span>
              <span className="min-w-0 break-words whitespace-normal">{concept.userAnswer}</span>
            </span>
          ) : null}
          <span className="inline-flex max-w-full flex-wrap items-start gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-emerald-800 dark:text-emerald-300">
            <span className="shrink-0 font-semibold">Answer:</span>
            <span className="min-w-0 break-words whitespace-normal">{concept.expectedAnswer}</span>
          </span>
        </div>
      </div>

      {/* Staggered Mini-Tutor Messages */}
      <div className="scrollbar-thin min-h-[140px] flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5 sm:px-5">
        {messages.map((msg, idx) => (
          <motion.div
            key={msg.id}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.18, delay: idx === 0 ? 0.04 : 0 }}
            className={cn(
              "flex",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            <div
              className={cn(
                "max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm",
                msg.role === "user"
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground"
              )}
            >
              {msg.text}
            </div>
          </motion.div>
        ))}

        {typing ? (
          <div className="flex justify-start">
            <TypingDots reduced={prefersReduced} />
          </div>
        ) : null}
        <div ref={scrollEndRef} />
      </div>

      {/* Quick Depth Chips + Follow-up Ask + Continuation Bar */}
      <div className="space-y-2.5 border-t border-[var(--panel-divider)] bg-[var(--surface-solid)] px-4 py-3 sm:px-5">
        {quotaError ? (
          <div
            role="alert"
            data-testid="explain-quota-alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
          >
            <span className="inline-flex min-w-0 flex-1 items-start gap-1.5">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{quotaError}</span>
            </span>
            <Link
              href="/settings#plan-usage"
              onClick={onClose}
              className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Upgrade or Test Pro
            </Link>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_FOLLOWUPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              disabled={typing}
              data-testid={`explain-chip-${chip.id}`}
              onClick={() => void askTutor(chip.label, chip.kind)}
              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 text-[11px] font-semibold text-foreground transition hover:border-[var(--primary)]/50 hover:bg-[var(--primary-soft)] disabled:opacity-50"
            >
              <Lightbulb className="h-3 w-3 text-amber-500" aria-hidden="true" />
              {chip.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <Input
            data-testid="explain-sheet-input"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask a quick why or what-if…"
            disabled={typing}
            className="h-10 rounded-xl text-xs sm:text-sm"
          />
          <Button
            type="submit"
            size="sm"
            disabled={typing || !questionInput.trim()}
            className="h-10 shrink-0 rounded-xl px-3"
            aria-label="Send follow-up question"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </form>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <Sparkles className="h-3 w-3 text-[var(--primary)]" aria-hidden="true" />
            Stays inside your study session
          </span>
          <Button
            type="button"
            size="sm"
            data-testid="explain-sheet-continue"
            onClick={() => {
              onClose();
              onContinue?.();
            }}
            className="h-9 rounded-xl px-4 text-xs font-semibold"
          >
            {continueLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Native <dialog> bottom-sheet explainer modeled on Elevate's Explain Sheet (`21ar/open-ui Shots 1597478255`)
 * and Modern Web Guidance modal containment (`dialog:modal` + `closedby="any"` + fallback).
 */
export function ExplainBottomSheet({
  open,
  concept,
  workspaceId,
  continueLabel = "Got it — keep studying",
  onContinue,
  onClose,
}: ExplainBottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const titleId = useId();

  useRegisterStackSheet(Boolean(open && concept));

  const requestCloseDialog = useCallback(() => {
    if (typeof window !== "undefined" && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    dialogRef.current?.close();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && concept) {
      if (!dialog.open) {
        dialog.showModal();
      }
      if (typeof window !== "undefined") {
        const currentState =
          window.history.state && typeof window.history.state === "object"
            ? (window.history.state as Record<string, unknown>)
            : {};
        if (currentState.studyExplainSheet !== true) {
          try {
            window.history.pushState(
              { ...currentState, studyExplainSheet: true },
              ""
            );
            pushedHistoryRef.current = true;
          } catch {
            pushedHistoryRef.current = false;
          }
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, concept]);

  useEffect(() => {
    if (!open || !concept || typeof window === "undefined") return;
    const onPopState = () => {
      pushedHistoryRef.current = false;
      if (dialogRef.current?.open) {
        dialogRef.current.close();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [open, concept]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Fallback for Safari/engines missing closedby="any"
    let cleanupBackdrop: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupBackdrop = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupBackdrop?.();
    };
  }, [onClose]);

  const sessionKey = concept
    ? `${concept.mode || "quiz"}::${concept.prompt}::${concept.userAnswer || ""}`
    : "empty";

  return (
    <dialog
      ref={dialogRef}
      data-testid="explain-bottom-sheet"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      className="study-explain-dialog mx-auto mb-0 mt-auto w-full sm:my-auto sm:w-[92vw]"
    >
      {open && concept ? (
        <ExplainSheetSession
          key={sessionKey}
          concept={concept}
          workspaceId={workspaceId}
          continueLabel={continueLabel}
          onContinue={onContinue}
          onClose={requestCloseDialog}
          titleId={titleId}
        />
      ) : null}
    </dialog>
  );
}
