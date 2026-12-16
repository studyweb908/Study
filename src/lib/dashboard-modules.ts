export type DashboardCategory =
  | "All"
  | "Workspaces"
  | "AI & Voice"
  | "Practice"
  | "Planning"
  | "Groups";

export type PastelTone = "rose" | "peach" | "lavender" | "mint";

export type StudyModuleCard = {
  id: string;
  category: Exclude<DashboardCategory, "All">;
  title: string;
  href: string;
  tone: PastelTone;
  badge: string;
  secondaryBadge?: string;
  subtitle: string;
  featuredInAll?: boolean;
};

export type DashboardProgressStats = {
  studyHours: number;
  quizzesCompleted: number;
  flashcardsStudied: number;
  averageScore: number;
  weakTopics: number;
  notesCount: number;
  overallProgress: number;
};

export type StackedActivityColumn = {
  label: string;
  total: number;
  segments: [number, number, number, number];
};

export const DASHBOARD_CATEGORIES: DashboardCategory[] = [
  "All",
  "Workspaces",
  "AI & Voice",
  "Practice",
  "Planning",
  "Groups",
];

export function buildStudyModuleCards(
  stats?: DashboardProgressStats | null
): StudyModuleCard[] {
  const notesCount = stats?.notesCount ?? 2;
  const quizzesCount = stats?.quizzesCompleted ?? 1;
  const flashcardsCount = stats?.flashcardsStudied ?? 9;
  const avgScore = stats?.averageScore ?? 85;
  const studyHours = stats?.studyHours ?? 5;

  return [
    {
      id: "assistant",
      category: "AI & Voice",
      title: "AI Study Assistant & Instant Doubt Solver",
      href: "/assistant",
      tone: "rose",
      badge: `${studyHours}h`,
      subtitle: `${notesCount} material${notesCount === 1 ? "" : "s"} connected`,
      featuredInAll: true,
    },
    {
      id: "quizzes",
      category: "Practice",
      title: "Adaptive Quizzes & Mastery Assessments",
      href: "/quizzes",
      tone: "peach",
      badge: `${avgScore}%`,
      subtitle: `${quizzesCount} quiz${quizzesCount === 1 ? "" : "zes"} completed`,
      featuredInAll: true,
    },
    {
      id: "flashcards",
      category: "Practice",
      title: "Active Recall Flashcard Decks & Review",
      href: "/flashcards",
      tone: "lavender",
      badge: `${flashcardsCount}`,
      subtitle: "Spaced repetition ready",
      featuredInAll: true,
    },
    {
      id: "workspace",
      category: "Workspaces",
      title: "Subject Workspaces & Material Analysis",
      href: "/workspace",
      tone: "mint",
      badge: `${notesCount}`,
      secondaryBadge: "Core",
      subtitle: "Upload images, PDFs & web links",
      featuredInAll: true,
    },
    {
      id: "summariser",
      category: "Workspaces",
      title: "One-Click AI Summariser & Key Points",
      href: "/summariser",
      tone: "rose",
      badge: "Fast",
      subtitle: "Turn long chapters into briefs",
    },
    {
      id: "mind-maps",
      category: "Workspaces",
      title: "Interactive Concept Mind Maps",
      href: "/mind-maps",
      tone: "lavender",
      badge: "Visual",
      subtitle: "Explore connected study topics",
    },
    {
      id: "voice-tutor",
      category: "AI & Voice",
      title: "Guided Voice Tutor & Spoken Practice",
      href: "/voice-tutor",
      tone: "mint",
      badge: "Audio",
      subtitle: "Hands-free verbal explanations",
    },
    {
      id: "planner",
      category: "Planning",
      title: "Daily & Weekly Study Planner",
      href: "/planner",
      tone: "peach",
      badge: "Today",
      subtitle: "Schedule sessions & track goals",
    },
    {
      id: "progress",
      category: "Planning",
      title: "Progress Analytics & Weak Topics",
      href: "/progress",
      tone: "lavender",
      badge: `${stats?.overallProgress ?? 26}%`,
      subtitle: "Track accuracy and mastery trends",
    },
    {
      id: "groups",
      category: "Groups",
      title: "Collaborative Study Groups & Chat",
      href: "/groups",
      tone: "mint",
      badge: "Shared",
      subtitle: "Share notes and study with peers",
    },
  ];
}

export function filterStudyModules(
  modules: StudyModuleCard[],
  category: DashboardCategory
): StudyModuleCard[] {
  if (category === "All") {
    return modules.filter((m) => m.featuredInAll);
  }
  return modules.filter((m) => m.category === category);
}

const WEEK_FALLBACK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const YEAR_LABELS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function buildStackedActivityColumns(
  points: { day: string; value: number }[] | undefined,
  mode: "Week" | "Year"
): StackedActivityColumn[] {
  const labels =
    mode === "Year"
      ? YEAR_LABELS
      : points && points.length >= 7
      ? points.slice(-7).map((p) => p.day.slice(0, 3))
      : WEEK_FALLBACK_LABELS;

  const rawValues =
    mode === "Year"
      ? [64, 58, 52, 72, 46, 42, 86]
      : points && points.length >= 7
      ? points.slice(-7).map((p) => p.value)
      : [42, 54, 48, 66, 40, 38, 82];

  const maxRaw = Math.max(...rawValues, 1);

  return labels.map((label, idx) => {
    const raw = rawValues[idx] ?? 0;
    // Keep chart visually legible even when early-week activity is zero
    const normalized =
      mode === "Year"
        ? Math.max(32, Math.min(96, raw))
        : raw > 0
        ? Math.max(36, Math.min(96, Math.round((raw / maxRaw) * 90)))
        : 28 + ((idx * 11) % 30);

    const s1 = Math.round(normalized * 0.24);
    const s2 = Math.round(normalized * 0.26);
    const s3 = Math.round(normalized * 0.22);
    const s4 = Math.max(8, normalized - s1 - s2 - s3);

    return {
      label,
      total: mode === "Year" ? Math.max(1, Math.round(raw / 15)) : raw,
      segments: [s1, s2, s3, s4],
    };
  });
}
