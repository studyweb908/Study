"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  billingApi,
  getToken,
  type BillingCadence,
  type PlanUsageSummary,
} from "@/lib/api";
import {
  buildUpiPaymentUri,
  getPlanAmountInr,
  validateUpiUtr,
} from "@/lib/plan-usage";
import { generateQrMatrix } from "@/lib/qr-svg";
import { cn } from "@/lib/utils";

export interface UpgradeUpiModalProps {
  open: boolean;
  onClose: () => void;
  initialPlanId?: "pro" | "squad";
  initialCycle?: BillingCadence;
  onSubmitted?: (usage: PlanUsageSummary) => void;
}

export function UpgradeUpiModal({
  open,
  onClose,
  initialPlanId = "pro",
  initialCycle = "monthly",
  onSubmitted,
}: UpgradeUpiModalProps) {
  const [mounted, setMounted] = useState(false);
  const [planId, setPlanId] = useState<"pro" | "squad">(initialPlanId);
  const [cycle, setCycle] = useState<BillingCadence>(initialCycle);
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [submittedUtr, setSubmittedUtr] = useState<string | null>(null);
  const [hasSession, setHasSession] = useState(true);

  const upiId = (process.env.NEXT_PUBLIC_UPI_ID || "").trim();
  const payeeName =
    (process.env.NEXT_PUBLIC_UPI_PAYEE_NAME || "StudyWeb").trim() || "StudyWeb";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setPlanId(initialPlanId);
    setCycle(initialCycle);
    setError("");
    setSubmittedUtr(null);
    setUtr("");
    setNote("");
    setHasSession(Boolean(getToken()));
  }, [open, initialPlanId, initialCycle]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  const amountInr = getPlanAmountInr(planId, cycle);
  const planLabel = planId === "squad" ? "Study Squad" : "Pro Student";
  const upiUri = useMemo(() => {
    if (!upiId) return "";
    return buildUpiPaymentUri({
      upiId,
      payeeName,
      amountInr,
      note: `${planLabel} (${cycle === "annual" ? "Annual" : "Monthly"})`,
    });
  }, [upiId, payeeName, amountInr, planLabel, cycle]);

  const qrMatrix = useMemo(() => {
    if (!upiUri) return null;
    try {
      return generateQrMatrix(upiUri);
    } catch {
      return null;
    }
  }, [upiUri]);

  async function handleCopyUpi() {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy automatically. Please copy the UPI ID manually.");
    }
  }

  async function handleSubmitUtr(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const verdict = validateUpiUtr(utr);
    if (!verdict.valid) {
      setError(verdict.error || "Please enter a valid UPI UTR reference.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await billingApi.submitUpiRequest({
        utr: verdict.cleaned,
        planId,
        billingCycle: cycle,
        note: note.trim() || undefined,
      });
      setSubmittedUtr(res.request.utr);
      onSubmitted?.(res.usage);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not submit UTR right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-upgrade-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="upi-upgrade-modal-title"
                    className="text-base font-bold text-foreground"
                  >
                    Upgrade to {planLabel} via UPI
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Pay via any UPI app and submit your 12-digit UTR for manual verification.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close upgrade modal"
                disabled={submitting}
                onClick={onClose}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[82dvh] space-y-4 overflow-y-auto p-5">
              {/* Plan & Billing Cycle selector */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1">
                  <div className="grid grid-cols-2 gap-1">
                    {(["pro", "squad"] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPlanId(id)}
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-xs font-semibold transition",
                          planId === id
                            ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                            : "text-muted hover:text-foreground"
                        )}
                      >
                        {id === "pro" ? "Pro Student" : "Study Squad"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1">
                  <div className="grid grid-cols-2 gap-1">
                    {(["monthly", "annual"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCycle(c)}
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-xs font-semibold transition",
                          cycle === c
                            ? "bg-[var(--surface-solid)] text-foreground shadow-xs"
                            : "text-muted hover:text-foreground"
                        )}
                      >
                        {c === "monthly" ? "Monthly" : "Annual (-30%)"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Amount Banner */}
              <div className="flex items-center justify-between rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] px-4 py-3">
                <div>
                  <p className="text-xs font-medium text-muted">Amount due via UPI</p>
                  <p className="text-sm font-semibold text-foreground">
                    {planLabel} · {cycle === "annual" ? "12 months" : "1 month"}
                  </p>
                </div>
                <p className="text-2xl font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
                  &#8377;{amountInr.toLocaleString("en-IN")}
                </p>
              </div>

              {/* QR & UPI Link Section */}
              {upiId && qrMatrix ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-4 sm:flex-row sm:items-start">
                  <div className="shrink-0 rounded-xl border border-black/10 bg-white p-2.5 shadow-xs">
                    <svg
                      width={132}
                      height={132}
                      viewBox={`0 0 ${qrMatrix.length + 2} ${qrMatrix.length + 2}`}
                      aria-label={`UPI payment QR code for ${upiId}`}
                      className="block"
                    >
                      <rect
                        width={qrMatrix.length + 2}
                        height={qrMatrix.length + 2}
                        fill="#ffffff"
                      />
                      {qrMatrix.map((row, r) =>
                        row.map((dark, c) =>
                          dark ? (
                            <rect
                              key={`${r}-${c}`}
                              x={c + 1}
                              y={r + 1}
                              width={1}
                              height={1}
                              fill="#0f172a"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Scan with GPay, PhonePe, or Paytm
                      </p>
                      <p className="mt-0.5 truncate font-mono text-sm font-semibold text-foreground">
                        {upiId}
                      </p>
                      <p className="text-xs text-muted">Payee: {payeeName}</p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopyUpi()}
                        className="h-9 gap-1.5 text-xs"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied UPI ID
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy UPI ID
                          </>
                        )}
                      </Button>

                      <a
                        href={upiUri}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open UPI App
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] p-3.5 text-xs text-amber-800 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <QrCode className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Configure NEXT_PUBLIC_UPI_ID to show live scan QR
                      </p>
                      <p className="leading-relaxed opacity-90">
                        Set{" "}
                        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
                          NEXT_PUBLIC_UPI_ID
                        </code>{" "}
                        and{" "}
                        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
                          NEXT_PUBLIC_UPI_PAYEE_NAME
                        </code>{" "}
                        in your environment to generate a scannable UPI QR &amp; app deep link. You can still test the UTR submission flow below.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* UTR Submission / Pending State */}
              {submittedUtr ? (
                <div
                  data-testid="upi-utr-success"
                  className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        UTR {submittedUtr} received — Pending verification
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Your upgrade request is logged for verification. Your account remains on the Free tier until verified—use Demo Pro Preview in Settings &gt; Plan &amp; Usage anytime to test unlimited quotas right away.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" size="sm" onClick={onClose}>
                      Done
                    </Button>
                  </div>
                </div>
              ) : !hasSession ? (
                <div className="space-y-3 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-4">
                  <div className="flex items-start gap-2.5 text-xs text-muted">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <p className="leading-relaxed">
                      Sign in to your StudyWeb account to attach your UPI UTR transaction reference and track verification status in Settings.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/login"
                      className="inline-flex h-9 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
                    >
                      Sign in to submit UTR
                    </Link>
                    <Link
                      href="/signup"
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--panel-border)] bg-[var(--surface-solid)] px-4 text-xs font-semibold text-foreground transition hover:bg-[var(--panel-hover)]"
                    >
                      Create Free Account
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitUtr} className="space-y-3">
                  <div>
                    <label
                      htmlFor="upi-utr-input"
                      className="mb-1 block text-xs font-semibold text-foreground"
                    >
                      Enter 12-digit UPI UTR / Reference Number
                    </label>
                    <input
                      id="upi-utr-input"
                      data-testid="upi-utr-input"
                      type="text"
                      value={utr}
                      onChange={(e) => setUtr(e.target.value)}
                      placeholder="e.g. 432198765432"
                      autoComplete="off"
                      className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 font-mono text-sm text-foreground outline-none placeholder:font-sans placeholder:text-muted focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="upi-note-input"
                      className="mb-1 block text-xs font-medium text-muted"
                    >
                      Note (optional — e.g. payer UPI handle or time)
                    </label>
                    <input
                      id="upi-note-input"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Paid via GPay"
                      maxLength={120}
                      className="h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3.5 text-sm text-foreground outline-none placeholder:text-muted focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/20"
                    />
                  </div>

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
                    >
                      {error}
                    </p>
                  ) : null}

                  <div className="flex items-start gap-2 rounded-xl bg-[var(--panel-subtle)] px-3 py-2 text-[11px] text-muted">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>
                      Manual safety check: submitting a UTR marks your upgrade{" "}
                      <strong className="text-foreground">Pending verification</strong> and never auto-unlocks paid entitlements without confirmation.
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={submitting}
                      onClick={onClose}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      data-testid="upi-utr-submit"
                      disabled={submitting || !utr.trim()}
                      className="gap-1.5"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Submitting…
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Submit UTR for verification
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
