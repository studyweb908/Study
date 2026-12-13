"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ClipboardList,
  FileText,
  FolderKanban,
  Layers,
  LayoutDashboard,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";

type PreviewTab = {
  id: string;
  label: string;
  route: string;
  icon: typeof LayoutDashboard;
  heading: string;
  description: string;
  capabilities: string[];
  workflowNote: string;
};

const PREVIEW_TABS: PreviewTab[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    route: "/dashboard",
    icon: LayoutDashboard,
    heading: "One command center for your entire study week",
    description:
      "Review study hours, quiz averages, flashcards studied, scheduled tasks, calendar activity, and recent study actions the moment you sign in.",
    capabilities: [
      "Live stats aggregated from your real notes, quizzes, and tasks",
      "7-day trend charts and weak-topic attention alerts",
      "Quick access to every StudyWeb module from the adaptive sidebar",
    ],
    workflowNote: "Primary landing destination after login and sign up.",
  },
  {
    id: "ai-tutor",
    label: "AI Tutor",
    route: "/assistant",
    icon: MessageSquare,
    heading: "Contextual tutoring grounded in your own materials",
    description:
      "Ask conceptual questions or attach any uploaded note so explanations stay aligned with your lecture slides and textbooks.",
    capabilities: [
      "Attach saved notes for source-grounded replies",
      "Inspect cited excerpts next to every tutor response",
      "Pair with Voice Tutor when you want hands-free revision",
    ],
    workflowNote: "Backed by StudyWeb's server-side AI endpoint.",
  },
  {
    id: "workspace",
    label: "Workspace",
    route: "/workspace",
    icon: FolderKanban,
    heading: "Dedicated spaces for each subject and exam",
    description:
      "Keep notes, uploaded files, URLs, summaries, quizzes, flashcards, mind maps, and planner tasks grouped cleanly by subject.",
    capabilities: [
      "Search, filter by subject, duplicate, or archive courses",
      "Pin and favorite high-priority study notes",
      "Export and import complete subject workspaces as ZIP archives",
    ],
    workflowNote: "Organizes every study tool under one subject umbrella.",
  },
  {
    id: "notes",
    label: "Notes",
    route: "/notes",
    icon: FileText,
    heading: "Upload once, study across every tool",
    description:
      "Store PDFs, documents, presentations, and text files in your library with automatic text extraction ready for AI generation.",
    capabilities: [
      "Upload documents up to 15 MB per file",
      "Automatic text extraction for downstream summaries and quizzes",
      "Launch AI chat, flashcards, or mind maps from any note",
    ],
    workflowNote: "Feeds directly into AI Assistant, Quizzes, Flashcards, and Mind Maps.",
  },
  {
    id: "quizzes",
    label: "Quizzes",
    route: "/quizzes",
    icon: ClipboardList,
    heading: "Active recall testing with automatic grading",
    description:
      "Turn lecture notes into practice tests at Easy, Medium, or Hard difficulty and review expected answers immediately.",
    capabilities: [
      "Multiple-choice, true/false, and short-answer questions",
      "Instant scoring with per-question feedback",
      "Attempt history feeds directly into weak-topic analytics",
    ],
    workflowNote: "Scores under 70% automatically surface for targeted revision.",
  },
  {
    id: "flashcards",
    label: "Flashcards",
    route: "/flashcards",
    icon: Layers,
    heading: "Rapid Q&A revision decks built from your notes",
    description:
      "Generate flippable flashcard sets from uploaded notes or build custom decks inside workspaces with known/difficult review ratings.",
    capabilities: [
      "Auto-generated question-and-answer revision cards",
      "Flip cards and mark items as known or difficult",
      "Edit cards and manage multiple decks per subject",
    ],
    workflowNote: "Designed for fast daily recall sessions on desktop or mobile.",
  },
];

export function ProductPreviewSection() {
  const [activeId, setActiveId] = useState<string>("dashboard");
  const { user } = useAuth();
  const current =
    PREVIEW_TABS.find((t) => t.id === activeId) ?? PREVIEW_TABS[0];
  const ActiveIcon = current.icon;

  return (
    <section
      id="product-preview"
      className="border-y border-[var(--panel-divider)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-muted">Product Preview</p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Inside the StudyWeb Application
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted">
            Explore the actual modules waiting inside your StudyWeb account once
            you sign in.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="StudyWeb module previews"
          className="mt-8 flex flex-wrap gap-2"
        >
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = tab.id === current.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(tab.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
                  selected
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground hover:bg-[var(--panel-hover)]"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          className="mt-8 grid items-stretch gap-8 lg:grid-cols-12"
        >
          <div className="glass-panel flex flex-col justify-between rounded-2xl p-6 sm:p-8 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground">
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs text-muted">
                  {current.route}
                </span>
              </div>

              <h3 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
                {current.heading}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                {current.description}
              </p>

              <ul className="mt-6 space-y-3 border-t border-[var(--panel-divider)] pt-6 text-sm text-foreground">
                {current.capabilities.map((cap) => (
                  <li key={cap} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]"
                    />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-4 border-t border-[var(--panel-divider)] pt-5">
              <p className="text-xs text-muted">{current.workflowNote}</p>
              <Link
                href={user ? current.route : `/signup?next=${encodeURIComponent(current.route)}`}
                className="inline-flex h-11 w-fit items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
              >
                {user ? `Open ${current.label}` : `Try ${current.label} in StudyWeb`}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="glass-panel flex flex-col overflow-hidden rounded-2xl p-3 sm:p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--panel-divider)] px-1 pb-2.5 text-xs text-muted">
              <span className="font-medium text-foreground">
                StudyWeb Interface Preview &middot; {current.label}
              </span>
              <span className="font-mono">{current.route}</span>
            </div>
            <div className="relative aspect-[16/10] w-full flex-1 overflow-hidden rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)]">
              <Image
                src="/studymind-showcase.png"
                alt={`StudyWeb ${current.label} module preview`}
                fill
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
