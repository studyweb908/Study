"use client";

import { useEffect, useSyncExternalStore, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useRegisterStackSheet } from "@/components/ui/stack-recede-provider";
import { getFeelTransition } from "@/lib/motion-feel";
import { cn } from "@/lib/utils";

const EMPTY_SUBSCRIBE = () => () => {};

export type MobileActionSheetItem = {
  id: string;
  label: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  tone?: "default" | "primary" | "danger";
  disabled?: boolean;
  onSelect: () => void;
  testId?: string;
};

type MobileActionSheetProps = {
  open: boolean;
  title: string;
  subtitle?: string;
  items: MobileActionSheetItem[];
  onClose: () => void;
  testId?: string;
};

export function MobileActionSheet({
  open,
  title,
  subtitle,
  items,
  onClose,
  testId,
}: MobileActionSheetProps) {
  const prefersReduced = useReducedMotion();
  const mounted = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );

  useRegisterStackSheet(open);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.1 : 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-testid={testId}
            initial={prefersReduced ? { opacity: 0 } : { y: "100%", opacity: 0.95 }}
            animate={prefersReduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { y: "100%", opacity: 0.9 }}
            transition={getFeelTransition(prefersReduced, "sheet")}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-t-3xl border-t border-[var(--panel-border)] bg-[var(--surface-solid)] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:border"
          >
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[var(--panel-border)]" />
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-4 py-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
                {subtitle ? (
                  <p className="mt-0.5 truncate text-xs text-muted">{subtitle}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Close actions"
                onClick={onClose}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 p-3">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    data-testid={item.testId}
                    onClick={() => {
                      onClose();
                      item.onSelect();
                    }}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] disabled:opacity-50",
                      item.tone === "danger"
                        ? "border-red-500/25 bg-red-500/8 text-red-600 hover:bg-red-500/14 dark:text-red-400"
                        : item.tone === "primary"
                          ? "border-[var(--primary)]/35 bg-[var(--primary-soft)] text-foreground hover:border-[var(--primary)]/60"
                          : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-foreground hover:bg-[var(--panel-hover)]"
                    )}
                  >
                    {Icon ? (
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]",
                          item.tone === "danger"
                            ? "text-red-600 dark:text-red-400"
                            : item.tone === "primary"
                              ? "text-[var(--primary)]"
                              : "text-foreground/80"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.label}</span>
                      {item.description ? (
                        <span className="block truncate text-xs text-muted">{item.description}</span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
