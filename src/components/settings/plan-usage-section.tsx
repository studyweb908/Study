"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FlaskConical,
  Loader2,
  Mic,
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { UpgradeUpiModal } from "@/components/billing/upgrade-upi-modal";
import {
  billingApi,
  type PlanTier,
  type PlanUsageSummary,
} from "@/lib/api";
import { FREE_AI_DAILY_LIMIT, FREE_VOICE_DAILY_LIMIT } from "@/lib/plan-usage";
import { cn } from "@/lib/utils";

export function PlanUsageSection({
  onUsageLoaded,
}: {
  onUsageLoaded?: (usage: PlanUsageSummary) => void;
}) {
  const { refreshUser } = useAuth();
  const [usage, setUsage] = useState<PlanUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingTier, setTogglingTier] = useState<PlanTier | "reset" | null>(
    null
  );
  const [upiOpen, setUpiOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const loadUsage = useCallback(async () => {
    setError("");
    try {
      const res = await billingApi.getUsage();
      setUsage(res.usage);
      onUsageLoaded?.(res.usage);
    } catch {
      setError("Could not load plan usage details.");
    } finally {
      setLoading(false);
    }
  }, [onUsageLoaded]);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  async function handleDemoTierChange(nextTier: PlanTier | null) {
    setError("");
    setStatusMessage("");
    setTogglingTier(nextTier ?? "reset");
    try {
      const res = await billingApi.setDemoTier(nextTier);
      setUsage(res.usage);
      onUsageLoaded?.(res.usage);
      await refreshUser();
      setStatusMessage(
        nextTier === "pro"
          ? "Demo Test Mode enabled: Pro Preview (Unlimited AI & Voice)."
          : nextTier === "free"
            ? "Demo Test Mode enabled: Free Tier Limits (5 AI · 2 Voice/day)."
            : "Demo Test Mode cleared — using your account plan."
      );
    } catch {
      setError("Could not update Demo Test Mode setting.");
    } finally {
      setTogglingTier(null);
    }
  }

  const aiUsed = usage?.used.ai ?? 0;
  const voiceUsed = usage?.used.voice ?? 0;
  const isPro = usage?.tier === "pro";
  const aiLimit = usage?.limits.aiDaily ?? FREE_AI_DAILY_LIMIT;
  const voiceLimit = usage?.limits.voiceDaily ?? FREE_VOICE_DAILY_LIMIT;
  const aiPct = isPro ? 100 : Math.min(100, Math.round((aiUsed / aiLimit) * 100));
  const voicePct = isPro
    ? 100
    : Math.min(100, Math.round((voiceUsed / voiceLimit) * 100));

  const showDemoMode = Boolean(usage?.demoModeAvailable);

  return (
    <div data-testid="plan-usage-section" className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Current Plan & Daily Quotas */}
        <GlassCard
          className={cn(
            "space-y-5 p-5 sm:p-6",
            showDemoMode ? "xl:col-span-7" : "xl:col-span-12"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--panel-divider)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-foreground">
                  Plan &amp; Daily Usage
                </h2>
                <span
                  data-testid="plan-tier-badge"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    isPro
                      ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  )}
                >
                  {isPro ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      {usage?.demoTestTier === "pro" ? "Pro Preview (Demo)" : "Pro Student"}
                    </>
                  ) : (
                    <>
                      <Zap className="h-3 w-3" />
                      Free Student
                    </>
                  )}
                </span>
                {usage?.pendingUpgrade ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <Clock className="h-3 w-3" />
                    UTR Pending Verification
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted">
                Saved notes, flashcards, quizzes, and workspaces are unlimited on every plan.
              </p>
            </div>

            {!isPro || usage?.baseTier === "free" ? (
              <Button
                type="button"
                size="sm"
                data-testid="open-upi-upgrade-btn"
                onClick={() => setUpiOpen(true)}
                className="gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Upgrade via UPI
              </Button>
            ) : null}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-6 text-xs text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading daily usage counters…
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* AI Generations Meter */}
              <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    AI Generations Today
                  </span>
                  <span
                    data-testid="usage-ai-counter"
                    className="shrink-0 whitespace-nowrap font-mono text-xs font-bold tabular-nums text-foreground"
                  >
                    {isPro ? `${aiUsed} / ∞` : `${aiUsed} / ${aiLimit}`}
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--panel-border)]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      !isPro && aiUsed >= aiLimit
                        ? "bg-amber-500"
                        : "bg-indigo-600 dark:bg-indigo-400"
                    )}
                    style={{ width: `${aiPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted">
                  {isPro
                    ? "Unlimited summaries, quizzes, flashcards & mind maps."
                    : usage?.remaining.ai === 0
                      ? "Daily Free AI limit reached. Resets tomorrow."
                      : `${usage?.remaining.ai ?? aiLimit} free AI generations left today.`}
                </p>
              </div>

              {/* Voice Tutor Sessions Meter */}
              <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Mic className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    Voice Tutor Sessions
                  </span>
                  <span
                    data-testid="usage-voice-counter"
                    className="shrink-0 whitespace-nowrap font-mono text-xs font-bold tabular-nums text-foreground"
                  >
                    {isPro ? `${voiceUsed} / ∞` : `${voiceUsed} / ${voiceLimit}`}
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--panel-border)]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      !isPro && voiceUsed >= voiceLimit
                        ? "bg-amber-500"
                        : "bg-sky-600 dark:bg-sky-400"
                    )}
                    style={{ width: `${voicePct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted">
                  {isPro
                    ? "Unlimited spoken tutoring sessions."
                    : usage?.remaining.voice === 0
                      ? "Daily Free Voice limit reached. Resets tomorrow."
                      : `${usage?.remaining.voice ?? voiceLimit} free voice sessions left today.`}
                </p>
              </div>
            </div>
          )}

          {/* Submitted UPI UTR history */}
          {usage && usage.upiRequests.length > 0 ? (
            <div className="space-y-2 border-t border-[var(--panel-divider)] pt-4">
              <p className="text-xs font-semibold text-foreground">
                UPI Upgrade Verification Requests
              </p>
              <div className="space-y-2">
                {usage.upiRequests.map((req) => (
                  <div
                    key={req.id}
                    data-testid={`upi-request-${req.utr}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">
                        {req.planLabel} · &#8377;{req.amountInr.toLocaleString("en-IN")} (
                        {req.billingCycle})
                      </p>
                      <p className="font-mono text-[11px] text-muted">
                        UTR: {req.utr}
                        {req.note ? ` · ${req.note}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        req.status === "verified"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : req.status === "rejected"
                            ? "bg-red-500/15 text-red-700 dark:text-red-300"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {req.status === "verified" ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          Verified
                        </>
                      ) : req.status === "rejected" ? (
                        "Rejected"
                      ) : (
                        <>
                          <Clock className="h-3 w-3" />
                          Pending verification
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </GlassCard>

        {/* Right: Clearly Labeled Demo Test Mode Sandbox (only for demo/admin preview accounts) */}
        {showDemoMode ? (
          <GlassCard className="flex flex-col justify-between gap-4 p-5 sm:p-6 xl:col-span-5">
          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <FlaskConical className="h-4.5 w-4.5" />
              </span>
              <div>
                <span className="inline-block rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Demo Test Mode
                </span>
                <h3 className="mt-1 text-sm font-bold text-foreground">
                  Test Free vs. Pro Limits
                </h3>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted">
              Switch tiers locally to QA both the Free daily quota experience (5 AI generations &amp; 2 Voice sessions/day) and unlimited Pro access while payment verification is in manual UPI mode.
            </p>

            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                data-testid="demo-tier-free"
                disabled={togglingTier !== null}
                onClick={() => void handleDemoTierChange("free")}
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition",
                  usage?.demoTestTier === "free" ||
                    (!usage?.demoTestTier && usage?.baseTier === "free")
                    ? "border-emerald-500/50 bg-emerald-500/[0.08] font-semibold text-foreground"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 text-muted hover:text-foreground"
                )}
              >
                <span>Free Tier (5 AI · 2 Voice/day)</span>
                {togglingTier === "free" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
              </button>

              <button
                type="button"
                data-testid="demo-tier-pro"
                disabled={togglingTier !== null}
                onClick={() => void handleDemoTierChange("pro")}
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition",
                  usage?.demoTestTier === "pro"
                    ? "border-indigo-500/50 bg-indigo-500/[0.1] font-semibold text-foreground"
                    : "border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 text-muted hover:text-foreground"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Pro Preview (Unlimited QA)
                </span>
                {togglingTier === "pro" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
              </button>
            </div>
          </div>

          {statusMessage ? (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {statusMessage}
            </p>
          ) : null}
          {error ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </GlassCard>
        ) : null}
      </div>

      <UpgradeUpiModal
        open={upiOpen}
        onClose={() => setUpiOpen(false)}
        onSubmitted={(nextUsage) => {
          setUsage(nextUsage);
          onUsageLoaded?.(nextUsage);
          setStatusMessage("UTR submitted — upgrade request is pending verification.");
        }}
      />
    </div>
  );
}
