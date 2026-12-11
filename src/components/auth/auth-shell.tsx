"use client";

import Link from "next/link";
import {
  CalendarCheck,
  LineChart,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { cn } from "@/lib/utils";

function AuthFitPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full w-full flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
      <div className="w-full max-w-[520px] shrink-0">{children}</div>
    </div>
  );
}

const sidebarFeatures: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Sparkles,
    title: "AI Powered",
    description: "Smart summaries, quizzes, and tutoring from your notes.",
  },
  {
    icon: Users,
    title: "Study Together",
    description: "Groups, shared files, chat, and collaborative planning.",
  },
  {
    icon: LineChart,
    title: "Track Progress",
    description: "Analytics, weak topics, and streaks to stay on target.",
  },
  {
    icon: CalendarCheck,
    title: "Plan & Achieve",
    description: "Planner, tasks, and exam-ready revision workflows.",
  },
];

type AuthShellProps = {
  children: React.ReactNode;
};

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div data-auth-page className="flex min-h-dvh w-full lg:h-dvh">
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:h-full lg:min-h-0 lg:flex-row">
        <aside className="relative hidden h-full min-h-0 w-full max-w-[400px] shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0B1120] via-[#0F172A] to-[#1E1B4B] px-8 py-8 text-white lg:flex xl:max-w-[440px]">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(rgba(59,130,246,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.09) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
          <div className="pointer-events-none absolute -right-20 top-1/3 h-64 w-64 rounded-full bg-[#3B82F6]/20 blur-[80px]" />

          <div className="relative min-h-0 overflow-hidden">
            <Link href="/login" className="inline-flex items-center gap-2.5">
              <BrandEmblem className="h-9 w-9 invert brightness-110 contrast-125" />
              <span className="text-lg font-semibold tracking-tight">StudyWeb</span>
            </Link>

            <h1 className="mt-8 text-2xl font-bold leading-tight xl:text-[1.85rem]">
              Smarter Learning
              <br />
              <span className="bg-gradient-to-r from-[#60A5FA] via-[#818CF8] to-[#A78BFA] bg-clip-text text-transparent">
                Better Tomorrow
              </span>
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300">
              Your AI-powered study partner — upload materials, get instant help, and master every
              subject with confidence.
            </p>

            <ul className="mt-6 space-y-3">
              {sidebarFeatures.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
                    <item.icon className="h-4 w-4 text-blue-300" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs leading-relaxed text-slate-300">{item.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="relative shrink-0 pt-4 text-center font-serif text-xs italic text-slate-300">
            &ldquo;The beautiful thing about learning is that no one can take it away from you.&rdquo;
          </p>
        </aside>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <AuthFitPanel>
            <div className="mb-[var(--auth-mobile-logo-gap)] flex w-full shrink-0 items-center lg:hidden">
              <Link href="/login" className="inline-flex items-center gap-2">
                <BrandEmblem className="h-8 w-8" />
                <span className="text-sm font-semibold text-[var(--auth-text)] sm:text-base">
                  StudyWeb
                </span>
              </Link>
            </div>
            {children}
          </AuthFitPanel>
        </main>
      </div>
    </div>
  );
}

export function AuthCard({
  children,
  className,
  compact,
}: {
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      data-auth-form={compact ? "signup" : undefined}
      className={cn(
        "flex flex-col gap-[var(--auth-section-gap)]",
        "rounded-[var(--auth-card-radius)] border shadow-[0_8px_40px_-12px_rgba(15,23,42,0.12)]",
        "border-[var(--auth-card-border)] bg-[var(--auth-card)]",
        "px-[var(--auth-card-px)] py-[var(--auth-card-py)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function AuthDivider() {
  return (
    <div className="relative my-[var(--auth-divider-my)]">
      <div className="absolute inset-0 flex items-center" aria-hidden>
        <div className="w-full border-t border-[var(--auth-divider)]" />
      </div>
      <div className="relative flex justify-center">
        <span className="bg-[var(--auth-card)] px-3 text-xs font-medium text-[var(--auth-muted)]">
          or continue with
        </span>
      </div>
    </div>
  );
}

export function AuthFooterLink({
  prompt,
  linkHref,
  linkLabel,
}: {
  prompt: string;
  linkHref: string;
  linkLabel: string;
}) {
  return (
    <p className="mt-[var(--auth-footer-mt)] text-center text-[var(--auth-footer-size)] text-[var(--auth-text-secondary)]">
      {prompt}{" "}
      <Link href={linkHref} className="text-[length:var(--auth-button-text-size)] font-semibold text-[var(--auth-accent)] hover:underline">
        {linkLabel}
      </Link>
    </p>
  );
}

export function AuthSecureNote() {
  return (
    <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-[var(--auth-muted)]">
      Secure login · Your data is protected
    </p>
  );
}

export function passwordStrengthMeta(password: string) {
  if (!password) return { label: "", pct: 0, color: "bg-gray-400", text: "text-[var(--auth-muted)]" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const pct = Math.min(100, (score / 5) * 100);
  if (score <= 2) return { label: "Weak", pct, color: "bg-red-400", text: "text-red-500" };
  if (score <= 3) return { label: "Fair", pct, color: "bg-amber-400", text: "text-amber-600" };
  if (score <= 4) return { label: "Good", pct, color: "bg-lime-500", text: "text-lime-600" };
  return { label: "Strong", pct, color: "bg-emerald-500", text: "text-emerald-600" };
}
