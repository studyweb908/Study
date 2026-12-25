"use client";

import { getStreakSoundEnabled } from "@/lib/streak-sound";

let phase2AudioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!phase2AudioCtx || phase2AudioCtx.state === "closed") {
    phase2AudioCtx = new Ctor();
  }
  return phase2AudioCtx;
}

/**
 * Crisp glass-tick harmonic sound when cracking a Mastery Gem seal.
 */
export async function playGemCrackSound(step: number): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const baseFreq = 980 + Math.min(4, Math.max(0, step)) * 220;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.42, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // Ignore autoplay/audio failures silently
  }
}

/**
 * Luminous crystalline chord played when a Mastery Gem seal shatters open.
 */
export async function playGemUnlockSound(): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66, 1479.98, 1760]; // D major radiant arpeggio

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.042;
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 4 ? 0.05 : 0.075, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.56);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore audio unlock errors
  }
}

/**
 * Soft tactile card flip whisper used when toggling recap cards.
 */
export async function playCardFlipSound(): Promise<void> {
  if (!getStreakSoundEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  } catch {
    // Ignore audio unlock errors
  }
}
