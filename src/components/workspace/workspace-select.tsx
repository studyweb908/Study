"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, FolderKanban } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkspaceCardSummary } from "@/lib/workspace-types";
import { WorkspaceIconGlyph } from "@/components/workspace/workspace-icon-glyph";

type WorkspaceSelectProps = {
  workspaces: WorkspaceCardSummary[];
  value: string;
  onChange: (workspaceId: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
  triggerClassName?: string;
  testId?: string;
};

function getMaterialCount(ws: WorkspaceCardSummary): number {
  return (ws.counts?.notes ?? 0) + (ws.counts?.materials ?? 0);
}

export function WorkspaceSelect({
  workspaces,
  value,
  onChange,
  placeholder = "Choose a workspace",
  allowClear = true,
  className,
  triggerClassName,
  testId,
}: WorkspaceSelectProps) {
  const [open, setOpen] = useState(false);
  const prefersReduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = workspaces.find((w) => w.id === value);

  useEffect(() => {
    if (!open) return;
    const closeOnClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOnClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <button
        type="button"
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-9 w-full max-w-full items-center justify-between gap-2 truncate rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-2.5 text-left text-xs backdrop-blur-md outline-none transition hover:border-foreground/30 focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:max-w-md sm:rounded-xl sm:px-3 sm:text-sm",
          triggerClassName
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected ? (
            <WorkspaceIconGlyph
              icon={selected.icon}
              className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
            />
          ) : (
            <FolderKanban className="h-3.5 w-3.5 shrink-0 text-muted" />
          )}
          <span className={cn("truncate", selected ? "text-foreground" : "text-muted")}>
            {selected ? selected.name : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.ul
            role="listbox"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="dropdown-panel absolute left-0 right-0 z-40 mt-1.5 max-h-60 overflow-y-auto py-1"
          >
            {allowClear ? (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  className={cn(
                    "dropdown-item flex min-h-10 w-full items-center px-3 py-2 text-left text-sm",
                    !value ? "font-medium text-foreground" : "text-muted"
                  )}
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  {placeholder}
                </button>
              </li>
            ) : null}
            {workspaces.map((ws) => {
              const count = getMaterialCount(ws);
              const isSelected = value === ws.id;
              return (
                <li key={ws.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={cn(
                      "dropdown-item flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm",
                      isSelected
                        ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)] hover:bg-[var(--primary)]"
                        : "text-foreground"
                    )}
                    onClick={() => {
                      onChange(ws.id);
                      setOpen(false);
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <WorkspaceIconGlyph
                        icon={ws.icon}
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          isSelected ? "opacity-90" : "text-muted"
                        )}
                      />
                      <span className="truncate">{ws.name}</span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[10px] tabular-nums",
                        isSelected ? "opacity-85" : "text-muted"
                      )}
                    >
                      {count} {count === 1 ? "material" : "materials"}
                    </span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
