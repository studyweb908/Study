import {
  LayoutDashboard,
  FolderKanban,
  MessageSquare,
  Sparkles,
  ClipboardList,
  Layers,
  CalendarDays,
  TrendingUp,
  GitBranch,
  History,
  Users,
  Mic,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const mainNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Workspace", href: "/workspace", icon: FolderKanban },
  { label: "AI Assistant", href: "/assistant", icon: MessageSquare },
  { label: "Quizzes", href: "/quizzes", icon: ClipboardList },
  { label: "Flashcards", href: "/flashcards", icon: Layers },
  { label: "Summariser", href: "/summariser", icon: Sparkles },
  { label: "Mind Maps", href: "/mind-maps", icon: GitBranch },
  { label: "Voice Tutor", href: "/voice-tutor", icon: Mic },
  { label: "Study Planner", href: "/planner", icon: CalendarDays },
  { label: "Progress", href: "/progress", icon: TrendingUp },
  { label: "Recent Activity", href: "/activity", icon: History },
  { label: "Study Groups", href: "/groups", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
];

export const UPPER_STUDY_CUTOFF_HREF = "/voice-tutor";

export function isUpperStudyGroupBoundary(href: string): boolean {
  return href === UPPER_STUDY_CUTOFF_HREF;
}
