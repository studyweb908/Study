"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { isDemoEmail } from "@/lib/demo-seed";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";

export function DeleteAccountSection() {
  const { user, deleteAccount } = useAuth();
  const isDemoUser = isDemoEmail(user?.email);

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const confirmed = confirmText.trim().toUpperCase() === "DELETE";

  function openModal() {
    setConfirmText("");
    setErrorMessage("");
    setModalOpen(true);
  }

  function closeModal() {
    if (deleting) return;
    setModalOpen(false);
    setConfirmText("");
    setErrorMessage("");
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed || deleting || isDemoUser) return;
    setErrorMessage("");
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not delete your study account. Please try again."
      );
      setDeleting(false);
    }
  }

  return (
    <>
      <GlassCard
        data-testid="delete-account-section"
        className="border-red-500/25 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
              <h3 className="text-sm font-semibold text-foreground">
                Delete study account
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {isDemoUser
                ? "The shared demo account cannot be permanently deleted. Use Log out above to switch to your own account."
                : "Permanently remove your StudyWeb account along with all saved notes, study workspaces, quizzes, flashcards, planner tasks, and profile details. This cannot be undone."}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={isDemoUser}
            data-testid="open-delete-account-modal"
            onClick={openModal}
            className="h-11 w-full shrink-0 border-red-500/40 bg-red-500/10 text-red-600 hover:bg-red-500/20 hover:text-red-700 disabled:opacity-50 sm:h-10 sm:w-auto dark:text-red-400 dark:hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
            Delete study account
          </Button>
        </div>
      </GlassCard>

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-dialog-title"
          data-testid="delete-account-modal"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:items-center"
        >
          <div className="glass-stage my-auto w-full max-w-md rounded-3xl p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-500">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4
                    id="delete-account-dialog-title"
                    className="text-base font-bold text-foreground"
                  >
                    Permanently delete account?
                  </h4>
                  <p className="truncate text-xs text-muted">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={deleting}
                aria-label="Close confirmation dialog"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-8 sm:w-8 sm:rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              This will permanently erase your StudyWeb profile, study profile
              answers, workspaces, notes, quizzes, flashcards, and streak history.
              To confirm, type{" "}
              <span className="font-mono font-bold text-foreground">DELETE</span>{" "}
              below.
            </p>

            {errorMessage ? (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
              >
                {errorMessage}
              </div>
            ) : null}

            <form onSubmit={handleDelete} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="delete-account-confirm-input"
                  className="mb-1.5 block text-xs font-medium text-muted"
                >
                  Confirmation
                </label>
                <Input
                  id="delete-account-confirm-input"
                  data-testid="delete-account-confirm-input"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Type DELETE to confirm"
                  className="text-base sm:text-sm"
                  autoFocus
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                  disabled={deleting}
                  className="h-11 w-full sm:h-9 sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!confirmed || deleting}
                  data-testid="confirm-delete-account-button"
                  className="h-11 w-full bg-red-600 text-white hover:bg-red-700 disabled:opacity-45 sm:h-9 sm:w-auto"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting…
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Permanently delete account
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
