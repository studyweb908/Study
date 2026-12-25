export type MasteryGemTierId =
  | "quartz"
  | "sapphire"
  | "amethyst"
  | "emerald"
  | "diamond";

export type MasteryGemTierProfile = {
  id: MasteryGemTierId;
  label: string;
  tagline: string;
  minScore: number;
  tapsToUnlock: number;
  palette: {
    core: string;
    facetLight: string;
    facetMid: string;
    facetDeep: string;
    rim: string;
    glow: string;
    shardColors: [string, string, string, string];
  };
};

export type GemUnlockPhase = "sealed" | "cracking" | "unlocked";

export type GemCrackState = {
  phase: GemUnlockPhase;
  taps: number;
  tapsRequired: number;
  progress: number;
};

export type GemShardVector = {
  id: number;
  x: number;
  y: number;
  rotate: number;
  scale: number;
  delay: number;
  color: string;
  shape: "triangle" | "diamond";
};

export type VoiceOrbPhase =
  | "ready"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking"
  | "done"
  | "error";

export type VoiceOrbModeProfile = {
  mode: VoiceOrbPhase;
  label: string;
  baseRadiusRatio: number;
  deformAmplitude: number;
  waveFrequency: number;
  rotationSpeed: number;
  ribbonCount: number;
  pulseSpeed: number;
  rippleStrength: number;
  particleCount: number;
  glowIntensity: number;
  paletteLight: [string, string, string, string];
  paletteDark: [string, string, string, string];
};

export type ArcLayoutMode = "split" | "focused";

export type ArcCompressionStats = {
  sourceWords: number;
  summaryWords: number;
  ratioPercent: number;
  savedMinutes: number;
  label: string;
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeMasteryGemTier(rawScore: number): MasteryGemTierProfile {
  const score = clampNumber(Math.round(rawScore), 0, 100);

  if (score >= 92) {
    return {
      id: "diamond",
      label: "Prismatic Diamond",
      tagline: "Peak retention & quiz precision",
      minScore: 92,
      tapsToUnlock: 3,
      palette: {
        core: "#e0f2fe",
        facetLight: "#ffffff",
        facetMid: "#7dd3fc",
        facetDeep: "#4338ca",
        rim: "#c4b5fd",
        glow: "rgba(99, 102, 241, 0.45)",
        shardColors: ["#e0f2fe", "#7dd3fc", "#a78bfa", "#fde68a"],
      },
    };
  }

  if (score >= 78) {
    return {
      id: "emerald",
      label: "Imperial Emerald",
      tagline: "Consistent mastery across topics",
      minScore: 78,
      tapsToUnlock: 2,
      palette: {
        core: "#a7f3d0",
        facetLight: "#ecfdf5",
        facetMid: "#10b981",
        facetDeep: "#065f46",
        rim: "#34d399",
        glow: "rgba(16, 185, 129, 0.42)",
        shardColors: ["#a7f3d0", "#34d399", "#059669", "#fde68a"],
      },
    };
  }

  if (score >= 58) {
    return {
      id: "amethyst",
      label: "Royal Amethyst",
      tagline: "Strong momentum building depth",
      minScore: 58,
      tapsToUnlock: 2,
      palette: {
        core: "#e9d5ff",
        facetLight: "#faf5ff",
        facetMid: "#9333ea",
        facetDeep: "#4c1d95",
        rim: "#c084fc",
        glow: "rgba(147, 51, 234, 0.42)",
        shardColors: ["#e9d5ff", "#c084fc", "#7e22ce", "#38bdf8"],
      },
    };
  }

  if (score >= 30) {
    return {
      id: "sapphire",
      label: "Cobalt Sapphire",
      tagline: "Core concepts actively taking shape",
      minScore: 30,
      tapsToUnlock: 2,
      palette: {
        core: "#bfdbfe",
        facetLight: "#eff6ff",
        facetMid: "#2563eb",
        facetDeep: "#1e3a8a",
        rim: "#60a5fa",
        glow: "rgba(37, 99, 235, 0.4)",
        shardColors: ["#bfdbfe", "#60a5fa", "#2563eb", "#2dd4bf"],
      },
    };
  }

  return {
    id: "quartz",
    label: "Dawn Quartz",
    tagline: "First seal forged — keep climbing",
    minScore: 0,
    tapsToUnlock: 2,
    palette: {
      core: "#e2e8f0",
      facetLight: "#f8fafc",
      facetMid: "#64748b",
      facetDeep: "#334155",
      rim: "#94a3b8",
      glow: "rgba(100, 116, 139, 0.34)",
      shardColors: ["#f1f5f9", "#cbd5e1", "#60a5fa", "#94a3b8"],
    },
  };
}

export function createInitialGemCrackState(tapsRequired = 2): GemCrackState {
  const safeReq = Math.max(1, Math.round(tapsRequired));
  return {
    phase: "sealed",
    taps: 0,
    tapsRequired: safeReq,
    progress: 0,
  };
}

export function advanceGemCrackState(state: GemCrackState): GemCrackState {
  const safeReq = Math.max(1, Math.round(state.tapsRequired));
  if (state.phase === "unlocked") {
    return {
      phase: "unlocked",
      taps: safeReq,
      tapsRequired: safeReq,
      progress: 1,
    };
  }

  const nextTaps = Math.min(safeReq, Math.max(0, state.taps) + 1);
  const progress = clampNumber(nextTaps / safeReq, 0, 1);

  return {
    phase: nextTaps >= safeReq ? "unlocked" : "cracking",
    taps: nextTaps,
    tapsRequired: safeReq,
    progress,
  };
}

export function buildGemShardVectors(
  shardColors: readonly string[],
  count = 14
): GemShardVector[] {
  const safeCount = Math.max(4, Math.min(28, Math.round(count)));
  const colors = shardColors.length > 0 ? shardColors : ["#7dd3fc", "#a78bfa", "#ffffff"];

  return Array.from({ length: safeCount }, (_, idx) => {
    const angle = (idx / safeCount) * Math.PI * 2 + (idx % 2 === 0 ? 0.14 : -0.1);
    const radius = 58 + (idx % 4) * 18 + (idx % 3) * 9;
    return {
      id: idx,
      x: Number((Math.cos(angle) * radius).toFixed(1)),
      y: Number((Math.sin(angle) * radius - 10).toFixed(1)),
      rotate: (idx % 2 === 0 ? 1 : -1) * (95 + (idx % 5) * 42),
      scale: Number((0.75 + (idx % 3) * 0.25).toFixed(2)),
      delay: Number(((idx % 5) * 0.025).toFixed(3)),
      color: colors[idx % colors.length],
      shape: idx % 2 === 0 ? "diamond" : "triangle",
    };
  });
}

export function computeStaggeredFlipDelay(
  index: number,
  stepSec = 0.09,
  baseDelaySec = 0.06
): number {
  const safeIndex = Math.max(0, Math.round(index));
  const safeStep = Math.max(0, stepSec);
  const safeBase = Math.max(0, baseDelaySec);
  return Number((safeBase + safeIndex * safeStep).toFixed(3));
}

export function resolveVoiceOrbMode(
  phase: "ready" | "listening" | "transcribing" | "thinking" | "done" | "error",
  speakingReply: boolean
): VoiceOrbPhase {
  if (speakingReply && phase === "done") return "speaking";
  return phase;
}

export function computeOrbModeProfile(
  mode: VoiceOrbPhase,
  audioLevel = 0
): VoiceOrbModeProfile {
  const level = clampNumber(audioLevel, 0, 1);

  switch (mode) {
    case "listening":
      return {
        mode,
        label: "Listening",
        baseRadiusRatio: 0.295 + level * 0.045,
        deformAmplitude: 0.035 + level * 0.145,
        waveFrequency: 4,
        rotationSpeed: 1.55 + level * 1.4,
        ribbonCount: 5,
        pulseSpeed: 2.8 + level * 2.2,
        rippleStrength: 0.45 + level * 0.55,
        particleCount: 16,
        glowIntensity: 0.65 + level * 0.35,
        paletteLight: ["#7c3aed", "#db2777", "#06b6d4", "#4f46e5"],
        paletteDark: ["#c084fc", "#f472b6", "#22d3ee", "#818cf8"],
      };
    case "transcribing":
      return {
        mode,
        label: "Transcribing",
        baseRadiusRatio: 0.285,
        deformAmplitude: 0.055,
        waveFrequency: 5,
        rotationSpeed: 2.3,
        ribbonCount: 5,
        pulseSpeed: 2.4,
        rippleStrength: 0.5,
        particleCount: 14,
        glowIntensity: 0.72,
        paletteLight: ["#2563eb", "#0891b2", "#7c3aed", "#38bdf8"],
        paletteDark: ["#60a5fa", "#22d3ee", "#a78bfa", "#bae6fd"],
      };
    case "thinking":
      return {
        mode,
        label: "Thinking",
        baseRadiusRatio: 0.28,
        deformAmplitude: 0.068,
        waveFrequency: 6,
        rotationSpeed: 2.9,
        ribbonCount: 6,
        pulseSpeed: 3.1,
        rippleStrength: 0.58,
        particleCount: 18,
        glowIntensity: 0.82,
        paletteLight: ["#6d28d9", "#0284c7", "#14b8a6", "#9333ea"],
        paletteDark: ["#c084fc", "#38bdf8", "#2dd4bf", "#a78bfa"],
      };
    case "speaking":
      return {
        mode,
        label: "Speaking",
        baseRadiusRatio: 0.305,
        deformAmplitude: 0.088,
        waveFrequency: 3,
        rotationSpeed: 1.25,
        ribbonCount: 5,
        pulseSpeed: 4.2,
        rippleStrength: 0.85,
        particleCount: 14,
        glowIntensity: 0.84,
        paletteLight: ["#059669", "#0284c7", "#7c3aed", "#2dd4bf"],
        paletteDark: ["#34d399", "#38bdf8", "#c084fc", "#5eead4"],
      };
    case "done":
      return {
        mode,
        label: "Answer ready",
        baseRadiusRatio: 0.29,
        deformAmplitude: 0.026,
        waveFrequency: 3,
        rotationSpeed: 0.65,
        ribbonCount: 4,
        pulseSpeed: 1.35,
        rippleStrength: 0.28,
        particleCount: 10,
        glowIntensity: 0.56,
        paletteLight: ["#059669", "#0d9488", "#2563eb", "#7c3aed"],
        paletteDark: ["#34d399", "#2dd4bf", "#60a5fa", "#c084fc"],
      };
    case "error":
      return {
        mode,
        label: "Tap to retry",
        baseRadiusRatio: 0.275,
        deformAmplitude: 0.014,
        waveFrequency: 2,
        rotationSpeed: 0.35,
        ribbonCount: 3,
        pulseSpeed: 0.9,
        rippleStrength: 0.14,
        particleCount: 4,
        glowIntensity: 0.34,
        paletteLight: ["#b45309", "#be123c", "#64748b", "#d97706"],
        paletteDark: ["#fbbf24", "#fb7185", "#94a3b8", "#f59e0b"],
      };
    case "ready":
    default:
      return {
        mode: "ready",
        label: "Ready",
        baseRadiusRatio: 0.285,
        deformAmplitude: 0.022,
        waveFrequency: 3,
        rotationSpeed: 0.58,
        ribbonCount: 4,
        pulseSpeed: 1.15,
        rippleStrength: 0.22,
        particleCount: 10,
        glowIntensity: 0.5,
        paletteLight: ["#7e22ce", "#2563eb", "#0891b2", "#9333ea"],
        paletteDark: ["#d8b4fe", "#818cf8", "#22d3ee", "#c084fc"],
      };
  }
}

export function countWords(text: string): number {
  const trimmed = (text || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function computeArcLayoutState(
  hasSummary: boolean,
  isSourceCollapsed: boolean
): ArcLayoutMode {
  if (hasSummary && isSourceCollapsed) return "focused";
  return "split";
}

export function computeCompressionStats(
  sourceText: string,
  summaryText: string
): ArcCompressionStats {
  const sourceWords = countWords(sourceText);
  const summaryWords = countWords(summaryText);

  if (sourceWords <= 0 || summaryWords <= 0) {
    return {
      sourceWords,
      summaryWords,
      ratioPercent: 0,
      savedMinutes: 0,
      label: summaryWords > 0 ? `${summaryWords}w distilled brief` : "Ready to distill",
    };
  }

  const ratioPercent = clampNumber(
    Math.round(((sourceWords - summaryWords) / sourceWords) * 100),
    0,
    98
  );
  const savedMinutes = Math.max(
    0,
    Math.round(((sourceWords - summaryWords) / 220) * 10) / 10
  );

  return {
    sourceWords,
    summaryWords,
    ratioPercent,
    savedMinutes,
    label:
      ratioPercent > 0
        ? `${sourceWords}w → ${summaryWords}w · ${ratioPercent}% tighter`
        : `${sourceWords}w → ${summaryWords}w brief`,
  };
}
