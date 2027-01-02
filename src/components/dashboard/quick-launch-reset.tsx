"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  FolderKanban,
  GitBranch,
  HelpCircle,
  History,
  Layers,
  Mic,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { SECTION_THEMES, type SectionThemeId } from "@/lib/section-themes";
import { cn } from "@/lib/utils";

type QuickLaunchItem = {
  title: string;
  description: string;
  href: string;
  icon: typeof Sparkles;
  sectionId: SectionThemeId;
};

const QUICK_LAUNCH_ITEMS: QuickLaunchItem[] = [
  {
    title: "AI Assistant",
    description: "Workspace-aware study chat",
    href: "/assistant",
    icon: Sparkles,
    sectionId: "assistant",
  },
  {
    title: "Voice Tutor",
    description: "Spoken study practice",
    href: "/assistant?mode=voice",
    icon: Mic,
    sectionId: "voice-tutor",
  },
  {
    title: "Workspaces",
    description: "Images, PDFs, links & decks",
    href: "/workspace",
    icon: FolderKanban,
    sectionId: "workspace",
  },
  {
    title: "Mind Maps",
    description: "Visual concept trees",
    href: "/mind-maps",
    icon: GitBranch,
    sectionId: "mind-maps",
  },
  {
    title: "Flashcards",
    description: "Active recall review",
    href: "/flashcards",
    icon: Layers,
    sectionId: "flashcards",
  },
  {
    title: "Quizzes",
    description: "Practice & mastery",
    href: "/quizzes",
    icon: HelpCircle,
    sectionId: "quizzes",
  },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return "Recently";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

type QuickLaunchResetProps = {
  recentActivity: { id?: string; action: string; subject: string; time: string }[];
  onResetRecent: () => Promise<void>;
  onResetView: () => void;
};

export function QuickLaunchReset({
  recentActivity,
  onResetRecent,
  onResetView,
}: QuickLaunchResetProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleConfirmReset() {
    if (resetting) return;
    setResetting(true);
    try {
      await onResetRecent();
      onResetView();
      setConfirmingReset(false);
    } finally {
      setResetting(false);
    }
  }

  return (
    <section
      aria-label="Quick launch and recent activity reset"
      className="grid grid-cols-1 gap-4"
      data-testid="quick-launch-reset-section"
    >
      <GlassCard layer={2} className="p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="glass-layer-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--primary)]">
              <Zap className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="type-title font-semibold text-foreground">Quick Launch</h2>
              <p className="type-caption mt-1 text-muted">
                Jump directly into any study workflow
              </p>
            </div>
          </div>

          <Link
            href="/summariser"
            prefetch={false}
            className="type-caption inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 font-semibold text-teal-700 transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:min-h-10 dark:text-teal-300"
          >
            <BookOpen className="h-4 w-4" />
            Summariser
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {QUICK_LAUNCH_ITEMS.map((item) => {
            const Icon = item.icon;
            const theme = SECTION_THEMES[item.sectionId];
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className="glass-layer-1 group flex min-h-24 min-w-0 flex-col justify-between rounded-2xl p-3.5 transition-[transform,border-color,box-shadow] duration-150 active:scale-[0.98] hover:-translate-y-0.5 hover:border-[var(--glass-specular)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-layer-2 flex h-8 w-8 items-center justify-center rounded-lg">
                    <Icon className={cn("h-4 w-4", theme.iconClass)} />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted opacity-65 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground group-hover:opacity-100" />
                </div>
                <div className="mt-3 min-w-0 sm:mt-4">
                  <p className="type-body truncate font-semibold text-foreground">{item.title}</p>
                  <p className="type-caption mt-1 line-clamp-1 text-muted">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </GlassCard>

      <GlassCard layer={2} className="flex flex-col justify-between p-4 sm:p-6">
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-4">
              <span className="glass-layer-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 dark:text-slate-300">
                <History className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="type-title font-semibold text-foreground">
                  Recent &amp; Reset
                </h2>
                <p className="type-caption mt-1 text-muted">
                  Latest sessions and history controls
                </p>
              </div>
            </div>

            <Link
              href="/activity"
              prefetch={false}
              className="type-caption inline-flex min-h-10 shrink-0 items-center rounded-lg px-2 font-semibold text-[var(--primary)] transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              All activity
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <p className="type-caption py-6 text-center text-muted">
              No recent activity recorded. Launch a study tool to start logging sessions.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--panel-divider)]">
              {recentActivity.slice(0, 4).map((item, idx) => (
                <li
                  key={item.id ?? `${item.action}-${idx}`}
                  className="type-caption flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{item.action}</p>
                    <p className="truncate text-muted">{item.subject}</p>
                  </div>
                  <span className="type-caption shrink-0 font-mono tabular-nums text-muted">
                    {formatRelativeTime(item.time)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--panel-divider)] pt-4">
          {confirmingReset ? (
            <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-muted">Clear recent activity log?</span>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={resetting}
                  onClick={() => setConfirmingReset(false)}
                  className="h-10 sm:h-8"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={resetting}
                  onClick={() => void handleConfirmReset()}
                  className="h-10 sm:h-8"
                >
                  {resetting ? "Resetting..." : "Confirm reset"}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onResetView}
                className="inline-flex min-h-10 items-center rounded-lg px-2 text-xs font-medium text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                Reset calendar to today
              </button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={recentActivity.length === 0}
                onClick={() => setConfirmingReset(true)}
                className="h-10 whitespace-nowrap sm:h-8"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset recent
              </Button>
            </>
          )}
        </div>
      </GlassCard>
    </section>
  );
}
