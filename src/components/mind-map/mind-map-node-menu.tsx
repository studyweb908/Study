"use client";

import { useRef, useState } from "react";
import { MoreVertical, Trash2 } from "lucide-react";
import { PortalPopover } from "@/components/ui/portal-popover";
import { cn } from "@/lib/utils";

type MindMapNodeMenuProps = {
  onDelete: () => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
};

const menuButtonClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/30 bg-black/50 text-white shadow-sm transition hover:bg-black/70 sm:h-7 sm:w-7 sm:rounded-md";

export function MindMapNodeMenu({
  onDelete,
  disabled,
  className,
  buttonClassName,
}: MindMapNodeMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  if (disabled) return null;

  return (
    <div className={cn("relative shrink-0", className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Node options"
        aria-expanded={open}
        aria-haspopup="menu"
        data-node-menu
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(menuButtonClass, buttonClassName)}
      >
        <MoreVertical className="h-4 w-4" strokeWidth={2.5} />
      </button>
      <PortalPopover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={buttonRef}
        align="end"
        minWidth={132}
        ariaLabel="Mind map node actions"
        className="p-1"
      >
        <button
          type="button"
          role="menuitem"
          aria-label="Delete node"
          className="dropdown-item flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400 sm:min-h-8"
          onClick={() => {
            setOpen(false);
            onDelete();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} />
          Delete node
        </button>
      </PortalPopover>
    </div>
  );
}

export function removeMindMapNode(
  nodes: { id: string; parentId: string | null }[],
  nodeId: string
): { id: string; label: string; parentId: string | null; detail?: string }[] {
  const toRemove = new Set<string>();
  function collect(id: string) {
    toRemove.add(id);
    nodes.filter((n) => n.parentId === id).forEach((n) => collect(n.id));
  }
  collect(nodeId);
  return nodes.filter((n) => !toRemove.has(n.id)) as {
    id: string;
    label: string;
    parentId: string | null;
    detail?: string;
  }[];
}
