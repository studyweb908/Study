export type SectionThemeId =
  | "dashboard"
  | "workspace"
  | "notes"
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
  accentLight: string;
  accentDark: string;
  softBgLight: string;
  softBgDark: string;
  iconClass: string;
  tileClass: string;
};

export const SECTION_THEMES: Record<SectionThemeId, SectionThemeMeta> = {
  dashboard: {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    paletteName: "Royal Indigo Aurora",
    accentLight: "#4f46e5",
    accentDark: "#818cf8",
    softBgLight: "rgba(79, 70, 229, 0.12)",
    softBgDark: "rgba(129, 140, 248, 0.18)",
    iconClass: "text-indigo-600 dark:text-indigo-400",
    tileClass:
      "border-indigo-500/20 bg-indigo-500/8 hover:border-indigo-500/40 hover:bg-indigo-500/14",
  },
  workspace: {
    id: "workspace",
    label: "Workspaces",
    route: "/workspace",
    paletteName: "Ocean Sapphire",
    accentLight: "#0284c7",
    accentDark: "#38bdf8",
    softBgLight: "rgba(2, 132, 199, 0.12)",
    softBgDark: "rgba(56, 189, 248, 0.18)",
    iconClass: "text-sky-600 dark:text-sky-400",
    tileClass:
      "border-sky-500/20 bg-sky-500/8 hover:border-sky-500/40 hover:bg-sky-500/14",
  },
  notes: {
    id: "notes",
    label: "Notes",
    route: "/notes",
    paletteName: "Warm Marigold",
    accentLight: "#b45309",
    accentDark: "#fbbf24",
    softBgLight: "rgba(217, 119, 6, 0.12)",
    softBgDark: "rgba(251, 191, 36, 0.18)",
    iconClass: "text-amber-600 dark:text-amber-400",
    tileClass:
      "border-amber-500/25 bg-amber-500/10 hover:border-amber-500/45 hover:bg-amber-500/16",
  },
  assistant: {
    id: "assistant",
    label: "AI Assistant",
    route: "/assistant",
    paletteName: "Electric Violet",
    accentLight: "#7c3aed",
    accentDark: "#a78bfa",
    softBgLight: "rgba(124, 58, 237, 0.12)",
    softBgDark: "rgba(167, 139, 250, 0.18)",
    iconClass: "text-violet-600 dark:text-violet-400",
    tileClass:
      "border-violet-500/20 bg-violet-500/8 hover:border-violet-500/40 hover:bg-violet-500/14",
  },
  summariser: {
    id: "summariser",
    label: "Summariser",
    route: "/summariser",
    paletteName: "Luminous Teal",
    accentLight: "#0f766e",
    accentDark: "#2dd4bf",
    softBgLight: "rgba(13, 148, 136, 0.12)",
    softBgDark: "rgba(45, 212, 191, 0.18)",
    iconClass: "text-teal-600 dark:text-teal-400",
    tileClass:
      "border-teal-500/20 bg-teal-500/8 hover:border-teal-500/40 hover:bg-teal-500/14",
  },
  quizzes: {
    id: "quizzes",
    label: "Quizzes",
    route: "/quizzes",
    paletteName: "Vibrant Rose",
    accentLight: "#e11d48",
    accentDark: "#fb7185",
    softBgLight: "rgba(225, 29, 72, 0.11)",
    softBgDark: "rgba(251, 113, 133, 0.18)",
    iconClass: "text-rose-600 dark:text-rose-400",
    tileClass:
      "border-rose-500/20 bg-rose-500/8 hover:border-rose-500/40 hover:bg-rose-500/14",
  },
  flashcards: {
    id: "flashcards",
    label: "Flashcards",
    route: "/flashcards",
    paletteName: "Tangerine Sunset",
    accentLight: "#c2410c",
    accentDark: "#fb923c",
    softBgLight: "rgba(234, 88, 12, 0.12)",
    softBgDark: "rgba(251, 146, 60, 0.18)",
    iconClass: "text-orange-600 dark:text-orange-400",
    tileClass:
      "border-orange-500/20 bg-orange-500/8 hover:border-orange-500/40 hover:bg-orange-500/14",
  },
  planner: {
    id: "planner",
    label: "Study Planner",
    route: "/planner",
    paletteName: "Forest Emerald",
    accentLight: "#047857",
    accentDark: "#34d399",
    softBgLight: "rgba(5, 150, 105, 0.12)",
    softBgDark: "rgba(52, 211, 153, 0.18)",
    iconClass: "text-emerald-600 dark:text-emerald-400",
    tileClass:
      "border-emerald-500/20 bg-emerald-500/8 hover:border-emerald-500/40 hover:bg-emerald-500/14",
  },
  progress: {
    id: "progress",
    label: "Progress",
    route: "/progress",
    paletteName: "Cobalt Azure",
    accentLight: "#2563eb",
    accentDark: "#60a5fa",
    softBgLight: "rgba(37, 99, 235, 0.12)",
    softBgDark: "rgba(96, 165, 250, 0.18)",
    iconClass: "text-blue-600 dark:text-blue-400",
    tileClass:
      "border-blue-500/20 bg-blue-500/8 hover:border-blue-500/40 hover:bg-blue-500/14",
  },
  activity: {
    id: "activity",
    label: "Recent Activity",
    route: "/activity",
    paletteName: "Vivid Fuchsia",
    accentLight: "#a21caf",
    accentDark: "#e879f9",
    softBgLight: "rgba(192, 38, 211, 0.11)",
    softBgDark: "rgba(232, 121, 249, 0.18)",
    iconClass: "text-fuchsia-600 dark:text-fuchsia-400",
    tileClass:
      "border-fuchsia-500/20 bg-fuchsia-500/8 hover:border-fuchsia-500/40 hover:bg-fuchsia-500/14",
  },
  "mind-maps": {
    id: "mind-maps",
    label: "Mind Maps",
    route: "/mind-maps",
    paletteName: "Cerulean Cyan",
    accentLight: "#0e7490",
    accentDark: "#22d3ee",
    softBgLight: "rgba(8, 145, 178, 0.12)",
    softBgDark: "rgba(34, 211, 238, 0.18)",
    iconClass: "text-cyan-600 dark:text-cyan-400",
    tileClass:
      "border-cyan-500/20 bg-cyan-500/8 hover:border-cyan-500/40 hover:bg-cyan-500/14",
  },
  groups: {
    id: "groups",
    label: "Study Groups",
    route: "/groups",
    paletteName: "Crimson Coral",
    accentLight: "#b91c1c",
    accentDark: "#f87171",
    softBgLight: "rgba(220, 38, 38, 0.11)",
    softBgDark: "rgba(248, 113, 113, 0.18)",
    iconClass: "text-red-600 dark:text-red-400",
    tileClass:
      "border-red-500/20 bg-red-500/8 hover:border-red-500/40 hover:bg-red-500/14",
  },
  "voice-tutor": {
    id: "voice-tutor",
    label: "Voice Tutor",
    route: "/voice-tutor",
    paletteName: "Royal Plum",
    accentLight: "#9333ea",
    accentDark: "#c084fc",
    softBgLight: "rgba(147, 51, 234, 0.12)",
    softBgDark: "rgba(192, 132, 252, 0.18)",
    iconClass: "text-purple-600 dark:text-purple-400",
    tileClass:
      "border-purple-500/20 bg-purple-500/8 hover:border-purple-500/40 hover:bg-purple-500/14",
  },
  settings: {
    id: "settings",
    label: "Settings",
    route: "/settings",
    paletteName: "Botanical Moss",
    accentLight: "#4d7c0f",
    accentDark: "#a3e635",
    softBgLight: "rgba(77, 124, 15, 0.12)",
    softBgDark: "rgba(163, 230, 53, 0.16)",
    iconClass: "text-lime-700 dark:text-lime-400",
    tileClass:
      "border-lime-600/20 bg-lime-600/8 hover:border-lime-600/40 hover:bg-lime-600/14",
  },
};

const ROUTE_TO_SECTION: { prefix: string; id: SectionThemeId }[] = [
  { prefix: "/dashboard", id: "dashboard" },
  { prefix: "/workspace", id: "workspace" },
  { prefix: "/notes", id: "notes" },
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
