"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoldToPayButton } from "@/components/ui/hold-to-pay-button";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  confirming?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  confirming = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirming) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, confirming, onCancel]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-description"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!confirming) onCancel();
            }}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="glass-layer-3 relative z-10 my-auto w-full max-w-md overflow-hidden rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={
                    destructive
                      ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/12 text-red-600 dark:text-red-400"
                      : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"
                  }
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="confirm-dialog-title"
                    className="type-title font-semibold text-foreground"
                  >
                    {title}
                  </h2>
                  <p
                    id="confirm-dialog-description"
                    className="type-body mt-2 text-muted"
                  >
                    {description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close dialog"
                disabled={confirming}
                onClick={onCancel}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground active:scale-[0.97] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-start sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="confirm-dialog-cancel"
                disabled={confirming}
                onClick={onCancel}
                className="min-h-12 w-full sm:w-auto"
              >
                {cancelLabel}
              </Button>
              {destructive ? (
                <HoldToPayButton
                  variant="danger"
                  label={`Hold to ${confirmLabel}`}
                  hint="Hold 1 second to confirm · keyboard users press Enter twice"
                  loadingLabel="Deleting…"
                  successLabel="Done"
                  disabled={confirming}
                  onConfirm={onConfirm}
                  data-testid="confirm-dialog-submit"
                  className="w-full sm:min-w-[190px] sm:w-auto"
                />
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  data-testid="confirm-dialog-submit"
                  disabled={confirming}
                  onClick={() => void onConfirm()}
                  className="min-h-11 w-full sm:w-auto"
                >
                  {confirming ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Working…
                    </>
                  ) : (
                    confirmLabel
                  )}
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
