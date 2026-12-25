"use client";

import { getStreakSoundEnabled } from "@/lib/streak-sound";

let phase3AudioCtx: AudioContext | null = null;
let lastTickAtMs = 0;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!phase3AudioCtx || phase3AudioCtx.state === "closed") {
    phase3AudioCtx = new Ctor();
  }
  return phase3AudioCtx;
}

/**
 * Crisp precision crown detent click when scrubbing focus ring minutes.
 * Throttled so fast dragging feels tactile without clipping.
 */
export async function playDialTickSound(normalized = 0.5): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAtMs < 36) return;
  lastTickAtMs = nowMs;

  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const freq = 580 + Math.min(1, Math.max(0, normalized)) * 280;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.022);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  } catch {
    // Ignore autoplay errors silently
  }
}

/**
 * Soft tactile bubble pop when the floating quick-action dock morphs state.
 */
export async function playDockMorphSound(opening = true): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(opening ? 360 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 540 : 320, now + 0.075);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.038, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  } catch {
    // Ignore audio errors silently
  }
}

/**
 * Warm resonant harmonic bell chord when a focus session finishes.
 */
export async function playFocusCompleteSound(): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.085;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075 - idx * 0.01, start + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  } catch {
    // Ignore audio errors silently
  }
}
