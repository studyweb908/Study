export type SectionThemeId =
  | "dashboard"
  | "workspace"
  | "assistant"
  | "summariser"
  | "quizzes"
  | "flashcards"
  | "planner"
  | "progress"
  | "activity"
  | "mind-maps"
  | "groups"
  | "voice-tutor"
  | "settings";

export type SectionThemeMeta = {
  id: SectionThemeId;
  label: string;
  route: string;
  paletteName: string;
  psychologyNote: string;
  accentLight: string;
  accentDark: string;
  softBgLight: string;
  softBgDark: string;
  iconClass: string;
  tileClass: string;
};

/**
 * Psychology-grounded 14-section educational palette.
 * Every module uses a distinct light & dark accent chosen for cognitive fit:
 * - Zero danger/alarm reds on learning modules (prevents test anxiety & avoidance)
 * - Blues/indigos for focus, analytical reasoning, and confidence
 * - Emeralds/greens for retention, mastery, and steady growth
 * - Warm ochres/apricots for note encoding and social collaboration
 * - Deep amethysts/orchids for spatial imagination and vocal expression
 * - Graphite slate for calm control in settings/profile
 */
export const SECTION_THEMES: Record<SectionThemeId, SectionThemeMeta> = {
  dashboard: {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    paletteName: "Academic Cobalt",
    psychologyNote: "Trust, executive clarity, and calm cognitive orientation",
    accentLight: "#1e40af",
    accentDark: "#60a5fa",
    softBgLight: "rgba(30, 64, 175, 0.11)",
    softBgDark: "rgba(96, 165, 250, 0.16)",
    iconClass: "text-blue-700 dark:text-blue-400",
    tileClass:
      "border-blue-600/20 bg-blue-600/8 hover:border-blue-600/40 hover:bg-blue-600/14",
  },
  workspace: {
    id: "workspace",
    label: "Workspaces",
    route: "/workspace",
    paletteName: "Deep Indigo",
    psychologyNote: "Structured concentration and deep analytical study",
    accentLight: "#3730a3",
    accentDark: "#818cf8",
    softBgLight: "rgba(55, 48, 163, 0.11)",
    softBgDark: "rgba(129, 140, 248, 0.16)",
    iconClass: "text-indigo-700 dark:text-indigo-400",
    tileClass:
      "border-indigo-600/20 bg-indigo-600/8 hover:border-indigo-600/40 hover:bg-indigo-600/14",
  },
  assistant: {
    id: "assistant",
    label: "AI Assistant",
    route: "/assistant",
    paletteName: "Cerulean Intelligence",
    psychologyNote: "Calm objectivity, curiosity, and supportive mentorship",
    accentLight: "#0369a1",
    accentDark: "#38bdf8",
    softBgLight: "rgba(3, 105, 161, 0.11)",
    softBgDark: "rgba(56, 189, 248, 0.16)",
    iconClass: "text-sky-700 dark:text-sky-400",
    tileClass:
      "border-sky-600/20 bg-sky-600/8 hover:border-sky-600/40 hover:bg-sky-600/14",
  },
  summariser: {
    id: "summariser",
    label: "Summariser",
    route: "/summariser",
    paletteName: "Seafoam Jade",
    psychologyNote: "Mental clarity, synthesis, and calm distillation",
    accentLight: "#0f766e",
    accentDark: "#2dd4bf",
    softBgLight: "rgba(15, 118, 110, 0.11)",
    softBgDark: "rgba(45, 212, 191, 0.16)",
    iconClass: "text-teal-700 dark:text-teal-400",
    tileClass:
      "border-teal-600/20 bg-teal-600/8 hover:border-teal-600/40 hover:bg-teal-600/14",
  },
  quizzes: {
    id: "quizzes",
    label: "Quizzes",
    route: "/quizzes",
    paletteName: "Confident Royal Blue",
    psychologyNote: "Analytical confidence without test anxiety or danger cues",
    accentLight: "#2563eb",
    accentDark: "#93c5fd",
    softBgLight: "rgba(37, 99, 235, 0.11)",
    softBgDark: "rgba(147, 197, 253, 0.16)",
    iconClass: "text-blue-600 dark:text-blue-300",
    tileClass:
      "border-blue-500/22 bg-blue-500/10 hover:border-blue-500/42 hover:bg-blue-500/16",
  },
  flashcards: {
    id: "flashcards",
    label: "Flashcards",
    route: "/flashcards",
    paletteName: "Botanical Emerald",
    psychologyNote: "Memory retention, active recall, and positive reinforcement",
    accentLight: "#059669",
    accentDark: "#34d399",
    softBgLight: "rgba(5, 150, 105, 0.11)",
    softBgDark: "rgba(52, 211, 153, 0.16)",
    iconClass: "text-emerald-600 dark:text-emerald-400",
    tileClass:
      "border-emerald-600/20 bg-emerald-600/8 hover:border-emerald-600/40 hover:bg-emerald-600/14",
  },
  planner: {
    id: "planner",
    label: "Study Planner",
    route: "/planner",
    paletteName: "Pacific Teal",
    psychologyNote: "Calm rhythm, time organization, and steady pacing",
    accentLight: "#0e7490",
    accentDark: "#22d3ee",
    softBgLight: "rgba(14, 116, 144, 0.11)",
    softBgDark: "rgba(34, 211, 238, 0.16)",
    iconClass: "text-cyan-700 dark:text-cyan-400",
    tileClass:
      "border-cyan-600/20 bg-cyan-600/8 hover:border-cyan-600/40 hover:bg-cyan-600/14",
  },
  progress: {
    id: "progress",
    label: "Progress",
    route: "/progress",
    paletteName: "Meadow Green",
    psychologyNote: "Achievement, visible growth, and intrinsic motivation",
    accentLight: "#15803d",
    accentDark: "#4ade80",
    softBgLight: "rgba(21, 128, 61, 0.11)",
    softBgDark: "rgba(74, 222, 128, 0.16)",
    iconClass: "text-green-700 dark:text-green-400",
    tileClass:
      "border-green-600/20 bg-green-600/8 hover:border-green-600/40 hover:bg-green-600/14",
  },
  activity: {
    id: "activity",
    label: "Recent Activity",
    route: "/activity",
    paletteName: "Soft Periwinkle",
    psychologyNote: "Reflective continuity and calm chronological recall",
    accentLight: "#4f46e5",
    accentDark: "#a5b4fc",
    softBgLight: "rgba(79, 70, 229, 0.11)",
    softBgDark: "rgba(165, 180, 252, 0.16)",
    iconClass: "text-indigo-600 dark:text-indigo-300",
    tileClass:
      "border-indigo-500/20 bg-indigo-500/8 hover:border-indigo-500/40 hover:bg-indigo-500/14",
  },
  "mind-maps": {
    id: "mind-maps",
    label: "Mind Maps",
    route: "/mind-maps",
    paletteName: "Deep Amethyst",
    psychologyNote: "Spatial imagination, ideation, and conceptual synthesis",
    accentLight: "#6d28d9",
    accentDark: "#c084fc",
    softBgLight: "rgba(109, 40, 217, 0.11)",
    softBgDark: "rgba(192, 132, 252, 0.16)",
    iconClass: "text-violet-700 dark:text-violet-400",
    tileClass:
      "border-violet-600/20 bg-violet-600/8 hover:border-violet-600/40 hover:bg-violet-600/14",
  },
  groups: {
    id: "groups",
    label: "Study Groups",
    route: "/groups",
    paletteName: "Sunlit Apricot",
    psychologyNote: "Social warmth, peer collaboration, and belonging",
    accentLight: "#d97706",
    accentDark: "#fb923c",
    softBgLight: "rgba(217, 119, 6, 0.11)",
    softBgDark: "rgba(251, 146, 60, 0.16)",
    iconClass: "text-amber-600 dark:text-orange-400",
    tileClass:
      "border-orange-500/22 bg-orange-500/10 hover:border-orange-500/42 hover:bg-orange-500/16",
  },
  "voice-tutor": {
    id: "voice-tutor",
    label: "Voice Tutor",
    route: "/voice-tutor",
    paletteName: "Serene Orchid",
    psychologyNote: "Expressive calm, listening focus, and vocal clarity",
    accentLight: "#7e22ce",
    accentDark: "#d8b4fe",
    softBgLight: "rgba(126, 34, 206, 0.11)",
    softBgDark: "rgba(216, 180, 254, 0.16)",
    iconClass: "text-purple-700 dark:text-purple-300",
    tileClass:
      "border-purple-600/20 bg-purple-600/8 hover:border-purple-600/40 hover:bg-purple-600/14",
  },
  settings: {
    id: "settings",
    label: "Settings",
    route: "/settings",
    paletteName: "Graphite Slate",
    psychologyNote: "Balanced equilibrium, visual rest, and quiet control",
    accentLight: "#334155",
    accentDark: "#94a3b8",
    softBgLight: "rgba(51, 65, 85, 0.11)",
    softBgDark: "rgba(148, 163, 184, 0.16)",
    iconClass: "text-slate-700 dark:text-slate-300",
    tileClass:
      "border-slate-500/22 bg-slate-500/10 hover:border-slate-500/42 hover:bg-slate-500/16",
  },
};

const ROUTE_TO_SECTION: { prefix: string; id: SectionThemeId }[] = [
  { prefix: "/dashboard", id: "dashboard" },
  { prefix: "/workspace", id: "workspace" },
  { prefix: "/assistant", id: "assistant" },
  { prefix: "/summariser", id: "summariser" },
  { prefix: "/quizzes", id: "quizzes" },
  { prefix: "/flashcards", id: "flashcards" },
  { prefix: "/planner", id: "planner" },
  { prefix: "/progress", id: "progress" },
  { prefix: "/activity", id: "activity" },
  { prefix: "/mind-maps", id: "mind-maps" },
  { prefix: "/groups", id: "groups" },
  { prefix: "/voice-tutor", id: "voice-tutor" },
  { prefix: "/settings", id: "settings" },
];

export function getSectionThemeId(pathname: string | null | undefined): SectionThemeId {
  if (!pathname) return "dashboard";
  const normalized = pathname.toLowerCase();
  for (const entry of ROUTE_TO_SECTION) {
    if (normalized === entry.prefix || normalized.startsWith(`${entry.prefix}/`)) {
      return entry.id;
    }
  }
  return "dashboard";
}

export function getSectionTheme(pathname: string | null | undefined): SectionThemeMeta {
  return SECTION_THEMES[getSectionThemeId(pathname)];
}

const DARK_SIDEBAR_ICON_CLASS: Record<SectionThemeId, string> = {
  dashboard: "text-blue-300",
  workspace: "text-indigo-300",
  assistant: "text-sky-300",
  summariser: "text-teal-300",
  quizzes: "text-blue-300",
  flashcards: "text-emerald-300",
  planner: "text-cyan-300",
  progress: "text-green-300",
  activity: "text-indigo-200",
  "mind-maps": "text-violet-300",
  groups: "text-amber-300",
  "voice-tutor": "text-purple-300",
  settings: "text-slate-300",
};

export function getDarkSidebarIconClass(id: SectionThemeId): string {
  return DARK_SIDEBAR_ICON_CLASS[id] || "text-slate-200";
}

