export type ToneStep = {
  frequencyHz: number;
  startOffsetSec: number;
  durationSec: number;
  peakGain: number;
  type: OscillatorType;
};

const SOUND_PREF_KEY = "studyweb_ai_sound_enabled";

let sharedAudioCtx: AudioContext | null = null;

/**
 * Pure pleasant two-note harmonic chime sequence (C6 -> E6 with soft overtone).
 */
export function buildNotificationToneSequence(): ToneStep[] {
  return [
    {
      frequencyHz: 1046.5, // C6
      startOffsetSec: 0,
      durationSec: 0.16,
      peakGain: 0.14,
      type: "sine",
    },
    {
      frequencyHz: 1318.51, // E6
      startOffsetSec: 0.095,
      durationSec: 0.24,
      peakGain: 0.16,
      type: "sine",
    },
    {
      frequencyHz: 1975.53, // B6 subtle shimmer
      startOffsetSec: 0.11,
      durationSec: 0.18,
      peakGain: 0.045,
      type: "triangle",
    },
  ];
}

export function stripMarkdownForPreview(text: string, maxLength = 96): string {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "Your answer is ready to read.";
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

export function createAiCompletionNotification(replyText: string) {
  return {
    action: "AI answer ready",
    subject: stripMarkdownForPreview(replyText),
    href: "/assistant",
    kind: "ai" as const,
    ctaLabel: "View answer",
  };
}

export function getAiSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw !== "false";
  } catch {
    return true;
  }
}

export function setAiSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Call inside a user click/keypress handler before an async AI request so the
 * browser unlocks Web Audio for the completion chime when the response arrives.
 */
export function primeNotificationAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // ignore audio init restrictions
  }
}

/**
 * Plays a gentle harmonic chime via Web Audio API. Returns true if scheduled.
 */
export async function playCompletionChime(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const steps = buildNotificationToneSequence();

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.type;
      osc.frequency.setValueAtTime(step.frequencyHz, now + step.startOffsetSec);

      const start = now + step.startOffsetSec;
      const end = start + step.durationSec;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(step.peakGain, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }

    if (typeof document !== "undefined") {
      document.documentElement.dataset.lastChimeAt = String(Date.now());
    }
    return true;
  } catch {
    return false;
  }
}
