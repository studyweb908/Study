"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PortalPopover } from "@/components/ui/portal-popover";
import { cn } from "@/lib/utils";
import type { NoteRecord } from "@/lib/api";

type NoteSelectProps = {
  notes: NoteRecord[];
  value: string;
  onChange: (noteId: string) => void;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
};

export function NoteSelect({
  notes,
  value,
  onChange,
  placeholder = "Select",
  className,
  triggerClassName,
}: NoteSelectProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selected = notes.find((n) => n._id === value);

  return (
    <div className={cn("relative min-w-0", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-11 w-full max-w-full items-center justify-between gap-2 truncate rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-left text-base backdrop-blur-md outline-none transition hover:border-foreground/30 focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-9 sm:max-w-md sm:text-sm",
          triggerClassName
        )}
      >
        <span className={cn("truncate", selected ? "text-foreground" : "text-muted")}>
          {selected ? selected.title : placeholder}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
        />
      </button>

      <PortalPopover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={triggerRef}
        align="stretch"
        role="listbox"
        ariaLabel="Choose note"
        maxHeight={224}
        className="p-1"
      >
        <ul className="space-y-0.5">
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              className={cn(
                "dropdown-item flex min-h-10 w-full items-center px-3 py-2 text-left text-sm sm:min-h-0",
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
          {notes.map((n) => (
            <li key={n._id}>
              <button
                type="button"
                role="option"
                aria-selected={value === n._id}
                className={cn(
                  "dropdown-item flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm sm:min-h-0",
                  value === n._id
                    ? "bg-[var(--primary)] font-medium text-[var(--primary-fg)] hover:bg-[var(--primary)]"
                    : "text-foreground"
                )}
                onClick={() => {
                  onChange(n._id);
                  setOpen(false);
                }}
              >
                <span className="truncate">{n.title}</span>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[10px]",
                    value === n._id ? "opacity-80" : "text-muted"
                  )}
                >
                  {n.fileType}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PortalPopover>
    </div>
  );
}
