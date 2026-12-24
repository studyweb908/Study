"use client";

import { Award, CheckCircle2, Flame, ShieldCheck, Sparkles, Target, TrendingUp } from "lucide-react";
import type {
  QuizPerformanceTier,
  ScopedQuizShareData,
} from "@/lib/quiz-performance";
import { cn } from "@/lib/utils";

const TIER_STYLES: Record<
  QuizPerformanceTier,
  {
    gradient: string;
    ringStroke: string;
    badgeBg: string;
    level: string;
    glow: string;
  }
> = {
  mastery: {
    gradient: "from-emerald-600 via-emerald-700 to-teal-900",
    ringStroke: "#6ee7b7",
    badgeBg: "bg-white/18 text-emerald-100 border-white/25",
    level: "Master",
    glow: "bg-emerald-300/35",
  },
  strong: {
    gradient: "from-indigo-600 via-indigo-700 to-slate-900",
    ringStroke: "#a5b4fc",
    badgeBg: "bg-white/18 text-indigo-100 border-white/25",
    level: "Scholar",
    glow: "bg-indigo-300/35",
  },
  progressing: {
    gradient: "from-amber-600 via-orange-700 to-amber-950",
    ringStroke: "#fde68a",
    badgeBg: "bg-white/18 text-amber-100 border-white/25",
    level: "Rising",
    glow: "bg-amber-300/35",
  },
  needs_review: {
    gradient: "from-rose-600 via-rose-700 to-slate-950",
    ringStroke: "#fecdd3",
    badgeBg: "bg-white/18 text-rose-100 border-white/25",
    level: "Learner",
    glow: "bg-rose-300/35",
  },
};

export function QuizShareCardVisual({
  data,
  compact = false,
  className,
}: {
  data: ScopedQuizShareData;
  compact?: boolean;
  className?: string;
}) {
  const style = TIER_STYLES[data.tier] || TIER_STYLES.strong;
  const pct = Math.max(0, Math.min(100, Math.round(data.score)));
  const radius = compact ? 48 : 62;
  const size = compact ? 116 : 150;
  const stroke = compact ? 10 : 12;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * pct) / 100;

  const TierIcon =
    data.tier === "mastery"
      ? Award
      : data.tier === "strong"
        ? Sparkles
        : data.tier === "progressing"
          ? TrendingUp
          : Target;

  const countText =
    data.totalQuestions > 0 ? `${data.correctCount}/${data.totalQuestions}` : `${pct}%`;

  return (
    <div
      data-testid="quiz-share-card-visual"
      className={cn(
        "relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-br text-white shadow-2xl",
        style.gradient,
        compact ? "p-5" : "p-6 sm:p-7",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full blur-3xl",
          style.glow
        )}
      />
      <div className="pointer-events-none absolute -bottom-20 -right-12 h-52 w-52 rounded-full bg-white/15 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            StudyWeb
          </span>
          <span className="inline-flex items-center gap-1 text-white/75">
            <ShieldCheck className="h-3.5 w-3.5" />
            Quiz Card
          </span>
        </div>

        <span
          className={cn(
            "mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-xs",
            style.badgeBg
          )}
        >
          <TierIcon className="h-3.5 w-3.5 shrink-0" />
          {data.badge}
        </span>

        <div
          className={cn(
            "relative flex items-center justify-center",
            compact ? "my-3.5" : "my-5"
          )}
          style={{ width: size, height: size }}
        >
          <svg
            className="-rotate-90"
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth={stroke}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={style.ringStroke}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={cn(
                "font-black tracking-tight text-white tabular-nums",
                compact ? "text-3xl" : "text-4xl"
              )}
            >
              {pct}%
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/75">
              Score
            </span>
          </div>
        </div>

        <h3
          className={cn(
            "line-clamp-2 font-extrabold tracking-tight text-white",
            compact ? "text-base leading-snug" : "text-lg leading-snug sm:text-xl"
          )}
        >
          {data.quizTitle || "Quiz Challenge"}
        </h3>

        <div
          data-testid="quiz-share-card-stats"
          className={cn(
            "grid w-full grid-cols-2 gap-2.5",
            compact ? "mt-4" : "mt-5"
          )}
        >
          <div className="rounded-2xl border border-white/15 bg-black/20 px-3 py-2.5 backdrop-blur-xs">
            <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70">
              <CheckCircle2 className="h-3 w-3" />
              Correct
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white sm:text-xl">
              {countText}
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-black/20 px-3 py-2.5 backdrop-blur-xs">
            <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70">
              <Award className="h-3 w-3" />
              Level
            </p>
            <p className="mt-0.5 text-lg font-black text-white sm:text-xl">
              {style.level}
            </p>
          </div>
        </div>

        {data.userName || data.dateLabel ? (
          <div
            data-testid="quiz-share-card-footer"
            className="mt-4 w-full border-t border-white/20 pt-3.5 text-center"
          >
            {data.userName ? (
              <p className="truncate text-sm font-extrabold tracking-tight text-white">
                {data.userName}
              </p>
            ) : null}
            {data.dateLabel ? (
              <p className="mt-0.5 text-xs font-medium text-white/75">
                {data.dateLabel}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
