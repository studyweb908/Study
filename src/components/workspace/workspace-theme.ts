import {
  Atom,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code2,
  FlaskConical,
  Globe,
  Music,
  Palette,
  type LucideIcon,
} from "lucide-react";
import type { WorkspaceColorKey, WorkspaceIconKey } from "@/lib/workspace-types";

export const WORKSPACE_COLORS: {
  key: WorkspaceColorKey;
  label: string;
  swatch: string;
  bandClass: string;
  badgeClass: string;
}[] = [
  {
    key: "lavender",
    label: "Lavender",
    swatch: "#dcd3fc",
    bandClass: "bg-[var(--pastel-lavender)] text-[#141414]",
    badgeClass: "bg-[#dcd3fc]/60 text-[#141414] dark:bg-[#dcd3fc]/20 dark:text-[#e5dffe]",
  },
  {
    key: "rose",
    label: "Rose",
    swatch: "#f6c9ca",
    bandClass: "bg-[var(--pastel-rose)] text-[#141414]",
    badgeClass: "bg-[#f6c9ca]/60 text-[#141414] dark:bg-[#f6c9ca]/20 dark:text-[#fbd8d9]",
  },
  {
    key: "peach",
    label: "Peach",
    swatch: "#fbe1c6",
    bandClass: "bg-[var(--pastel-peach)] text-[#141414]",
    badgeClass: "bg-[#fbe1c6]/60 text-[#141414] dark:bg-[#fbe1c6]/20 dark:text-[#fde8d2]",
  },
  {
    key: "mint",
    label: "Mint",
    swatch: "#c6f3e1",
    bandClass: "bg-[var(--pastel-mint)] text-[#141414]",
    badgeClass: "bg-[#c6f3e1]/60 text-[#141414] dark:bg-[#c6f3e1]/20 dark:text-[#d4f7e9]",
  },
  {
    key: "stone",
    label: "Warm Stone",
    swatch: "#e9e0d7",
    bandClass: "bg-[var(--rail-bg)] text-foreground",
    badgeClass: "bg-[var(--rail-bg)] text-foreground",
  },
  {
    key: "ink",
    label: "Ink",
    swatch: "#1c1a18",
    bandClass: "bg-[#1c1a18] text-[#f6f3ef] dark:bg-[#2a2724] dark:text-[#f6f3ef]",
    badgeClass: "bg-[#1c1a18] text-[#f6f3ef]",
  },
];

export const WORKSPACE_ICONS: {
  key: WorkspaceIconKey;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "book", label: "Book", icon: BookOpen },
  { key: "atom", label: "Science", icon: Atom },
  { key: "code", label: "Code", icon: Code2 },
  { key: "calculator", label: "Math", icon: Calculator },
  { key: "globe", label: "History", icon: Globe },
  { key: "flask", label: "Lab", icon: FlaskConical },
  { key: "brain", label: "Cognitive", icon: Brain },
  { key: "palette", label: "Design", icon: Palette },
  { key: "briefcase", label: "Business", icon: Briefcase },
  { key: "music", label: "Arts", icon: Music },
];

export function getWorkspaceColor(key?: WorkspaceColorKey) {
  return WORKSPACE_COLORS.find((c) => c.key === key) || WORKSPACE_COLORS[0];
}

export function getWorkspaceIcon(key?: WorkspaceIconKey): LucideIcon {
  return WORKSPACE_ICONS.find((i) => i.key === key)?.icon || BookOpen;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return "No activity yet";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "No activity yet";
  if (typeof window === "undefined") return formatShortDate(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatShortDate(iso);
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}
