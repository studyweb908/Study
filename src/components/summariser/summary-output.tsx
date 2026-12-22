import { BookOpen, Lightbulb, ListChecks, Sparkles, Star } from "lucide-react";
import { ChatMarkdown } from "@/components/chat/chat-markdown";

export type StudySummary = {
  title?: string;
  quickOverview?: string;
  keyPoints?: string[];
  definitions?: { term: string; meaning: string }[];
  examTips?: string[];
  rememberThis?: string;
};

type SummaryOutputProps = {
  summary: StudySummary | null;
  format?: "structured" | "text";
};

export function SummaryOutput({ summary, format }: SummaryOutputProps) {
  if (!summary) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-muted">
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] text-muted">
          <Sparkles className="h-5 w-5" />
        </span>
        <p className="font-medium text-foreground">Ready to synthesize</p>
        <p className="mt-1 max-w-xs text-xs text-muted">
          Generate a summary to view a clean study brief with key points, terms, and exam tips.
        </p>
      </div>
    );
  }

  if (format === "text" && summary.quickOverview && !summary.keyPoints?.length) {
    return (
      <div className="scrollbar-thin h-full overflow-y-auto p-5 sm:p-6">
        <ChatMarkdown content={summary.quickOverview} />
      </div>
    );
  }

  return (
    <article className="scrollbar-thin h-full divide-y divide-[var(--panel-divider)] overflow-y-auto break-words px-4 py-4 [overflow-wrap:anywhere] sm:px-6 sm:py-5">
      <header className="pb-4">
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Study brief</p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          {summary.title || "Study summary"}
        </h2>
      </header>

      {summary.quickOverview ? (
        <section className="py-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Quick overview</span>
          </div>
          <p className="text-sm leading-relaxed text-foreground/90">{summary.quickOverview}</p>
        </section>
      ) : null}

      {summary.keyPoints && summary.keyPoints.length > 0 ? (
        <section className="py-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <ListChecks className="h-3.5 w-3.5" />
            <span>Key points</span>
          </div>
          <ol className="space-y-2.5">
            {summary.keyPoints.map((point, idx) => (
              <li key={point} className="flex gap-3 text-sm leading-relaxed text-foreground/90">
                <span className="mt-0.5 shrink-0 font-mono text-xs font-medium tabular-nums text-muted">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">{point}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {summary.definitions && summary.definitions.length > 0 ? (
        <section className="py-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Key terminology
          </h3>
          <dl className="divide-y divide-[var(--panel-divider)]">
            {summary.definitions.map((d) => (
              <div key={d.term} className="py-2.5 first:pt-0 last:pb-0">
                <dt className="text-sm font-semibold text-foreground">{d.term}</dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-muted">{d.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {summary.examTips && summary.examTips.length > 0 ? (
        <section className="py-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Exam tips</span>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-foreground/90">
            {summary.examTips.map((tip) => (
              <li
                key={tip}
                className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3.5 py-2.5"
              >
                {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {summary.rememberThis ? (
        <section className="pt-4">
          <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-4 py-3.5">
            <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
              <Star className="h-3.5 w-3.5" />
              <span>Core takeaway</span>
            </div>
            <p className="text-sm font-medium leading-relaxed text-foreground">
              {summary.rememberThis}
            </p>
          </div>
        </section>
      ) : null}
    </article>
  );
}
