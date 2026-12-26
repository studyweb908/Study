"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import {
  formatStudyDuration,
  normalizeDailyStudyGoalMinutes,
  type WeekStreakDay,
} from "@/lib/dashboard-calendar";
import {
  getStreakSoundEnabled,
  playDuolingoCheckmarkResolveSound,
  playDuolingoDayTickSound,
  playDuolingoStreakSound,
  primeStreakAudio,
  setStreakSoundEnabled,
} from "@/lib/streak-sound";
import {
  DuolingoPngFlame,
  preloadDuolingoStreakFrames,
} from "@/components/dashboard/duolingo-png-flame";
import { cn } from "@/lib/utils";

export type StreakCelebrationReason = "goal_completed" | "preview";

type StreakCelebrationModalProps = {
  open: boolean;
  onClose: () => void;
  currentStreak: number;
  activeToday: boolean;
  weekDays: WeekStreakDay[];
  dailyGoalMinutes?: number;
  studiedSecondsToday?: number;
  reason?: StreakCelebrationReason;
};

const FALLBACK_DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const CHECKMARK_SPARKS = [
  { x: -24, y: -16, color: "#FF9600", size: 7, rot: 20 },
  { x: 24, y: -18, color: "#FFC800", size: 7, rot: -25 },
  { x: -26, y: 12, color: "#FFC800", size: 6, rot: 45 },
  { x: 26, y: 10, color: "#FF9600", size: 6, rot: -35 },
];

/**
 * 110% authentic Duolingo full-screen streak extension celebration powered by:
 * - Real 30-frame transparent PNG sequence (`frame-01.png`..`frame-30.png`)
 * - Real extracted Duolingo MP3 audio (`duo-streak-ignite.mp3` & `duo-streak-coin.mp3` with synth fallback)
 * - Duolingo dark slate canvas (#121B20), rounded Nunito geometry (`font-duo`),
 *   clean open weekly strip with 3D golden coin stamp drop, and #1CB0F6 3D Continue CTA
 */
export function StreakCelebrationModal({
  open,
  onClose,
  currentStreak,
  activeToday,
  weekDays,
  dailyGoalMinutes = 15,
  studiedSecondsToday = 0,
  reason = "preview",
}: StreakCelebrationModalProps) {
  const prefersReduced = useReducedMotion();
  const safeCurrentStreak = Math.max(0, Math.round(currentStreak));
  const goalMinutes = normalizeDailyStudyGoalMinutes(dailyGoalMinutes);

  // Even when previewing before today's goal is completed (including 0-day streak),
  // animate the upcoming +1 transition (`0 -> 1`, `3 -> 4`, etc.) while keeping copy honest.
  const isGoalEarnedOrActive = reason === "goal_completed" || activeToday;
  const targetCount = isGoalEarnedOrActive
    ? Math.max(1, safeCurrentStreak)
    : safeCurrentStreak + 1;
  const startCount = Math.max(0, targetCount - 1);

  // Frame-synced UI stages driven by DuolingoLottieFlame's `enterFrame`
  const [stage, setStage] = useState<
    "dormant" | "old_hiding" | "slammed" | "settled"
  >("dormant");
  const [weekReady, setWeekReady] = useState(false);
  const [todayCoinDropped, setTodayCoinDropped] = useState(false);
  const [ctaReady, setCtaReady] = useState(false);
  const [seqKey, setSeqKey] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const timersRef = useRef<number[]>([]);
  const playAudioOnSeqRef = useRef(true);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    setSoundEnabled(getStreakSoundEnabled());
  }, [open]);

  const resolvedWeekItems = useMemo(() => {
    if (weekDays.length > 0) {
      return weekDays.map((d) => ({
        key: d.dateKey,
        label: d.shortLabel.slice(0, 2),
        isToday: d.isToday,
        active: d.active || (d.isToday && isGoalEarnedOrActive),
      }));
    }
    return FALLBACK_DAYS.map((label, idx) => ({
      key: label,
      label,
      isToday: idx === 0,
      active: idx === 0 && isGoalEarnedOrActive,
    }));
  }, [weekDays, isGoalEarnedOrActive]);

  const startFreshSequence = useCallback(
    (playAudio: boolean) => {
      clearScheduledTimers();
      playAudioOnSeqRef.current = playAudio;
      setSeqKey((k) => k + 1);

      if (prefersReduced) {
        setStage("settled");
        setWeekReady(true);
        setTodayCoinDropped(true);
        setCtaReady(true);
        return;
      }

      setStage("dormant");
      setWeekReady(false);
      setTodayCoinDropped(false);
      setCtaReady(false);
    },
    [clearScheduledTimers, prefersReduced]
  );

  useEffect(() => {
    if (!open) {
      clearScheduledTimers();
      setStage("dormant");
      setWeekReady(false);
      setTodayCoinDropped(false);
      setCtaReady(false);
      return;
    }

    primeStreakAudio();
    void preloadDuolingoStreakFrames();
    startFreshSequence(true);
    return () => clearScheduledTimers();
  }, [open, startFreshSequence, clearScheduledTimers]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleCoilStart = useCallback(() => {
    if (playAudioOnSeqRef.current) {
      void playDuolingoStreakSound();
    }
  }, []);

  const handleHideOldNumber = useCallback(() => {
    setStage((prev) => (prev === "dormant" ? "old_hiding" : prev));
  }, []);

  const handleSlamImpact = useCallback(() => {
    setStage((prev) => (prev === "settled" ? prev : "slammed"));
  }, []);

  const handleSettled = useCallback(() => {
    setStage("settled");
    if (prefersReduced) {
      setWeekReady(true);
      setTodayCoinDropped(true);
      setCtaReady(true);
      return;
    }

    clearScheduledTimers();
    const t1 = window.setTimeout(() => {
      setWeekReady(true);
    }, 100);

    // Drop the golden coin stamp onto Today cleanly after past checks appear
    const t2 = window.setTimeout(() => {
      setTodayCoinDropped(true);
      if (playAudioOnSeqRef.current) {
        const hasTodayActive = resolvedWeekItems.some(
          (item) => item.isToday && item.active
        );
        if (hasTodayActive || !isGoalEarnedOrActive) {
          void playDuolingoCheckmarkResolveSound();
        } else {
          void playDuolingoDayTickSound(2);
        }
      }
    }, 420);

    const t3 = window.setTimeout(() => {
      setCtaReady(true);
    }, 740);

    timersRef.current.push(t1, t2, t3);
  }, [clearScheduledTimers, prefersReduced, resolvedWeekItems, isGoalEarnedOrActive]);

  function handleReplayClick() {
    primeStreakAudio();
    startFreshSequence(true);
  }

  function handleToggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setStreakSoundEnabled(next);
    if (next) {
      primeStreakAudio();
      void playDuolingoStreakSound({ force: true });
    }
  }

  if (typeof document === "undefined") return null;

  const isSlammedOrSettled = stage === "slammed" || stage === "settled";
  const showOldNumber = stage === "dormant";
  const showNewNumber = isSlammedOrSettled;

  const remainingGoalSeconds = Math.max(
    0,
    goalMinutes * 60 - Math.max(0, Math.round(studiedSecondsToday))
  );

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="duolingo-streak-fullscreen"
          role="dialog"
          aria-modal="true"
          aria-labelledby="streak-celebration-title"
          data-testid="streak-celebration-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0 : 0.2 }}
          className="fixed inset-0 z-[130] flex flex-col justify-between overflow-y-auto bg-[#121B20] px-5 py-6 text-white select-none sm:px-8 sm:py-9"
        >
          {/* Minimalist top-bar utility controls matching clean full-screen canvas */}
          <div className="relative z-20 mx-auto flex w-full max-w-xl items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? "Mute streak sound" : "Enable streak sound"}
              data-testid="streak-sound-toggle"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2A3941] bg-[#1A2830] px-3 text-xs font-bold text-[#9DB0B9] transition hover:border-[#3A4D57] hover:text-white"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#FF9600]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#6B7E88]" />
              )}
              <span>{soundEnabled ? "Sound on" : "Muted"}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReplayClick}
                data-testid="streak-replay-button"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2A3941] bg-[#1A2830] px-3 text-xs font-bold text-[#9DB0B9] transition hover:border-[#3A4D57] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close streak celebration"
                data-testid="streak-modal-close"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#2A3941] bg-[#1A2830] text-[#9DB0B9] transition hover:border-[#3A4D57] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Duolingo stage */}
          <div className="relative z-10 mx-auto my-auto flex w-full max-w-[420px] flex-col items-center py-3 text-center">
            {/* Exact 30-frame transparent PNG sequence from Duolingo's streak ignition */}
            <div className="relative flex h-[214px] w-[272px] items-center justify-center sm:h-[246px] sm:w-[312px]">
              <DuolingoPngFlame
                sequenceKey={seqKey}
                onCoilStart={handleCoilStart}
                onHideOldNumber={handleHideOldNumber}
                onSlamImpact={handleSlamImpact}
                onSettled={handleSettled}
                className="h-full w-full"
              />
            </div>

            {/* Hero Counter: Old Grey wipes down on frame 17 -> Orange +1 pops up on Slam (frame 18) */}
            <div
              data-testid="streak-celebration-count"
              className="relative -mt-3 flex h-24 items-center justify-center overflow-hidden sm:h-28"
            >
              <AnimatePresence mode="popLayout">
                {showOldNumber ? (
                  <motion.span
                    key={`old-${seqKey}-${startCount}`}
                    initial={{ scaleY: 1, y: 0, opacity: 1 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : {
                            scaleY: 0.15,
                            y: 22,
                            opacity: 0,
                          }
                    }
                    transition={{ duration: 0.085, ease: "easeIn" }}
                    className="font-duo text-[80px] font-black leading-none tracking-tight text-[#3A4654] tabular-nums sm:text-[94px]"
                  >
                    {startCount}
                  </motion.span>
                ) : null}

                {showNewNumber ? (
                  <motion.span
                    key={`new-${seqKey}-${targetCount}`}
                    initial={
                      prefersReduced
                        ? { scale: 1, opacity: 1 }
                        : { scale: 0.58, y: 20, opacity: 0 }
                    }
                    animate={{
                      scale: prefersReduced ? 1 : [0.58, 1.14, 0.97, 1],
                      y: 0,
                      opacity: 1,
                    }}
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="font-duo text-[86px] font-black leading-none tracking-tight text-[#FFA01A] tabular-nums sm:text-[100px]"
                  >
                    {targetCount}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </div>

            {/* "day streak" title directly beneath numeral */}
            <motion.h2
              id="streak-celebration-title"
              initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.94 }}
              animate={
                stage === "settled" || prefersReduced
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0, y: 12, scale: 0.94 }
              }
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 360, damping: 24 }
              }
              className="font-duo -mt-1 text-[28px] font-extrabold tracking-tight text-[#FFA01A] sm:text-[32px]"
            >
              day streak
            </motion.h2>

            {/* Clean open Mon-Sun Duolingo Weekly Row */}
            <motion.div
              key={`week-strip-${seqKey}`}
              initial={prefersReduced ? false : { opacity: 0, y: 20 }}
              animate={
                weekReady || prefersReduced
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 20 }
              }
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 320, damping: 26 }
              }
              className="mt-8 w-full max-w-[380px]"
            >
              <div className="grid grid-cols-7 gap-2">
                {resolvedWeekItems.map((item) => {
                  const isTodaySlot = item.isToday;
                  const showCheckCircle = isTodaySlot
                    ? todayCoinDropped && (item.active || !isGoalEarnedOrActive)
                    : item.active;

                  return (
                    <div
                      key={item.key}
                      className="flex flex-col items-center gap-2.5"
                    >
                      <span
                        className={cn(
                          "font-duo text-xs font-extrabold tracking-wide",
                          isTodaySlot && showCheckCircle
                            ? "text-[#FFA01A]"
                            : item.isToday
                              ? "text-[#7B8F99]"
                              : showCheckCircle
                                ? "text-[#7B8F99]"
                                : "text-[#51636D]"
                        )}
                      >
                        {item.label}
                      </span>

                      <div className="relative flex h-9 w-9 items-center justify-center sm:h-10 sm:w-10">
                        {/* Base grey empty circle slot */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-[#37464F]"
                        />

                        {/* Burst confetti ticks when today's 3D golden coin lands */}
                        {isTodaySlot && todayCoinDropped && !prefersReduced
                          ? CHECKMARK_SPARKS.map((sp, i) => (
                              <motion.span
                                key={i}
                                aria-hidden="true"
                                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                                animate={{
                                  x: sp.x,
                                  y: sp.y,
                                  scale: [0, 1.15, 0.3],
                                  rotate: sp.rot,
                                  opacity: [1, 0.9, 0],
                                }}
                                transition={{ duration: 0.45, ease: "easeOut" }}
                                className="pointer-events-none absolute rounded-[2px]"
                                style={{
                                  width: sp.size,
                                  height: sp.size,
                                  backgroundColor: sp.color,
                                }}
                              />
                            ))
                          : null}

                        {/* 3D Golden Coin Drop -> Flat Orange Checkmark Circle on landing */}
                        {showCheckCircle ? (
                          <motion.span
                            initial={
                              prefersReduced
                                ? false
                                : isTodaySlot
                                  ? { y: -32, scaleX: 1.2, scaleY: 0.78, opacity: 0 }
                                  : { scale: 0.7, opacity: 0 }
                            }
                            animate={{
                              y: isTodaySlot && !prefersReduced ? [-32, 2, 0] : 0,
                              scaleX:
                                isTodaySlot && !prefersReduced ? [1.2, 1.08, 0.94, 1] : 1,
                              scaleY:
                                isTodaySlot && !prefersReduced ? [0.78, 0.88, 1.06, 1] : 1,
                              opacity: 1,
                            }}
                            transition={
                              prefersReduced
                                ? { duration: 0 }
                                : isTodaySlot
                                  ? { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                                  : { duration: 0.24, ease: "easeOut" }
                            }
                            className={cn(
                              "relative z-10 flex h-full w-full items-center justify-center rounded-full text-[#121B20]",
                              isTodaySlot
                                ? isGoalEarnedOrActive
                                  ? "border-b-[3px] border-[#DF7B00] bg-gradient-to-b from-[#FFCA28] via-[#FFA812] to-[#FF9600]"
                                  : "border-2 border-dashed border-[#FFC800] bg-[#FFA01A]/90"
                                : "bg-[#FFA01A]"
                            )}
                          >
                            <Check
                              className="h-5 w-5 sm:h-[22px] sm:w-[22px]"
                              strokeWidth={3.6}
                            />
                          </motion.span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Motivational Streak Summary in Duolingo centered white copy */}
            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={
                weekReady || prefersReduced
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: 12 }
              }
              transition={{ delay: prefersReduced ? 0 : 0.14, duration: 0.26 }}
              className="font-duo mt-7 max-w-[380px] text-balance text-[15px] font-bold leading-relaxed text-[#E2ECEF] sm:text-base"
            >
              {isGoalEarnedOrActive ? (
                <>
                  You hit your{" "}
                  <span className="text-[#FFA01A]">{goalMinutes}-minute</span>{" "}
                  daily study goal today!
                </>
              ) : safeCurrentStreak > 0 ? (
                <>
                  Spend{" "}
                  <span className="text-[#FFA01A]">
                    {remainingGoalSeconds > 0
                      ? formatStudyDuration(remainingGoalSeconds)
                      : `${goalMinutes}m`}
                  </span>{" "}
                  more in StudyWeb today to reach {targetCount} days (+1).
                </>
              ) : (
                <>
                  Spend{" "}
                  <span className="text-[#FFA01A]">
                    {remainingGoalSeconds > 0
                      ? formatStudyDuration(remainingGoalSeconds)
                      : `${goalMinutes}m`}
                  </span>{" "}
                  in StudyWeb today to earn +1 and start your Day 1 streak.
                </>
              )}
            </motion.p>
          </div>

          {/* Bottom Duolingo Tactile 3D Primary CTA */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={
              ctaReady || prefersReduced
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 20 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 320, damping: 26 }
            }
            className="relative z-10 mx-auto w-full max-w-[380px] pt-2"
          >
            <button
              type="button"
              onClick={onClose}
              data-testid="streak-continue-button"
              className="font-duo h-12 w-full cursor-pointer rounded-2xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-6 text-[15px] font-extrabold uppercase tracking-[0.07em] text-[#131F24] transition-all hover:bg-[#36BEFA] active:translate-y-[3px] active:border-b-0 sm:h-[52px]"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
