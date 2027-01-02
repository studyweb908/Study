"use client";

import { useEffect, useRef, type RefObject } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2, Mic, Sparkles, Volume2, Waves } from "lucide-react";
import {
  computeOrbModeProfile,
  type VoiceOrbPhase,
} from "@/lib/phase2-motion";
import { cn } from "@/lib/utils";

type LiquidVoiceOrbProps = {
  mode: VoiceOrbPhase;
  /** Normalized audio RMS level (0..1). */
  audioLevel?: number;
  /** Optional mutable ref updated at 60Hz to avoid parent React re-renders. */
  audioLevelRef?: RefObject<number>;
  size?: "default" | "compact";
  disabled?: boolean;
  onClick: () => void;
  ariaLabel: string;
  className?: string;
};

function isContinuousOrbPhase(phase: VoiceOrbPhase): boolean {
  return (
    phase === "listening" ||
    phase === "transcribing" ||
    phase === "thinking" ||
    phase === "speaking"
  );
}

function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  time: number,
  freq: number,
  amp: number,
  phaseOffset: number,
  stretchX = 1,
  stretchY = 1
) {
  const steps = 64;
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i < steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const w1 = Math.sin(theta * freq + time * 1.65 + phaseOffset);
    const w2 = Math.cos(theta * (freq + 2) - time * 1.2 + phaseOffset * 1.4);
    const w3 = Math.sin(theta * 2 + time * 0.85 - phaseOffset * 0.7);
    const r = baseRadius * (1 + amp * (w1 * 0.52 + w2 * 0.3 + w3 * 0.18));
    pts.push({
      x: cx + Math.cos(theta) * r * stretchX,
      y: cy + Math.sin(theta) * r * stretchY,
    });
  }

  ctx.beginPath();
  const firstMidX = (pts[steps - 1].x + pts[0].x) / 2;
  const firstMidY = (pts[steps - 1].y + pts[0].y) / 2;
  ctx.moveTo(firstMidX, firstMidY);
  for (let i = 0; i < steps; i += 1) {
    const curr = pts[i];
    const next = pts[(i + 1) % steps];
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
  }
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(124, 58, 237, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Fluid iridescent Voice Tutor Orb inspired by open-ui 1212481100 + 1369893032.
 * Uses high-DPI canvas harmonic metaball lobes, optical glass specular rims,
 * orbital energy filaments, and reactive audio-amplitude deformation with zero
 * 60Hz React state updates. Pauses requestAnimationFrame when idle or offscreen.
 */
export function LiquidVoiceOrb({
  mode,
  audioLevel = 0,
  audioLevelRef,
  size = "default",
  disabled = false,
  onClick,
  ariaLabel,
  className,
}: LiquidVoiceOrbProps) {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<VoiceOrbPhase>(mode);
  const levelRef = useRef<number>(audioLevel);
  const externalLevelRef = useRef<RefObject<number> | undefined>(audioLevelRef);
  const smoothLevelRef = useRef<number>(0);
  const pointerRef = useRef<{ tx: number; ty: number; x: number; y: number }>({
    tx: 0,
    ty: 0,
    x: 0,
    y: 0,
  });
  const isDarkRef = useRef<boolean>(false);
  const inViewportRef = useRef<boolean>(true);
  const scheduleDrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    scheduleDrawRef.current?.();
  }, [mode]);

  useEffect(() => {
    externalLevelRef.current = audioLevelRef;
  }, [audioLevelRef]);

  useEffect(() => {
    levelRef.current = Math.max(0, Math.min(1, audioLevel));
  }, [audioLevel]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const syncTheme = () => {
      isDarkRef.current = document.documentElement.dataset.theme === "dark";
      scheduleDrawRef.current?.();
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(100, Math.round(rect.width * dpr));
      const h = Math.max(100, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      resize();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      // Smooth incoming RMS level and pointer parallax
      const liveLevel = externalLevelRef.current
        ? Math.max(0, Math.min(1, externalLevelRef.current.current || 0))
        : levelRef.current;
      smoothLevelRef.current += (liveLevel - smoothLevelRef.current) * 0.22;
      const p = pointerRef.current;
      p.x += (p.tx - p.x) * 0.12;
      p.y += (p.ty - p.y) * 0.12;

      const activeMode = modeRef.current;
      const profile = computeOrbModeProfile(activeMode, smoothLevelRef.current);
      const isDark = isDarkRef.current;
      const palette = isDark ? profile.paletteDark : profile.paletteLight;

      t += dt * profile.rotationSpeed;

      const w = canvas.width;
      const h = canvas.height;
      const size = Math.min(w, h);
      const cx = w / 2 + p.x * size * 0.025;
      const cy = h / 2 + p.y * size * 0.025;

      const breathe = 1 + Math.sin(t * profile.pulseSpeed * 0.9) * 0.035;
      const baseR = size * profile.baseRadiusRatio * breathe;

      ctx.clearRect(0, 0, w, h);

      // 1. Soft atmospheric outer bloom
      const auraGrad = ctx.createRadialGradient(cx, cy, baseR * 0.25, cx, cy, baseR * 1.92);
      auraGrad.addColorStop(0, hexToRgba(palette[0], isDark ? 0.34 * profile.glowIntensity : 0.26 * profile.glowIntensity));
      auraGrad.addColorStop(0.5, hexToRgba(palette[2], isDark ? 0.16 * profile.glowIntensity : 0.14 * profile.glowIntensity));
      auraGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.92, 0, Math.PI * 2);
      ctx.fill();

      // 2. Concentric acoustic echo rings for active states
      const ringCount = activeMode === "listening" || activeMode === "speaking" || activeMode === "thinking" ? 3 : 2;
      for (let i = 0; i < ringCount; i += 1) {
        const cycle = (t * 0.36 + i / ringCount) % 1;
        const rr = baseR * (1.06 + cycle * (0.48 + profile.rippleStrength * 0.24));
        const alpha = (1 - cycle) * (isDark ? 0.36 : 0.26) * profile.rippleStrength;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(palette[i % palette.length], alpha);
        ctx.lineWidth = Math.max(1.2, size * 0.0055 * (1 - cycle * 0.55));
        ctx.stroke();
        ctx.restore();
      }

      // 3. Outer liquid corona halo
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
      for (let i = 0; i < 2; i += 1) {
        traceOrganicBlob(
          ctx,
          cx,
          cy,
          baseR * (1.08 + i * 0.045),
          t * (i === 0 ? 1.05 : -0.82),
          profile.waveFrequency,
          profile.deformAmplitude * 0.88,
          i * 2.1
        );
        const haloGrad = ctx.createLinearGradient(
          cx - baseR,
          cy - baseR,
          cx + baseR,
          cy + baseR
        );
        haloGrad.addColorStop(0, hexToRgba(palette[i], isDark ? 0.28 : 0.2));
        haloGrad.addColorStop(1, hexToRgba(palette[(i + 2) % 4], isDark ? 0.16 : 0.14));
        ctx.fillStyle = haloGrad;
        ctx.fill();
      }
      ctx.restore();

      // 4. Deep core sphere clip
      ctx.save();
      traceOrganicBlob(
        ctx,
        cx,
        cy,
        baseR,
        t * 0.9,
        Math.max(2, profile.waveFrequency - 1),
        profile.deformAmplitude * 0.55,
        0.5
      );
      ctx.clip();

      // Base fluid gradient bed
      const bedGrad = ctx.createRadialGradient(
        cx - baseR * 0.24,
        cy - baseR * 0.28,
        baseR * 0.1,
        cx,
        cy,
        baseR * 1.18
      );
      bedGrad.addColorStop(0, isDark ? "#1e1b4b" : palette[0]);
      bedGrad.addColorStop(0.55, hexToRgba(palette[3], isDark ? 0.92 : 0.92));
      bedGrad.addColorStop(1, isDark ? "#090d16" : palette[2]);
      ctx.fillStyle = bedGrad;
      ctx.fillRect(cx - baseR * 1.5, cy - baseR * 1.5, baseR * 3, baseR * 3);

      // Overlapping harmonic liquid plasma lobes (screen avoids white blowout in dark mode)
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < profile.ribbonCount; i += 1) {
        const angle = t * (0.65 + i * 0.18) + (i * Math.PI * 2) / profile.ribbonCount;
        const ox = cx + Math.cos(angle) * baseR * 0.3;
        const oy = cy + Math.sin(angle * 0.9) * baseR * 0.26;
        traceOrganicBlob(
          ctx,
          ox,
          oy,
          baseR * (0.68 + (i % 2) * 0.12),
          t * (0.85 + i * 0.16) * (i % 2 === 0 ? 1 : -1),
          profile.waveFrequency,
          profile.deformAmplitude * 0.95 + 0.04,
          i * 1.35,
          1 + (i % 2) * 0.14,
          1 - (i % 2) * 0.08
        );
        const lobeGrad = ctx.createRadialGradient(
          ox - baseR * 0.14,
          oy - baseR * 0.14,
          0,
          ox,
          oy,
          baseR * 0.88
        );
        lobeGrad.addColorStop(0, hexToRgba(palette[i % 4], isDark ? 0.34 : 0.54));
        lobeGrad.addColorStop(0.58, hexToRgba(palette[(i + 1) % 4], isDark ? 0.18 : 0.28));
        lobeGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = lobeGrad;
        ctx.fill();
      }

      // Subtle dark-mode inner depth veil so silk waves & glass core pop cleanly
      if (isDark) {
        ctx.globalCompositeOperation = "source-over";
        const depthGrad = ctx.createRadialGradient(cx, cy, baseR * 0.08, cx, cy, baseR * 1.05);
        depthGrad.addColorStop(0, "rgba(18, 12, 42, 0.22)");
        depthGrad.addColorStop(0.65, "rgba(15, 23, 42, 0.08)");
        depthGrad.addColorStop(1, "rgba(9, 13, 22, 0.42)");
        ctx.fillStyle = depthGrad;
        ctx.fillRect(cx - baseR * 1.3, cy - baseR * 1.3, baseR * 2.6, baseR * 2.6);
      }

      // 5. Internal luminous sine silk ribbons (Siri-style harmonic waves)
      ctx.globalCompositeOperation = "screen";
      const ribbonCount = activeMode === "error" ? 2 : 3;
      for (let r = 0; r < ribbonCount; r += 1) {
        ctx.beginPath();
        const yBase = cy + (r - 1) * baseR * 0.095;
        const samples = 44;
        for (let i = 0; i <= samples; i += 1) {
          const u = i / samples;
          const x = cx - baseR * 1.05 + u * baseR * 2.1;
          const env = Math.sin(u * Math.PI);
          const wave =
            Math.sin(u * Math.PI * (2.5 + r * 0.9) + t * (2.1 + r * 0.65)) *
            baseR *
            (0.085 + profile.deformAmplitude * 1.45) *
            env;
          const y = yBase + wave;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = hexToRgba(
          r === 1 ? "#f8fafc" : palette[(r + 2) % 4],
          r === 1 ? 0.58 : 0.48
        );
        ctx.lineWidth = Math.max(1.5, baseR * (r === 1 ? 0.022 : 0.017));
        ctx.stroke();
      }

      // 6. Specular optical lens highlight (upper left meniscus)
      ctx.globalCompositeOperation = "source-over";
      const glossGrad = ctx.createRadialGradient(
        cx - baseR * 0.34,
        cy - baseR * 0.38,
        baseR * 0.04,
        cx - baseR * 0.28,
        cy - baseR * 0.32,
        baseR * 0.72
      );
      glossGrad.addColorStop(0, "rgba(255,255,255,0.68)");
      glossGrad.addColorStop(0.35, "rgba(255,255,255,0.18)");
      glossGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glossGrad;
      ctx.beginPath();
      ctx.arc(cx - baseR * 0.22, cy - baseR * 0.28, baseR * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 7. Crisp glass outer rim stroke
      ctx.save();
      traceOrganicBlob(
        ctx,
        cx,
        cy,
        baseR,
        t * 0.9,
        Math.max(2, profile.waveFrequency - 1),
        profile.deformAmplitude * 0.55,
        0.5
      );
      const rimGrad = ctx.createLinearGradient(
        cx - baseR,
        cy - baseR,
        cx + baseR,
        cy + baseR
      );
      rimGrad.addColorStop(0, "rgba(255,255,255,0.82)");
      rimGrad.addColorStop(0.45, hexToRgba(palette[2], 0.5));
      rimGrad.addColorStop(1, hexToRgba(palette[0], 0.65));
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = Math.max(1.6, size * 0.0085);
      ctx.stroke();
      ctx.restore();

      // 8. Orbiting micro-aura motes
      for (let i = 0; i < profile.particleCount; i += 1) {
        const theta = t * (0.28 + (i % 4) * 0.1) + (i * Math.PI * 2) / profile.particleCount;
        const dist = baseR * (1.16 + Math.sin(t * 0.9 + i) * 0.1 + (i % 3) * 0.08);
        const mx = cx + Math.cos(theta) * dist;
        const my = cy + Math.sin(theta) * dist;
        const mr = Math.max(1.2, size * (0.0065 + (i % 2) * 0.0035));
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(palette[i % palette.length], isDark ? 0.58 : 0.42);
        ctx.fill();
      }

      const shouldKeepLooping =
        !prefersReduced &&
        inViewportRef.current &&
        (typeof document === "undefined" || !document.hidden) &&
        isContinuousOrbPhase(activeMode);

      if (shouldKeepLooping) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const scheduleDraw = () => {
      if (rafId) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    };

    scheduleDrawRef.current = scheduleDraw;

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          inViewportRef.current = Boolean(entry?.isIntersecting);
          if (inViewportRef.current) {
            scheduleDraw();
          } else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(canvas);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (inViewportRef.current) {
        scheduleDraw();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    drawFrame(performance.now());
    return () => {
      scheduleDrawRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      intersectionObserver?.disconnect();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [prefersReduced]);

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerRef.current.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (!isContinuousOrbPhase(modeRef.current)) {
      scheduleDrawRef.current?.();
    }
  }

  function handlePointerLeave() {
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
    if (!isContinuousOrbPhase(modeRef.current)) {
      scheduleDrawRef.current?.();
    }
  }

  const isBusy = mode === "transcribing" || mode === "thinking";
  const isListening = mode === "listening";
  const isSpeaking = mode === "speaking";
  const isCompact = size === "compact";
  const iconClass = isCompact ? "h-4 w-4 sm:h-5 sm:w-5" : "h-5 w-5 sm:h-6 sm:w-6";

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileTap={prefersReduced ? undefined : { scale: 0.95 }}
      data-testid="liquid-voice-orb"
      data-orb-mode={mode}
      aria-label={ariaLabel}
      className={cn(
        "group relative flex cursor-pointer items-center justify-center rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-4 focus-visible:ring-offset-transparent disabled:cursor-wait",
        isCompact ? "h-[104px] w-[104px] sm:h-40 sm:w-40" : "h-48 w-48 sm:h-60 sm:w-60",
        className
      )}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none h-full w-full"
      />

      {/* Minimal frosted inner core icon affordance */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute flex items-center justify-center rounded-full border border-white/40 bg-slate-950/32 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_rgba(0,0,0,0.22)] backdrop-blur-md transition-transform duration-200 group-hover:scale-105",
          isCompact ? "h-9 w-9 sm:h-11 sm:w-11" : "h-12 w-12 sm:h-14 sm:w-14",
          isListening && "border-white/70 bg-rose-500/35",
          isSpeaking && "border-emerald-200/70 bg-emerald-500/28"
        )}
      >
        {isBusy ? (
          <Loader2 className={cn(iconClass, "animate-spin")} />
        ) : isListening ? (
          <Waves className={iconClass} />
        ) : isSpeaking ? (
          <Volume2 className={iconClass} />
        ) : mode === "done" ? (
          <Sparkles className={iconClass} />
        ) : (
          <Mic className={iconClass} />
        )}
      </span>
    </motion.button>
  );
}
