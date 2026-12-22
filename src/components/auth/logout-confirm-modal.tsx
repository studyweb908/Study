"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type LogoutConfirmModalProps = {
  open: boolean;
  userEmail?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function LogoutConfirmModal({
  open,
  userEmail,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="logout-confirm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-3.5 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          data-testid="logout-confirm-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="my-auto w-full max-w-md overflow-hidden rounded-[24px] border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-5 py-4 sm:gap-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  <LogOut className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="logout-confirm-title"
                    className="text-base font-semibold tracking-tight text-foreground"
                  >
                    Do you want to sign out?
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {userEmail
                      ? `Signed in as ${userEmail}`
                      : "You can sign back in anytime."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close sign out confirmation"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition hover:text-foreground sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-4 sm:px-6">
              <p className="text-sm leading-relaxed text-muted">
                Your saved workspaces, study planner blocks, quizzes, and navigation
                preferences remain safely stored in your account.
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--panel-divider)] bg-[var(--background)]/70 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
              <Button
                type="button"
                variant="outline"
                data-testid="logout-confirm-no"
                onClick={onCancel}
                className="w-full sm:w-auto"
              >
                No, stay signed in
              </Button>
              <Button
                type="button"
                data-testid="logout-confirm-yes"
                onClick={onConfirm}
                className="w-full bg-slate-900 text-white hover:bg-slate-800 sm:w-auto dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
              >
                <LogOut className="h-4 w-4" />
                Yes, sign out
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
