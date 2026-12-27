"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type PortalPopoverProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  align?: "start" | "end" | "stretch";
  minWidth?: number;
  maxHeight?: number;
  sideOffset?: number;
  className?: string;
  role?: "menu" | "listbox" | "dialog";
  ariaLabel?: string;
  children: ReactNode;
};

type PositionState = {
  top?: number;
  bottom?: number;
  left: number;
  width?: number;
  minWidth?: number;
  maxWidth: number;
  maxHeight: number;
  placement: "bottom" | "top";
};

const VIEWPORT_PADDING = 8;

export function PortalPopover({
  open,
  onClose,
  anchorRef,
  align = "end",
  minWidth = 168,
  maxHeight = 280,
  sideOffset = 6,
  className,
  role = "menu",
  ariaLabel,
  children,
}: PortalPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<PositionState | null>(null);

  const computePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor || typeof window === "undefined") return;

    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const maxAllowedWidth = Math.max(120, vw - VIEWPORT_PADDING * 2);
    const panelWidth =
      panelRef.current?.offsetWidth ||
      (align === "stretch" ? rect.width : Math.max(minWidth, rect.width));
    const effectiveWidth =
      align === "stretch"
        ? Math.min(rect.width, maxAllowedWidth)
        : Math.min(Math.max(panelWidth, minWidth), maxAllowedWidth);

    let left =
      align === "end"
        ? rect.right - effectiveWidth
        : rect.left;

    if (left + effectiveWidth > vw - VIEWPORT_PADDING) {
      left = vw - VIEWPORT_PADDING - effectiveWidth;
    }
    if (left < VIEWPORT_PADDING) {
      left = VIEWPORT_PADDING;
    }

    const spaceBelow = Math.max(0, vh - rect.bottom - sideOffset - VIEWPORT_PADDING);
    const spaceAbove = Math.max(0, rect.top - sideOffset - VIEWPORT_PADDING);
    const measuredHeight = panelRef.current?.scrollHeight || 0;
    const preferredNeeded = measuredHeight > 0 ? Math.min(measuredHeight, maxHeight) : 200;

    const openTop = spaceBelow < preferredNeeded && spaceAbove > spaceBelow;
    const availableHeight = openTop ? spaceAbove : spaceBelow;
    const resolvedMaxHeight = Math.max(110, Math.min(maxHeight, availableHeight));

    setPos({
      ...(openTop
        ? { bottom: vh - rect.top + sideOffset }
        : { top: rect.bottom + sideOffset }),
      left,
      ...(align === "stretch"
        ? { width: Math.min(rect.width, maxAllowedWidth) }
        : { minWidth: Math.min(minWidth, maxAllowedWidth) }),
      maxWidth: maxAllowedWidth,
      maxHeight: resolvedMaxHeight,
      placement: openTop ? "top" : "bottom",
    });
  }, [align, anchorRef, maxHeight, minWidth, sideOffset]);

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
    const raf = window.requestAnimationFrame(computePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (anchorRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };

    const handleViewportChange = () => {
      computePosition();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, anchorRef, onClose, computePosition]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={panelRef}
      role={role}
      aria-label={ariaLabel}
      data-placement={pos?.placement ?? "bottom"}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        top: pos?.top,
        bottom: pos?.bottom,
        left: pos?.left ?? -9999,
        width: pos?.width,
        minWidth: pos?.minWidth,
        maxWidth: pos?.maxWidth,
        maxHeight: pos?.maxHeight,
        visibility: pos ? "visible" : "hidden",
      }}
      className={cn(
        "dropdown-panel z-[95] overflow-y-auto overscroll-contain shadow-2xl",
        className
      )}
    >
      {children}
    </div>,
    document.body
  );
}
