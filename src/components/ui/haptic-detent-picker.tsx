"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { getFeelTransition } from "@/lib/motion-feel";
import { findClosestDetentIndex, triggerLightHaptic } from "@/lib/phase1-motion";
import { cn } from "@/lib/utils";

export type HapticDetentItem<T extends string | number> = {
  value: T;
  label: string;
  sublabel?: string;
};

type HapticDetentPickerProps<T extends string | number> = {
  items: HapticDetentItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  "data-testid"?: string;
};

/**
 * Scroll-snap detent selector following Modern Web Guidance scroll-snap-realtime-feedback:
 * - Native `scrollsnapchanging` + `scrollsnapchange` listeners where supported
 * - RAF + geometric distance + `scrollend` fallback for Safari/Firefox
 * - Light haptic tick (`navigator.vibrate(8)` where available) + crisp spring snap so Safari iPhone feels tactile without vibrate()
 * - Fast flicks always settle cleanly onto a discrete detent value
 */
export function HapticDetentPicker<T extends string | number>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
  "data-testid": testId,
}: HapticDetentPickerProps<T>) {
  const prefersReduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pendingValue, setPendingValue] = useState<T | null>(null);
  const [snapPulseKey, setSnapPulseKey] = useState(0);
  const lastHapticValueRef = useRef<T>(value);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  const listId = useId();

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const computeClosestIndex = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 0;
    const centers = itemRefs.current.map((btn) =>
      btn ? btn.offsetLeft + btn.offsetWidth / 2 : 0
    );
    return findClosestDetentIndex(el.scrollLeft, el.clientWidth, centers);
  }, []);

  const commitIndex = useCallback(
    (index: number, withHaptic: boolean) => {
      const target = items[index];
      if (!target) return;
      setPendingValue(null);
      const btn = itemRefs.current[index];
      if (btn && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "nearest",
          inline: "center",
        });
      }
      if (target.value !== valueRef.current) {
        if (withHaptic) {
          triggerLightHaptic(8);
        }
        lastHapticValueRef.current = target.value;
        setSnapPulseKey((k) => k + 1);
        onChangeRef.current(target.value);
      }
    },
    [items, prefersReduced]
  );

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const handleSnapChanging = (event: Event) => {
      const snapEvent = event as Event & { snapTargetInline?: Element | null };
      const targetNode = snapEvent.snapTargetInline;
      const idx = itemRefs.current.findIndex((btn) => btn === targetNode);
      if (idx >= 0 && items[idx]) {
        const nextVal = items[idx].value;
        setPendingValue(nextVal);
        if (lastHapticValueRef.current !== nextVal) {
          lastHapticValueRef.current = nextVal;
          triggerLightHaptic(6);
        }
      }
    };

    const handleSnapChange = (event: Event) => {
      const snapEvent = event as Event & { snapTargetInline?: Element | null };
      const targetNode = snapEvent.snapTargetInline;
      const idx = itemRefs.current.findIndex((btn) => btn === targetNode);
      if (idx >= 0) {
        commitIndex(idx, false);
      }
    };

    if ("onscrollsnapchanging" in HTMLElement.prototype) {
      el.addEventListener("scrollsnapchanging", handleSnapChanging);
      el.addEventListener("scrollsnapchange", handleSnapChange);
      return () => {
        el.removeEventListener("scrollsnapchanging", handleSnapChanging);
        el.removeEventListener("scrollsnapchange", handleSnapChange);
      };
    }

    let rafId: number | null = null;
    let settleTimer: number | null = null;

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const idx = computeClosestIndex();
          const item = items[idx];
          if (item) {
            setPendingValue(item.value);
            if (lastHapticValueRef.current !== item.value) {
              lastHapticValueRef.current = item.value;
              triggerLightHaptic(6);
            }
          }
        });
      }
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        commitIndex(computeClosestIndex(), true);
      }, 110);
    };

    const onScrollEnd = () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      commitIndex(computeClosestIndex(), true);
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", onScrollEnd);

    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onScrollEnd);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [items, computeClosestIndex, commitIndex]);

  const selectDetent = (item: HapticDetentItem<T>, index: number) => {
    if (item.value !== value) {
      triggerLightHaptic(9);
      setSnapPulseKey((k) => k + 1);
    }
    lastHapticValueRef.current = item.value;
    setPendingValue(null);
    onChange(item.value);
    const btn = itemRefs.current[index];
    if (btn && typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-testid={testId}
      className={cn(
        "glass-layer-1 relative flex items-center rounded-2xl p-1.5",
        className
      )}
    >
      <div
        ref={trackRef}
        id={listId}
        className="scrollbar-none relative flex w-full snap-x snap-mandatory items-center gap-1.5 overflow-x-auto px-1 py-0.5"
      >
        {items.map((item, idx) => {
          const active = item.value === value;
          const isPending = pendingValue === item.value && !active;
          return (
            <button
              key={String(item.value)}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              data-detent-value={String(item.value)}
              data-active={active ? "true" : "false"}
              onClick={() => selectDetent(item, idx)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  const next = (idx + 1) % items.length;
                  selectDetent(items[next], next);
                  itemRefs.current[next]?.focus();
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const prev = (idx - 1 + items.length) % items.length;
                  selectDetent(items[prev], prev);
                  itemRefs.current[prev]?.focus();
                }
              }}
              className={cn(
                "relative flex min-h-11 min-w-11 shrink-0 snap-center snap-always flex-col items-center justify-center rounded-xl px-3.5 py-1.5 text-center transition-colors duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                active
                  ? "text-[var(--primary-fg)]"
                  : isPending
                    ? "bg-[var(--panel-hover)] text-foreground"
                    : "text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
              )}
            >
              {active ? (
                <motion.span
                  layoutId={prefersReduced ? undefined : `detent-pill-${listId}`}
                  transition={getFeelTransition(prefersReduced, "snappy")}
                  className="absolute inset-0 rounded-xl bg-[var(--primary)] shadow-[0_4px_14px_-4px_var(--primary-glow),inset_0_1px_0_rgba(255,255,255,0.28)]"
                />
              ) : null}
              <motion.span
                key={prefersReduced ? "label-reduced" : `label-${snapPulseKey}`}
                initial={prefersReduced || !active ? false : { scale: 0.94 }}
                animate={{ scale: 1 }}
                transition={getFeelTransition(prefersReduced, "snappy")}
                className="relative z-10 flex items-center gap-1 whitespace-nowrap text-xs font-semibold"
              >
                {item.label}
              </motion.span>
              {item.sublabel ? (
                <span
                  className={cn(
                    "relative z-10 whitespace-nowrap text-xs",
                    active ? "opacity-90" : "opacity-75"
                  )}
                >
                  {item.sublabel}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
