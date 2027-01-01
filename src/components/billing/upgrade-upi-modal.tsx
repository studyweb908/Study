"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AnimatePresence,
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Info,
  QrCode,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DiffNumberRoll } from "@/components/ui/diff-number-roll";
import {
  HapticDetentPicker,
  type HapticDetentItem,
} from "@/components/ui/haptic-detent-picker";
import { HoldToPayButton } from "@/components/ui/hold-to-pay-button";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import {
  useRegisterStackSheet,
  useStackRecedeControls,
} from "@/components/ui/stack-recede-provider";
import { MOTION_FEEL, getFeelTransition } from "@/lib/motion-feel";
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

export const PACK_SIZE_DETENTS: HapticDetentItem<number>[] = [
  { value: 1, label: "1 Seat", sublabel: "Solo" },
  { value: 2, label: "2 Seats", sublabel: "Duo" },
  { value: 3, label: "3 Seats", sublabel: "Trio" },
  { value: 5, label: "5 Seats", sublabel: "Squad" },
  { value: 10, label: "10 Seats", sublabel: "Class" },
];

export function computePackMultiplier(seats: number, planId: "pro" | "squad"): number {
  const safeSeats = Math.max(1, seats);
  if (planId === "squad") {
    // Squad base covers up to 5 seats; scaling smoothly for larger classes
    if (safeSeats <= 5) return 1;
    return 1.65;
  }
  if (safeSeats === 1) return 1;
  if (safeSeats === 2) return 1.8;
  if (safeSeats === 3) return 2.5;
  if (safeSeats === 5) return 3.8;
  return 6.8;
}

export interface UpgradeUpiModalProps {
  open: boolean;
  onClose: () => void;
  initialPlanId?: "pro" | "squad";
  initialCycle?: BillingCadence;
  initialSeats?: number;
  onSubmitted?: (usage: PlanUsageSummary) => void;
}

export function UpgradeUpiModal({
  open,
  onClose,
  initialPlanId = "pro",
  initialCycle = "monthly",
  initialSeats = 1,
  onSubmitted,
}: UpgradeUpiModalProps) {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [planId, setPlanId] = useState<"pro" | "squad">(initialPlanId);
  const [cycle, setCycle] = useState<BillingCadence>(initialCycle);
  const [seats, setSeats] = useState<number>(initialSeats);
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [submittedUtr, setSubmittedUtr] = useState<string | null>(null);
  const [previewReserved, setPreviewReserved] = useState(false);
  const [hasSession, setHasSession] = useState(true);

  useRegisterStackSheet(open);
  const { setDragDismissFraction, snapBackOpen } = useStackRecedeControls();
  const dragY = useMotionValue(0);
  const dragControls = useDragControls();
  const pushedHistoryRef = useRef(false);
  const orderKeyRef = useRef<string>("");
  const pendingUtrRef = useRef<{ utr: string; usage: PlanUsageSummary } | null>(null);
  const pendingPreviewRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (submitting) return;
    if (typeof window !== "undefined" && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onCloseRef.current();
  }, [submitting]);

  const upiId = (process.env.NEXT_PUBLIC_UPI_ID || "").trim();
  const payeeName =
    (process.env.NEXT_PUBLIC_UPI_PAYEE_NAME || "StudyWeb").trim() || "StudyWeb";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    dragY.set(0);
    orderKeyRef.current =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    pendingUtrRef.current = null;
    pendingPreviewRef.current = false;
    setPlanId(initialPlanId);
    setCycle(initialCycle);
    setSeats(initialSeats);
    setError("");
    setSubmittedUtr(null);
    setPreviewReserved(false);
    setUtr("");
    setNote("");
    setHasSession(Boolean(getToken()));
  }, [open, initialPlanId, initialCycle, initialSeats, dragY]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? (window.history.state as Record<string, unknown>)
        : {};
    if (currentState.studyBagSheet !== true) {
      try {
        window.history.pushState(
          { ...currentState, studyBagSheet: true },
          ""
        );
        pushedHistoryRef.current = true;
      } catch {
        pushedHistoryRef.current = false;
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        e.preventDefault();
        requestClose();
      }
    };
    const onPopState = () => {
      pushedHistoryRef.current = false;
      if (!submitting) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, [open, submitting, requestClose]);

  const baseAmountInr = getPlanAmountInr(planId, cycle);
  const amountInr = Math.round(baseAmountInr * computePackMultiplier(seats, planId));
  const formattedInr = `₹${amountInr.toLocaleString("en-IN")}`;
  const planLabel = planId === "squad" ? "Study Squad" : "Pro Student";

  const upiUri = useMemo(() => {
    if (!upiId) return "";
    return buildUpiPaymentUri({
      upiId,
      payeeName,
      amountInr,
      note: `${planLabel} x${seats} (${cycle === "annual" ? "Annual" : "Monthly"})`,
    });
  }, [upiId, payeeName, amountInr, planLabel, seats, cycle]);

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

  async function handleConfirmHoldPay(): Promise<boolean> {
    setError("");

    // When signed in with a UTR entered, run real backend UPI submission
    if (hasSession && utr.trim().length > 0) {
      const verdict = validateUpiUtr(utr);
      if (!verdict.valid) {
        const msg = verdict.error || "Please enter a valid UPI UTR reference.";
        setError(msg);
        throw new Error(msg);
      }
      setSubmitting(true);
      try {
        const res = await billingApi.submitUpiRequest({
          utr: verdict.cleaned,
          planId,
          billingCycle: cycle,
          idempotencyKey: orderKeyRef.current || undefined,
          note:
            note.trim() ||
            (seats > 1 ? `Study Pack (${seats} seats)` : undefined),
        });
        pendingUtrRef.current = { utr: res.request.utr, usage: res.usage };
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Could not submit UTR right now. Please try again.";
        setError(msg);
        throw new Error(msg);
      } finally {
        setSubmitting(false);
      }
    }

    // Preview / Study Pass Reservation bag confirmation (does not unlock backend paid quota)
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 420));
    setSubmitting(false);
    pendingPreviewRef.current = true;
    return true;
  }

  function handleSuccessComplete() {
    if (pendingUtrRef.current) {
      const { utr: doneUtr, usage } = pendingUtrRef.current;
      pendingUtrRef.current = null;
      setSubmittedUtr(doneUtr);
      onSubmitted?.(usage);
      return;
    }
    if (pendingPreviewRef.current) {
      pendingPreviewRef.current = false;
      setPreviewReserved(true);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-upgrade-modal-title"
          data-testid="study-bag-sheet"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_FEEL.skeletonCrossfadeSec }}
            onClick={requestClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            data-testid="study-bag-card"
            drag={submitting ? false : "y"}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 480 }}
            dragElastic={{ top: 0.04, bottom: 0.35 }}
            dragMomentum={false}
            style={prefersReduced ? undefined : { y: dragY }}
            onPointerDown={(e) => {
              if (submitting) return;
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, input, textarea, select, a, [role="radiogroup"], [role="tablist"]')) {
                return;
              }
              dragControls.start(e);
            }}
            onDrag={(_, info) => {
              if (prefersReduced) return;
              const fraction = Math.max(0, Math.min(1, info.offset.y / 280));
              setDragDismissFraction(fraction);
            }}
            onDragEnd={(_, info) => {
              const shouldDismiss =
                !submitting && (info.velocity.y > 420 || info.offset.y > 140);
              if (shouldDismiss) {
                setDragDismissFraction(1);
                requestClose();
                return;
              }
              snapBackOpen();
              animate(dragY, 0, getFeelTransition(prefersReduced, "sheet"));
            }}
            initial={
              prefersReduced ? { opacity: 0 } : { opacity: 0, y: 42, scale: 0.97 }
            }
            animate={
              prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReduced
                ? { opacity: 0, transition: { duration: 0.16 } }
                : {
                    opacity: 0,
                    y: 48,
                    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                  }
            }
            transition={getFeelTransition(prefersReduced, "sheet")}
            className="glass-layer-3 relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--section-border)] bg-[var(--surface-solid)] shadow-2xl sm:my-auto sm:rounded-3xl"
          >
            {/* Mobile Sheet Grabber */}
            <div className="flex shrink-0 cursor-grab justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1.5 w-12 rounded-full bg-[var(--panel-border)]" />
            </div>

            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--panel-divider)] px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="upi-upgrade-modal-title"
                    className="text-base font-bold text-foreground"
                  >
                    Study Bag &amp; Upgrade
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Drag down to dismiss, or hold Pay for 1s to confirm.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close upgrade bag sheet"
                data-testid="close-bag-sheet"
                disabled={submitting}
                onClick={requestClose}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[var(--panel-hover)] hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
              {/* Sliding Tabs for Plan & Billing Cadence */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <SlidingTabs<"pro" | "squad">
                  layoutId="bag-plan-pill"
                  size="sm"
                  ariaLabel="Select plan"
                  value={planId}
                  onChange={setPlanId}
                  items={[
                    { value: "pro", label: "Pro Student" },
                    { value: "squad", label: "Study Squad" },
                  ]}
                />
                <SlidingTabs<BillingCadence>
                  layoutId="bag-cycle-pill"
                  size="sm"
                  ariaLabel="Select billing cadence"
                  value={cycle}
                  onChange={setCycle}
                  items={[
                    { value: "monthly", label: "Monthly" },
                    { value: "annual", label: "Annual", badge: "-30%" },
                  ]}
                />
              </div>

              {/* Haptic Size Detent Picker */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-foreground">
                  Pack Size (snap detents)
                </p>
                <HapticDetentPicker
                  items={PACK_SIZE_DETENTS}
                  value={seats}
                  onChange={setSeats}
                  ariaLabel="Study pack size in seats"
                  data-testid="bag-seat-detents"
                />
              </div>

              {/* Live Diff-Roll Amount Banner */}
              <div className="glass-layer-1 flex items-center justify-between rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-4 py-3.5">
                <div>
                  <p className="text-xs font-medium text-muted">
                    Bag total ({seats} {seats === 1 ? "seat" : "seats"})
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    {planLabel} &middot; {cycle === "annual" ? "12 months" : "1 month"}
                  </p>
                </div>
                <DiffNumberRoll
                  value={formattedInr}
                  data-testid="bag-amount-roll"
                  className="text-2xl font-extrabold text-[var(--primary)]"
                />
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
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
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
                        className="min-h-11 gap-1.5 text-xs"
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
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90 active:scale-[0.97]"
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
                        Direct QR links inactive — Bag Checkout &amp; UTR Ready
                      </p>
                      <p className="leading-relaxed opacity-90">
                        {hasSession
                          ? "Enter your 12-digit UPI UTR below or hold Pay for 1 second to reserve this study configuration."
                          : "Hold Pay for 1 second to lock this study bag quote, or sign in to submit a UPI UTR for verification."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Success Receipt or Interactive 1s Hold-to-Pay Checkout */}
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
                        Your upgrade request is queued for administrator review. Your account remains on its current tier until verification completes.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" size="sm" onClick={onClose}>
                      Done
                    </Button>
                  </div>
                </div>
              ) : previewReserved ? (
                <div
                  data-testid="bag-preview-confirmed"
                  className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Study Bag Locked: {planLabel} &middot; {seats}{" "}
                        {seats === 1 ? "seat" : "seats"} ({formattedInr})
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Your quote is locked in your browser. {hasSession ? "Complete payment and attach your UTR anytime in Settings." : "Sign in or create a free account to complete verification."}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {!hasSession ? (
                      <Link
                        href="/signup"
                        className="inline-flex h-9 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)]"
                      >
                        Create Free Account
                      </Link>
                    ) : null}
                    <Button type="button" size="sm" variant="outline" onClick={onClose}>
                      Close Bag
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {hasSession ? (
                    <>
                      <div>
                        <label
                          htmlFor="upi-utr-input"
                          className="mb-1 block text-xs font-semibold text-foreground"
                        >
                          12-digit UPI UTR / Reference (optional for bag lock)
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
                          Note (optional)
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
                    </>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-3 text-xs text-muted">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <p className="leading-relaxed">
                        Sign in to attach a UPI UTR reference, or hold Pay below to preview and lock this Study Bag rate.
                      </p>
                    </div>
                  )}

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
                    >
                      {error}
                    </p>
                  ) : null}

                  <div className="flex items-start gap-2 rounded-xl bg-[var(--panel-subtle)] px-3 py-2 text-xs text-muted">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>
                      Manual safety check: submitting a UTR marks your upgrade{" "}
                      <strong className="text-foreground">Pending verification</strong> until confirmed.
                    </span>
                  </div>

                  <div className="pt-1">
                    <HoldToPayButton
                      data-testid="upi-utr-submit"
                      label={
                        hasSession && utr.trim()
                          ? `Hold to Pay ${formattedInr} & Submit UTR`
                          : `Hold to Pay ${formattedInr}`
                      }
                      onConfirm={handleConfirmHoldPay}
                      onSuccessComplete={handleSuccessComplete}
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
