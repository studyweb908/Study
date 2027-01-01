"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";
import { getFeelTransition } from "@/lib/motion-feel";
import {
  BREAK_PRESETS,
  FOCUS_PRESETS,
  FOCUS_TIMER_MIN_MINUTES,
  FOCUS_TIMER_STEP_MINUTES,
  angleFromMinutes,
  angleFromPointer,
  computeEndTimeLabel,
  computeRingProgress,
  describeArcPath,
  formatFocusClock,
  getMaxMinutesForMode,
  minutesFromAngle,
  polarToCartesian,
} from "@/lib/phase3-flow";
import { playDialTickSound } from "@/lib/phase3-sound";
import { cn } from "@/lib/utils";

type ScrubbableFocusRingProps = {
  size?: "dock" | "card";
  className?: string;
};

const TICK_COUNT = 60;

export function ScrubbableFocusRing({
  size = "card",
  className,
}: ScrubbableFocusRingProps) {
  const { timer, setDuration, toggleRun, reset, switchMode } = useFocusTimer();
  const prefersReduced = useReducedMotion();
  const gradId = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastSpokenMinuteRef = useRef(timer.durationMinutes);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    lastSpokenMinuteRef.current = timer.durationMinutes;
  }, [timer.mode, timer.durationMinutes]);

  const isFocus = timer.mode === "focus";
  const maxMinutes = getMaxMinutesForMode(timer.mode);
  const totalSeconds = timer.durationMinutes * 60;
  const isRunning = timer.status === "running";
  const isPaused = timer.status === "paused";
  const isComplete = timer.status === "complete";
  const canScrub = !isRunning;

  const pxSize = size === "dock" ? 196 : 228;
  const center = pxSize / 2;
  const trackRadius = size === "dock" ? 72 : 84;
  const tickOuter = trackRadius + (size === "dock" ? 17 : 19);
  const strokeWidth = size === "dock" ? 11 : 12;

  const activeAngleDeg = useMemo(() => {
    if (isRunning || isPaused) {
      const progress = computeRingProgress(timer.remainingSeconds, totalSeconds);
      return Number((progress * 360).toFixed(2));
    }
    if (isComplete) return 359.9;
    return Math.max(8, angleFromMinutes(timer.durationMinutes, FOCUS_TIMER_MIN_MINUTES, maxMinutes));
  }, [isRunning, isPaused, isComplete, timer.remainingSeconds, timer.durationMinutes, totalSeconds, maxMinutes]);

  const arcPath = useMemo(
    () => describeArcPath(center, center, trackRadius, 0, activeAngleDeg),
    [center, trackRadius, activeAngleDeg]
  );

  const knobPos = useMemo(
    () => polarToCartesian(center, center, trackRadius, Math.min(359.9, activeAngleDeg)),
    [center, trackRadius, activeAngleDeg]
  );

  const ticks = useMemo(() => {
    return Array.from({ length: TICK_COUNT }, (_, idx) => {
      const angle = (idx / TICK_COUNT) * 360;
      const isMajor = idx % 5 === 0;
      const len = isMajor ? 8 : 4;
      const inner = tickOuter - len;
      const p1 = polarToCartesian(center, center, inner, angle);
      const p2 = polarToCartesian(center, center, tickOuter, angle);
      const active = angle <= activeAngleDeg + 0.5;
      return { idx, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, isMajor, active };
    });
  }, [center, tickOuter, activeAngleDeg]);

  const presets = isFocus ? FOCUS_PRESETS : BREAK_PRESETS;
  const endTimeLabel = useMemo(
    () => computeEndTimeLabel(timer.remainingSeconds),
    [timer.remainingSeconds]
  );

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (!canScrub || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const angle = angleFromPointer(cx, cy, clientX, clientY);
      const nextMinutes = minutesFromAngle(angle, {
        min: FOCUS_TIMER_MIN_MINUTES,
        max: maxMinutes,
        step: FOCUS_TIMER_STEP_MINUTES,
        previousMinutes: lastSpokenMinuteRef.current,
      });
      if (nextMinutes !== lastSpokenMinuteRef.current) {
        lastSpokenMinuteRef.current = nextMinutes;
        setDuration(nextMinutes);
        const norm = (nextMinutes - FOCUS_TIMER_MIN_MINUTES) / Math.max(1, maxMinutes - FOCUS_TIMER_MIN_MINUTES);
        void playDialTickSound(norm);
      }
    },
    [canScrub, maxMinutes, setDuration]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!canScrub) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setIsDragging(true);
    lastSpokenMinuteRef.current = timer.durationMinutes;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || !canScrub) return;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingRef.current) {
      draggingRef.current = false;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!canScrub) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        toggleRun();
      }
      return;
    }
    const deltaStep = e.shiftKey ? 1 : FOCUS_TIMER_STEP_MINUTES;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(maxMinutes, timer.durationMinutes + deltaStep);
      setDuration(next);
      void playDialTickSound(next / maxMinutes);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.max(FOCUS_TIMER_MIN_MINUTES, timer.durationMinutes - deltaStep);
      setDuration(next);
      void playDialTickSound(next / maxMinutes);
    }
  };

  const accentStart = isFocus ? "#3b82f6" : "#10b981";
  const accentEnd = isFocus ? "#6366f1" : "#14b8a6";
  const glowColor = isFocus ? "rgba(99, 102, 241, 0.34)" : "rgba(16, 185, 129, 0.34)";

  return (
    <div
      className={cn("flex flex-col items-center", className)}
      data-testid={size === "dock" ? "dock-focus-ring" : "planner-focus-ring"}
      data-timer-status={timer.status}
      data-timer-mode={timer.mode}
      data-duration-minutes={timer.durationMinutes}
    >
      {/* Mode switcher */}
      <div
        role="tablist"
        aria-label="Timer mode"
        className="mb-3 inline-flex items-center gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1"
      >
        {(["focus", "break"] as const).map((mode) => {
          const active = timer.mode === mode;
          const slot = timer.slots?.[mode];
          const hasPausedSaved =
            !active && slot && slot.status === "paused" && slot.remainingSeconds > 0;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`focus-mode-tab-${mode}`}
              onClick={() => switchMode(mode)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  e.preventDefault();
                  switchMode(mode === "focus" ? "break" : "focus");
                }
              }}
              className={cn(
                "relative inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                active ? "text-white" : "text-muted hover:text-foreground"
              )}
            >
              {active ? (
                <motion.span
                  layoutId={`focus-mode-pill-${gradId}`}
                  transition={getFeelTransition(prefersReduced, "snappy")}
                  className={cn(
                    "absolute inset-0 rounded-lg shadow-sm",
                    mode === "focus"
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600"
                      : "bg-gradient-to-r from-emerald-600 to-teal-600"
                  )}
                />
              ) : null}
              <span className="relative z-10">
                {mode === "focus" ? "Focus" : "Break"}
              </span>
              {hasPausedSaved ? (
                <span
                  data-testid={`focus-mode-saved-${mode}`}
                  className="relative z-10 rounded-md bg-[var(--surface-solid)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-foreground"
                >
                  {formatFocusClock(slot.remainingSeconds)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Scrubbable SVG Horology Ring */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${isFocus ? "Focus" : "Break"} duration in minutes`}
        aria-valuemin={FOCUS_TIMER_MIN_MINUTES}
        aria-valuemax={maxMinutes}
        aria-valuenow={timer.durationMinutes}
        aria-valuetext={`${timer.durationMinutes} minutes`}
        onKeyDown={handleKeyDown}
        className="relative select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        style={{ width: pxSize, height: pxSize }}
      >
        <svg
          ref={svgRef}
          width={pxSize}
          height={pxSize}
          viewBox={`0 0 ${pxSize} ${pxSize}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn(
            "touch-none select-none overflow-visible",
            canScrub
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
          )}
        >
          <defs>
            <linearGradient id={`ring-grad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={accentStart} />
              <stop offset="100%" stopColor={accentEnd} />
            </linearGradient>
            <filter id={`ring-glow-${gradId}`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor={glowColor} />
            </filter>
          </defs>

          {/* Subtle dial face depth */}
          <circle
            cx={center}
            cy={center}
            r={trackRadius - strokeWidth * 0.72}
            fill="currentColor"
            className="text-foreground/[0.025]"
          />

          {/* 60 radial precision ticks */}
          <g aria-hidden="true">
            {ticks.map((t) => (
              <line
                key={t.idx}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.active ? accentEnd : "currentColor"}
                strokeWidth={t.isMajor ? 2 : 1.25}
                strokeLinecap="round"
                className={
                  t.active
                    ? "opacity-90 transition-colors duration-150"
                    : t.isMajor
                      ? "text-foreground/28"
                      : "text-foreground/14"
                }
              />
            ))}
          </g>

          {/* Recessed background track */}
          <circle
            cx={center}
            cy={center}
            r={trackRadius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-foreground/[0.08]"
          />

          {/* Active swept gradient arc */}
          {arcPath ? (
            <path
              d={arcPath}
              fill="none"
              stroke={`url(#ring-grad-${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              filter={prefersReduced ? undefined : `url(#ring-glow-${gradId})`}
            />
          ) : null}

          {/* Tactile glass thumb knob */}
          <g
            transform={`translate(${knobPos.x}, ${knobPos.y})`}
            style={{
              transition: isDragging ? "none" : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <circle
              r={isDragging ? 15 : 12}
              fill={glowColor}
              className="transition-[r] duration-150"
            />
            <circle
              r={isDragging ? 10 : 8.5}
              fill="#ffffff"
              stroke={accentEnd}
              strokeWidth={2.5}
              className="transition-[r] duration-150"
            />
            <circle
              r={isDragging ? 3 : 2.25}
              fill={accentEnd}
            />
          </g>
        </svg>

        {/* Center tabular clock readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            {isComplete
              ? "Done"
              : isRunning
                ? isFocus
                  ? "Focusing"
                  : "Resting"
                : isPaused
                  ? isFocus
                    ? "Focus paused"
                    : "Break paused"
                  : "Drag dial"}
          </span>
          <span
            data-testid="planner-focus-clock"
            className={cn(
              "mt-0.5 font-mono font-bold leading-none tracking-tight tabular-nums text-foreground",
              size === "dock" ? "text-[34px]" : "text-[40px]"
            )}
          >
            {formatFocusClock(timer.remainingSeconds)}
          </span>
          <span className="mt-1.5 font-mono text-[11px] tabular-nums text-muted">
            {isComplete
              ? `${timer.completedSessions} done today`
              : `Ends ${endTimeLabel}`}
          </span>
        </div>
      </div>

      {/* Quick preset chips */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        {presets.map((preset) => {
          const active = timer.durationMinutes === preset.minutes && !isRunning && !isPaused;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={isRunning}
              onClick={() => {
                lastSpokenMinuteRef.current = preset.minutes;
                setDuration(preset.minutes);
                void playDialTickSound(preset.minutes / maxMinutes);
              }}
              className={cn(
                "min-h-11 min-w-11 whitespace-nowrap rounded-xl border px-3 py-1 font-mono text-xs font-semibold tabular-nums transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-45",
                active
                  ? "border-[var(--primary)]/50 bg-[var(--section-tint)] text-[var(--primary)]"
                  : "border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted hover:text-foreground"
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Primary action row */}
      <div className="mt-3.5 flex w-full items-center justify-center gap-2">
        <button
          type="button"
          onClick={toggleRun}
          data-testid={size === "dock" ? "dock-focus-toggle" : "planner-focus-toggle"}
          className={cn(
            "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition-transform active:scale-[0.97] motion-reduce:active:scale-100",
            isFocus
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105"
              : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105"
          )}
        >
          {isRunning ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              {isPaused
                ? isFocus
                  ? "Resume focus"
                  : "Resume break"
                : isComplete
                  ? "Run again"
                  : isFocus
                    ? "Start focus"
                    : "Start break"}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={reset}
          aria-label={`Reset ${isFocus ? "focus" : "break"} timer`}
          data-testid="planner-focus-reset"
          disabled={timer.status === "idle" && timer.remainingSeconds === totalSeconds}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted transition-colors hover:bg-[var(--panel-hover)] hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
