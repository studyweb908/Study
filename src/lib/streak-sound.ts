export type StreakToneStep = {
  frequencyHz: number;
  startOffsetSec: number;
  durationSec: number;
  peakGain: number;
  type: OscillatorType;
  attackSec?: number;
};

const STREAK_SOUND_PREF_KEY = "studyweb_streak_sound_enabled";
export const DUO_IGNITE_AUDIO_URL = "/assets/streak-audio/duo-streak-ignite.mp3";
export const DUO_COIN_AUDIO_URL = "/assets/streak-audio/duo-streak-coin.mp3";

let sharedStreakAudioCtx: AudioContext | null = null;
const decodedBufferCache = new Map<string, AudioBuffer>();
const pendingDecodeMap = new Map<string, Promise<AudioBuffer | null>>();

/**
 * Musical synthesis of Duolingo's iconic F# Major streak extension fanfare
 * (derived from real audio spectral analysis of open-ui Duolingo streak clips:
 * rising F#4 -> C#5 -> A#4/A#5 -> F#5/C#6 -> F#6/A#6 shimmer + bounce chord).
 */
export function buildDuolingoStreakIgnitionNotes(): StreakToneStep[] {
  return [
    // Subtle coiled ember rise (frames 18..42)
    {
      frequencyHz: 184.997, // F#3
      startOffsetSec: 0,
      durationSec: 0.18,
      peakGain: 0.14,
      type: "sine",
      attackSec: 0.008,
    },
    {
      frequencyHz: 369.994, // F#4
      startOffsetSec: 0.06,
      durationSec: 0.24,
      peakGain: 0.13,
      type: "triangle",
      attackSec: 0.01,
    },
    {
      frequencyHz: 554.365, // C#5
      startOffsetSec: 0.14,
      durationSec: 0.26,
      peakGain: 0.14,
      type: "triangle",
      attackSec: 0.01,
    },
    // Rocket launch ascent (frames 42..56)
    {
      frequencyHz: 466.164, // A#4
      startOffsetSec: 0.24,
      durationSec: 0.34,
      peakGain: 0.16,
      type: "triangle",
      attackSec: 0.01,
    },
    {
      frequencyHz: 932.328, // A#5
      startOffsetSec: 0.26,
      durationSec: 0.36,
      peakGain: 0.17,
      type: "sine",
      attackSec: 0.008,
    },
    // Golden shimmer bloom
    {
      frequencyHz: 739.989, // F#5
      startOffsetSec: 0.36,
      durationSec: 0.42,
      peakGain: 0.14,
      type: "triangle",
      attackSec: 0.01,
    },
    {
      frequencyHz: 1108.731, // C#6
      startOffsetSec: 0.42,
      durationSec: 0.44,
      peakGain: 0.11,
      type: "sine",
      attackSec: 0.01,
    },
    // Slam impact + bright number pop crest (~frame 62 / +0.70s after coil start)
    {
      frequencyHz: 554.365, // C#5
      startOffsetSec: 0.68,
      durationSec: 0.38,
      peakGain: 0.14,
      type: "triangle",
      attackSec: 0.006,
    },
    {
      frequencyHz: 739.989, // F#5
      startOffsetSec: 0.69,
      durationSec: 0.48,
      peakGain: 0.18,
      type: "sine",
      attackSec: 0.006,
    },
    {
      frequencyHz: 932.328, // A#5
      startOffsetSec: 0.7,
      durationSec: 0.46,
      peakGain: 0.13,
      type: "triangle",
      attackSec: 0.006,
    },
    {
      frequencyHz: 1479.978, // F#6 sparkle overtone
      startOffsetSec: 0.71,
      durationSec: 0.42,
      peakGain: 0.075,
      type: "sine",
      attackSec: 0.008,
    },
    {
      frequencyHz: 1864.655, // A#6 airy sparkle
      startOffsetSec: 0.72,
      durationSec: 0.36,
      peakGain: 0.045,
      type: "sine",
      attackSec: 0.008,
    },
  ];
}

/**
 * Crisp ending chime when the weekly streak row & today's orange checkmark stamp in.
 */
export function buildDuolingoCheckmarkResolveNotes(): StreakToneStep[] {
  return [
    {
      frequencyHz: 739.989, // F#5
      startOffsetSec: 0,
      durationSec: 0.22,
      peakGain: 0.14,
      type: "triangle",
      attackSec: 0.006,
    },
    {
      frequencyHz: 1108.731, // C#6
      startOffsetSec: 0.055,
      durationSec: 0.26,
      peakGain: 0.13,
      type: "sine",
      attackSec: 0.006,
    },
    {
      frequencyHz: 1479.978, // F#6
      startOffsetSec: 0.105,
      durationSec: 0.36,
      peakGain: 0.08,
      type: "sine",
      attackSec: 0.008,
    },
  ];
}

export function getStreakSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(STREAK_SOUND_PREF_KEY);
    return raw === null ? true : raw !== "false";
  } catch {
    return true;
  }
}

export function setStreakSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STREAK_SOUND_PREF_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    // ignore storage errors
  }
}

function getStreakAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedStreakAudioCtx || sharedStreakAudioCtx.state === "closed") {
    sharedStreakAudioCtx = new Ctor();
  }
  return sharedStreakAudioCtx;
}

async function loadDecodedAudioBuffer(
  ctx: AudioContext,
  url: string
): Promise<AudioBuffer | null> {
  const existing = decodedBufferCache.get(url);
  if (existing) return existing;

  const inflight = pendingDecodeMap.get(url);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) return null;
      const bytes = await response.arrayBuffer();
      const buffer = await ctx.decodeAudioData(bytes.slice(0));
      decodedBufferCache.set(url, buffer);
      return buffer;
    } catch {
      return null;
    } finally {
      pendingDecodeMap.delete(url);
    }
  })();

  pendingDecodeMap.set(url, task);
  return task;
}

/**
 * Unlocks Web Audio and warms the real Duolingo streak MP3 buffers on any interaction
 * so timed goal completion & preview playback trigger instantaneously with zero jitter.
 */
export function primeStreakAudio(): void {
  try {
    const ctx = getStreakAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    if (typeof window !== "undefined" && typeof fetch === "function") {
      void loadDecodedAudioBuffer(ctx, DUO_IGNITE_AUDIO_URL);
      void loadDecodedAudioBuffer(ctx, DUO_COIN_AUDIO_URL);
    }
  } catch {
    // ignore audio unlock errors
  }
}

async function playRealAudioOrFallback(
  url: string,
  volume: number,
  playFallback: (ctx: AudioContext) => void
): Promise<boolean> {
  try {
    const ctx = getStreakAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    let buffer: AudioBuffer | null = decodedBufferCache.get(url) ?? null;
    if (!buffer && typeof fetch === "function") {
      // Wait up to 90ms on first cold decode so real MP3 plays if cached locally
      buffer = await Promise.race([
        loadDecodedAudioBuffer(ctx, url),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 90)),
      ]);
    }

    if (buffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return true;
    }

    if (typeof Audio !== "undefined") {
      try {
        const el = new Audio(url);
        el.volume = Math.min(1, Math.max(0, volume));
        await el.play();
        return true;
      } catch {
        // Fall through to synthesized F# Major fanfare
      }
    }

    playFallback(ctx);
    return true;
  } catch {
    return false;
  }
}

function scheduleToneSteps(ctx: AudioContext, steps: StreakToneStep[]): void {
  const now = ctx.currentTime;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-16, now);
  compressor.knee.setValueAtTime(18, now);
  compressor.ratio.setValueAtTime(4, now);
  compressor.connect(ctx.destination);

  for (const step of steps) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + step.startOffsetSec;
    const attack = step.attackSec ?? 0.01;
    const end = start + step.durationSec;

    osc.type = step.type;
    osc.frequency.setValueAtTime(step.frequencyHz, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(step.peakGain, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(compressor);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

function scheduleIgnitionWhoosh(ctx: AudioContext): void {
  const durationSec = 0.22;
  const sampleCount = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    const env = Math.sin((i / sampleCount) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  const now = ctx.currentTime;
  filter.frequency.setValueAtTime(450, now);
  filter.frequency.exponentialRampToValueAtTime(2200, now + durationSec);
  filter.Q.setValueAtTime(1.8, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/**
 * Plays the real Duolingo flame ignition audio clip (with F# Major Web Audio fallback).
 */
export async function playDuolingoStreakSound(options?: {
  force?: boolean;
}): Promise<boolean> {
  if (!options?.force && !getStreakSoundEnabled()) return false;
  const played = await playRealAudioOrFallback(DUO_IGNITE_AUDIO_URL, 0.9, (ctx) => {
    scheduleIgnitionWhoosh(ctx);
    scheduleToneSteps(ctx, buildDuolingoStreakIgnitionNotes());
  });
  if (played && typeof document !== "undefined") {
    document.documentElement.dataset.lastStreakSoundAt = String(Date.now());
  }
  return played;
}

/**
 * Plays a crisp soft pentatonic marimba pluck as each completed weekday stamps in.
 */
export async function playDuolingoDayTickSound(
  stepIndex: number,
  options?: { force?: boolean }
): Promise<boolean> {
  if (!options?.force && !getStreakSoundEnabled()) return false;
  try {
    const ctx = getStreakAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
    const scaleHz = [554.365, 622.254, 739.989, 830.609, 932.328, 1108.731, 1479.978];
    const freq = scaleHz[Math.max(0, Math.min(scaleHz.length - 1, stepIndex))];
    scheduleToneSteps(ctx, [
      {
        frequencyHz: freq,
        startOffsetSec: 0,
        durationSec: 0.09,
        peakGain: 0.055,
        type: "triangle",
        attackSec: 0.004,
      },
    ]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays the real Duolingo golden coin checkmark pop (with Web Audio fallback).
 */
export async function playDuolingoCheckmarkResolveSound(options?: {
  force?: boolean;
}): Promise<boolean> {
  if (!options?.force && !getStreakSoundEnabled()) return false;
  return playRealAudioOrFallback(DUO_COIN_AUDIO_URL, 0.85, (ctx) => {
    scheduleToneSteps(ctx, buildDuolingoCheckmarkResolveNotes());
  });
}
