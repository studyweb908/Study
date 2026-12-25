"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Lock, RotateCcw, Sparkles } from "lucide-react";
import {
  advanceGemCrackState,
  buildGemShardVectors,
  computeMasteryGemTier,
  createInitialGemCrackState,
  type GemCrackState,
} from "@/lib/phase2-motion";
import { playGemCrackSound, playGemUnlockSound } from "@/lib/phase2-sound";
import { cn } from "@/lib/utils";

type MasteryGemProps = {
  /** Mastery percentage 0..100 determining crystalline tier & facets. */
  score: number;
  /** Optional subtitle overriding default tagline when unlocked. */
  contextLabel?: string;
  size?: "sm" | "md" | "lg";
  surface?: "dark" | "adaptive";
  /** Start unlocked without requiring seal cracking. */
  initialUnlocked?: boolean;
  /** Show compact inline replay control after unlocking. */
  allowReplay?: boolean;
  onUnlock?: (tierId: string) => void;
  className?: string;
  testId?: string;
};

/**
 * Faceted iridescent SVG gem crafted with unique gradient IDs so multiple
 * instances across dashboards & modals render without gradient collisions.
 */
function FacetedGemSvg({
  tierId,
  palette,
  crackedRatio,
  unlocked,
  className,
}: {
  tierId: string;
  palette: ReturnType<typeof computeMasteryGemTier>["palette"];
  crackedRatio: number;
  unlocked: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradTop = `gem-top-${uid}`;
  const gradLeft = `gem-left-${uid}`;
  const gradRight = `gem-right-${uid}`;
  const gradCore = `gem-core-${uid}`;
  const gradPavilion = `gem-pav-${uid}`;
  const gradSeal = `gem-seal-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]", className)}
      aria-hidden="true"
      data-gem-tier={tierId}
    >
      <defs>
        <linearGradient id={gradTop} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.facetLight} stopOpacity={unlocked ? 0.98 : 0.72} />
          <stop offset="55%" stopColor={palette.core} stopOpacity={unlocked ? 0.92 : 0.56} />
          <stop offset="100%" stopColor={palette.facetMid} stopOpacity={unlocked ? 0.95 : 0.6} />
        </linearGradient>
        <linearGradient id={gradLeft} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.facetMid} stopOpacity={unlocked ? 0.96 : 0.62} />
          <stop offset="100%" stopColor={palette.facetDeep} stopOpacity={unlocked ? 0.98 : 0.72} />
        </linearGradient>
        <linearGradient id={gradRight} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.core} stopOpacity={unlocked ? 0.94 : 0.52} />
          <stop offset="55%" stopColor={palette.facetMid} stopOpacity={unlocked ? 0.95 : 0.58} />
          <stop offset="100%" stopColor={palette.facetDeep} stopOpacity={unlocked ? 0.95 : 0.72} />
        </linearGradient>
        <radialGradient id={gradCore} cx="46%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={unlocked ? 0.95 : 0.35} />
          <stop offset="48%" stopColor={palette.core} stopOpacity={unlocked ? 0.55 : 0.14} />
          <stop offset="100%" stopColor={palette.facetMid} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={gradPavilion} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={palette.facetMid} stopOpacity={unlocked ? 0.96 : 0.65} />
          <stop offset="100%" stopColor={palette.facetDeep} stopOpacity={unlocked ? 1 : 0.8} />
        </linearGradient>
        <linearGradient id={gradSeal} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
          <stop offset="50%" stopColor="rgba(148,163,184,0.16)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
        </linearGradient>
      </defs>

      {/* Outer silhouette / halo ring */}
      <polygon
        points="60,8 102,38 88,96 60,114 32,96 18,38"
        fill={palette.facetDeep}
        opacity={unlocked ? 0.25 : 0.18}
      />

      {/* Crown left & right facets */}
      <polygon
        points="60,10 19,40 40,42"
        fill={`url(#${gradLeft})`}
        stroke={palette.rim}
        strokeOpacity={unlocked ? 0.65 : 0.32}
        strokeWidth="0.9"
      />
      <polygon
        points="60,10 101,40 80,42"
        fill={`url(#${gradRight})`}
        stroke={palette.rim}
        strokeOpacity={unlocked ? 0.65 : 0.32}
        strokeWidth="0.9"
      />

      {/* Center table facet */}
      <polygon
        points="60,10 80,42 60,64 40,42"
        fill={`url(#${gradTop})`}
        stroke="#ffffff"
        strokeOpacity={unlocked ? 0.82 : 0.38}
        strokeWidth="1"
      />

      {/* Mid girdle side facets */}
      <polygon
        points="19,40 40,42 32,88"
        fill={`url(#${gradLeft})`}
        stroke={palette.rim}
        strokeOpacity={0.35}
        strokeWidth="0.7"
      />
      <polygon
        points="101,40 80,42 88,88"
        fill={`url(#${gradRight})`}
        stroke={palette.rim}
        strokeOpacity={0.35}
        strokeWidth="0.7"
      />

      {/* Lower pavilion facets */}
      <polygon
        points="40,42 60,64 32,88"
        fill={`url(#${gradPavilion})`}
        stroke={palette.rim}
        strokeOpacity={0.42}
        strokeWidth="0.7"
      />
      <polygon
        points="80,42 60,64 88,88"
        fill={`url(#${gradRight})`}
        stroke={palette.rim}
        strokeOpacity={0.42}
        strokeWidth="0.7"
      />
      <polygon
        points="32,88 60,64 60,111"
        fill={`url(#${gradLeft})`}
        stroke={palette.rim}
        strokeOpacity={0.48}
        strokeWidth="0.8"
      />
      <polygon
        points="88,88 60,64 60,111"
        fill={`url(#${gradPavilion})`}
        stroke={palette.rim}
        strokeOpacity={0.5}
        strokeWidth="0.8"
      />

      {/* Inner fire refraction */}
      <polygon
        points="60,14 96,41 85,87 60,108 35,87 24,41"
        fill={`url(#${gradCore})`}
      />

      {/* Specular catchlight edge */}
      <path
        d="M 42 40 L 60 13 L 72 30"
        fill="none"
        stroke="#ffffff"
        strokeWidth={unlocked ? 2.1 : 1.1}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={unlocked ? 0.92 : 0.45}
      />

      {/* Frosted crystal seal veil when locked */}
      {!unlocked ? (
        <polygon
          points="60,10 101,40 88,88 60,111 32,88 19,40"
          fill={`url(#${gradSeal})`}
          opacity={Math.max(0.18, 0.72 - crackedRatio * 0.45)}
        />
      ) : null}

      {/* Progressive luminous fracture lines while cracking */}
      {!unlocked && crackedRatio > 0 ? (
        <g
          fill="none"
          stroke="#ffffff"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={Math.min(1, 0.65 + crackedRatio * 0.35)}
        >
          <path d="M 60 16 L 54 39 L 65 56 L 58 76" strokeWidth="2.1" />
          <path d="M 54 39 L 33 48" strokeWidth="1.6" />
          {crackedRatio >= 0.45 ? (
            <>
              <path d="M 65 56 L 87 46" strokeWidth="1.8" />
              <path d="M 58 76 L 42 93" strokeWidth="1.5" />
              <path d="M 65 56 L 78 86" strokeWidth="1.6" />
            </>
          ) : null}
        </g>
      ) : null}
    </svg>
  );
}

/**
 * Tap-to-Unlock Mastery Gem inspired by open-ui 1144201000:
 * Encased crystalline artifact that fractures under tactile taps, bursts into
 * prismatic shards, plays a synthesized chord, and unlocks into a pointer-lit
 * floating mastery trophy.
 */
export function TapToUnlockMasteryGem({
  score,
  contextLabel,
  size = "md",
  surface = "adaptive",
  initialUnlocked = false,
  allowReplay = true,
  onUnlock,
  className,
  testId = "mastery-gem",
}: MasteryGemProps) {
  const prefersReduced = useReducedMotion();
  const tier = useMemo(() => computeMasteryGemTier(score), [score]);
  const shards = useMemo(
    () => buildGemShardVectors(tier.palette.shardColors, size === "sm" ? 10 : 14),
    [tier.palette.shardColors, size]
  );

  const [crackState, setCrackState] = useState<GemCrackState>(() =>
    initialUnlocked
      ? {
          phase: "unlocked",
          taps: tier.tapsToUnlock,
          tapsRequired: tier.tapsToUnlock,
          progress: 1,
        }
      : createInitialGemCrackState(tier.tapsToUnlock)
  );
  const [burstKey, setBurstKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const stageRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setCrackState((prev) => {
      if (initialUnlocked) {
        return {
          phase: "unlocked",
          taps: tier.tapsToUnlock,
          tapsRequired: tier.tapsToUnlock,
          progress: 1,
        };
      }
      if (prev.phase === "unlocked") {
        return { ...prev, tapsRequired: tier.tapsToUnlock, taps: tier.tapsToUnlock };
      }
      return {
        ...prev,
        tapsRequired: tier.tapsToUnlock,
        progress: Math.min(1, prev.taps / Math.max(1, tier.tapsToUnlock)),
      };
    });
  }, [initialUnlocked, tier.tapsToUnlock]);

  const unlocked = crackState.phase === "unlocked";
  const isDark = surface === "dark";

  const gemDims =
    size === "lg"
      ? "h-28 w-28 sm:h-32 sm:w-32"
      : size === "sm"
        ? "h-16 w-16"
        : "h-24 w-24 sm:h-28 sm:w-28";

  function handleTap() {
    if (unlocked) {
      setBurstKey((k) => k + 1);
      void playGemUnlockSound();
      return;
    }

    const next = advanceGemCrackState(crackState);
    setCrackState(next);

    if (next.phase === "unlocked") {
      setBurstKey((k) => k + 1);
      void playGemUnlockSound();
      onUnlock?.(tier.id);
    } else {
      setShakeKey((k) => k + 1);
      void playGemCrackSound(next.taps);
    }
  }

  function handleReplaySeal() {
    setCrackState(createInitialGemCrackState(tier.tapsToUnlock));
    setTilt({ rx: 0, ry: 0 });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (prefersReduced) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 18).toFixed(2)),
      ry: Number((px * 22).toFixed(2)),
    });
  }

  const tapsRemaining = Math.max(0, crackState.tapsRequired - crackState.taps);
  const promptText = unlocked
    ? contextLabel || tier.tagline
    : crackState.phase === "cracking"
      ? `${tapsRemaining} more ${tapsRemaining === 1 ? "tap" : "taps"} to break seal`
      : "Tap gem to unlock";

  return (
    <div
      data-testid={testId}
      data-gem-phase={crackState.phase}
      data-gem-tier={tier.id}
      className={cn(
        "relative flex flex-col items-center text-center",
        size === "sm" ? "gap-2" : "gap-3",
        className
      )}
    >
      {/* Interactive Gem Stage */}
      <div className="perspective-1200 relative flex items-center justify-center">
        {/* Ambient radial prism glow */}
        <motion.span
          aria-hidden="true"
          animate={
            prefersReduced
              ? { opacity: unlocked ? 0.55 : 0.24, scale: 1 }
              : unlocked
                ? { opacity: [0.48, 0.72, 0.48], scale: [0.96, 1.08, 0.96] }
                : { opacity: 0.22 + crackState.progress * 0.3, scale: 0.92 + crackState.progress * 0.1 }
          }
          transition={{ duration: 3.2, repeat: unlocked && !prefersReduced ? Infinity : 0, ease: "easeInOut" }}
          className={cn(
            "pointer-events-none absolute rounded-full blur-2xl",
            size === "lg" ? "h-36 w-36" : size === "sm" ? "h-20 w-20" : "h-32 w-32"
          )}
          style={{ backgroundColor: tier.palette.glow }}
        />

        {/* Expanding shockwave ring on burst */}
        <AnimatePresence>
          {burstKey > 0 && !prefersReduced ? (
            <motion.span
              key={`wave-${burstKey}`}
              aria-hidden="true"
              initial={{ scale: 0.45, opacity: 0.9 }}
              animate={{ scale: 2.35, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute h-20 w-20 rounded-full border-2"
              style={{ borderColor: tier.palette.rim }}
            />
          ) : null}
        </AnimatePresence>

        {/* Prismatic crystal shards burst */}
        <AnimatePresence>
          {burstKey > 0 && !prefersReduced ? (
            <div
              key={`shards-${burstKey}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              {shards.map((shard) => (
                <motion.span
                  key={shard.id}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                  animate={{
                    x: shard.x,
                    y: shard.y,
                    scale: [0, shard.scale, shard.scale * 0.5],
                    opacity: [1, 1, 0],
                    rotate: shard.rotate,
                  }}
                  transition={{
                    duration: 0.85,
                    delay: shard.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute"
                  style={{
                    width: shard.shape === "diamond" ? 9 : 8,
                    height: shard.shape === "diamond" ? 9 : 11,
                    backgroundColor: shard.color,
                    clipPath:
                      shard.shape === "diamond"
                        ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                        : "polygon(50% 0%, 100% 100%, 0% 100%)",
                  }}
                />
              ))}
            </div>
          ) : null}
        </AnimatePresence>

        <motion.button
          ref={stageRef}
          type="button"
          data-testid={`${testId}-trigger`}
          onClick={handleTap}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          whileHover={prefersReduced ? undefined : { scale: 1.06 }}
          whileTap={prefersReduced ? undefined : { scale: 0.91 }}
          animate={
            prefersReduced
              ? {}
              : unlocked
                ? {
                    y: [0, -5, 0],
                    rotateX: tilt.rx,
                    rotateY: tilt.ry,
                  }
                : {
                    x: shakeKey > 0 ? [0, -5, 5, -3, 3, 0] : 0,
                    rotateX: tilt.rx * 0.6,
                    rotateY: tilt.ry * 0.6,
                  }
          }
          transition={
            unlocked && !prefersReduced
              ? {
                  y: { duration: 3.4, repeat: Infinity, ease: "easeInOut" },
                  rotateX: { type: "spring", stiffness: 260, damping: 20 },
                  rotateY: { type: "spring", stiffness: 260, damping: 20 },
                }
              : { duration: 0.32 }
          }
          aria-label={
            unlocked
              ? `${tier.label} gem unlocked — tap to shimmer`
              : `Unlock ${tier.label} mastery gem (${crackState.taps} of ${crackState.tapsRequired} taps)`
          }
          className={cn(
            "relative z-10 flex cursor-pointer items-center justify-center rounded-3xl outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
            gemDims
          )}
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* SVG circular crack progress track around sealed gem */}
          {!unlocked ? (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] -rotate-90"
              viewBox="0 0 100 100"
            >
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke={isDark ? "rgba(255,255,255,0.12)" : "var(--panel-border)"}
                strokeWidth="2.5"
                strokeDasharray="6 6"
              />
              <motion.circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke={tier.palette.rim}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 45}
                animate={{
                  strokeDashoffset:
                    2 * Math.PI * 45 * (1 - crackState.progress),
                }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }}
              />
            </svg>
          ) : null}

          <FacetedGemSvg
            tierId={tier.id}
            palette={tier.palette}
            crackedRatio={crackState.progress}
            unlocked={unlocked}
            className={unlocked ? "brightness-105 saturate-110" : "saturate-75"}
          />

          {/* Compact seal lock indicator when locked */}
          {!unlocked ? (
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute bottom-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full border shadow-sm",
                isDark
                  ? "border-white/25 bg-slate-900/90 text-white"
                  : "border-[var(--panel-border)] bg-[var(--surface-solid)] text-foreground"
              )}
            >
              <Lock className="h-3 w-3" />
            </span>
          ) : (
            <motion.span
              key={`check-${burstKey}`}
              aria-hidden="true"
              initial={prefersReduced ? false : { scale: 0, rotate: -25 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 18 }}
              className="pointer-events-none absolute bottom-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </motion.span>
          )}
        </motion.button>
      </div>

      {/* Clean unboxed editorial metadata (zero pill sandwiches) */}
      <div className="space-y-0.5">
        <p
          className={cn(
            "inline-flex items-center gap-1.5 font-semibold tracking-tight",
            size === "sm" ? "text-xs" : "text-sm sm:text-base",
            isDark ? "text-white" : "text-foreground"
          )}
        >
          {unlocked ? (
            <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: tier.palette.rim }} />
          ) : null}
          <span>{unlocked ? tier.label : "Sealed Mastery Gem"}</span>
        </p>
        <p
          className={cn(
            "max-w-[240px] text-xs leading-snug",
            isDark ? "text-slate-300" : "text-muted"
          )}
        >
          {promptText}
        </p>
        <div
          className={cn(
            "flex items-center justify-center gap-2 pt-0.5 font-mono text-[11px] tabular-nums",
            isDark ? "text-slate-400" : "text-muted"
          )}
        >
          <span>{Math.max(0, Math.min(100, Math.round(score)))}% mastery</span>
          <span aria-hidden="true">·</span>
          <span>{unlocked ? "Unlocked" : `${crackState.taps}/${crackState.tapsRequired} cracks`}</span>
          {unlocked && allowReplay ? (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleReplaySeal}
                className={cn(
                  "inline-flex items-center gap-1 font-sans text-[11px] font-medium transition hover:underline",
                  isDark ? "text-sky-300" : "text-[var(--primary)]"
                )}
              >
                <RotateCcw className="h-3 w-3" />
                Reseal
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
