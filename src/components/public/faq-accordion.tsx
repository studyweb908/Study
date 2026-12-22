"use client";

import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { STUDYWEB_FAQS, type FaqItem } from "@/lib/studyweb-catalog";
import { cn } from "@/lib/utils";

type FaqAccordionProps = {
  items?: FaqItem[];
  showFilters?: boolean;
};

const CATEGORIES = [
  "All",
  "Getting Started",
  "Features & AI",
  "Accounts & Security",
] as const;

export function FaqAccordion({
  items = STUDYWEB_FAQS,
  showFilters = false,
}: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [query, setQuery] = useState("");

  const filtered = items.filter((item) => {
    const matchCategory = category === "All" || item.category === category;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  return (
    <div>
      {showFilters ? (
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none sm:flex-wrap sm:overflow-visible sm:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors sm:min-h-10 sm:px-4",
                  category === cat
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--panel-border)] bg-[var(--surface-elevated)] text-foreground hover:bg-[var(--panel-hover)]"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <label htmlFor="faq-search" className="sr-only">
              Search frequently asked questions
            </label>
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions..."
              className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-10 pr-3.5 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:h-10 sm:text-sm"
            />
          </div>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-6 text-center sm:p-8">
          <p className="text-sm font-medium text-foreground">
            No questions match &ldquo;{query}&rdquo;.
          </p>
          <p className="mt-1 text-sm text-muted">
            Try another search term or reach out on our Contact Us page.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--panel-divider)] overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)]">
          {filtered.map((item) => {
            const expanded = openId === item.id;
            return (
              <div key={item.id}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`faq-panel-${item.id}`}
                    onClick={() => setOpenId(expanded ? null : item.id)}
                    className="flex min-h-12 w-full items-center justify-between gap-4 px-4 py-4 text-left text-base font-semibold text-foreground transition hover:bg-[var(--panel-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)] sm:px-6 sm:py-5"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={cn(
                        "h-5 w-5 shrink-0 text-muted transition-transform duration-200",
                        expanded && "rotate-180 text-foreground"
                      )}
                    />
                  </button>
                </h3>
                {expanded ? (
                  <div
                    id={`faq-panel-${item.id}`}
                    className="px-5 pb-5 text-sm leading-relaxed text-muted sm:px-6 sm:pb-6 sm:text-base"
                  >
                    {item.answer}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
