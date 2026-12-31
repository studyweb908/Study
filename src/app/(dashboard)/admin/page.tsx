"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Download,
  Flame,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { SlidingTabs, type SlidingTabItem } from "@/components/ui/sliding-tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/components/providers/auth-provider";
import {
  adminApi,
  type AdminOverviewMetrics,
  type AdminOverviewUser,
  type AdminUpiRequestRecord,
  type AdminUpdateUserPayload,
} from "@/lib/api";
import { emitAuthToast } from "@/lib/auth-toast";
import { FREE_AI_DAILY_LIMIT, FREE_VOICE_DAILY_LIMIT } from "@/lib/plan-usage";
import { cn } from "@/lib/utils";

type UserFilterTab = "all" | "pro" | "free" | "pending_upi" | "suspended";
type UpiFilterTab = "pending" | "all" | "verified" | "rejected";
type CreditGrantMode = "add" | "set";

const EMPTY_METRICS: AdminOverviewMetrics = {
  totalUsers: 0,
  proUsers: 0,
  freeUsers: 0,
  pendingUpiCount: 0,
  aiUsedToday: 0,
  voiceUsedToday: 0,
  suspendedUsers: 0,
};

function sanitizeCsvCell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const cleaned = raw.replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export default function AdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [metrics, setMetrics] = useState<AdminOverviewMetrics>(EMPTY_METRICS);
  const [users, setUsers] = useState<AdminOverviewUser[]>([]);
  const [upiRequests, setUpiRequests] = useState<AdminUpiRequestRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [upiFilter, setUpiFilter] = useState<UpiFilterTab>("pending");
  const [userFilter, setUserFilter] = useState<UserFilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyUpiId, setBusyUpiId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminOverviewUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [creditsTarget, setCreditsTarget] = useState<AdminOverviewUser | null>(null);
  const [creditMode, setCreditMode] = useState<CreditGrantMode>("add");
  const [aiCreditsInput, setAiCreditsInput] = useState("5");
  const [voiceCreditsInput, setVoiceCreditsInput] = useState("3");
  const [savingCredits, setSavingCredits] = useState(false);
  const creditsDialogRef = useRef<HTMLDialogElement>(null);

  const isAuthorizedAdmin = !authLoading && Boolean(user?.isAdmin);

  useEffect(() => {
    if (!authLoading && (!user || !user.isAdmin)) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  const loadOverview = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoadingData(true);
    }
    setErrorMessage(null);
    try {
      const data = await adminApi.getOverview();
      setMetrics(data.metrics);
      setUsers(data.users);
      setUpiRequests(data.upiRequests);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to load admin overview right now."
      );
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    void loadOverview(false);
  }, [isAuthorizedAdmin, loadOverview]);

  useEffect(() => {
    const dialog = creditsDialogRef.current;
    if (!dialog) return;
    if (creditsTarget) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [creditsTarget]);

  useEffect(() => {
    const dialog = creditsDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setCreditsTarget(null);
    };

    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss for browsers without <dialog closedby="any">
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (
        !("closedBy" in HTMLDialogElement.prototype) &&
        pressedOutside &&
        isOutside(e) &&
        !savingCredits
      ) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [savingCredits]);

  const handleUserMutation = useCallback(
    async (
      targetUser: AdminOverviewUser,
      payload: AdminUpdateUserPayload,
      successText: string
    ) => {
      setBusyUserId(targetUser.id);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        await adminApi.updateUser(targetUser.id, payload);
        await loadOverview(true);
        setStatusMessage(successText);
        emitAuthToast({
          type: "success",
          title: "Account updated",
          message: successText,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to update user.";
        setErrorMessage(msg);
      } finally {
        setBusyUserId(null);
      }
    },
    [loadOverview]
  );

  const handleReviewUpi = useCallback(
    async (req: AdminUpiRequestRecord, action: "approve" | "reject") => {
      setBusyUpiId(req.id);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        await adminApi.reviewUpiRequest(req.id, req.userId, action);
        await loadOverview(true);
        const msg =
          action === "approve"
            ? `Approved UTR ${req.utr} and unlocked Pro for ${req.userName}.`
            : `Rejected UTR ${req.utr} for ${req.userName}.`;
        setStatusMessage(msg);
        emitAuthToast({
          type: action === "approve" ? "success" : "info",
          title: action === "approve" ? "UPI approved" : "UPI rejected",
          message: msg,
        });
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Failed to review UPI verification request."
        );
      } finally {
        setBusyUpiId(null);
      }
    },
    [loadOverview]
  );

  const handleDeleteUser = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await adminApi.deleteUser(deleteTarget.id);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      await loadOverview(true);
      const msg = `Deleted user ${deletedName} and associated study records.`;
      setStatusMessage(msg);
      emitAuthToast({
        type: "info",
        title: "User deleted",
        message: msg,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to delete user."
      );
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, loadOverview]);

  const openCreditsModal = useCallback((target: AdminOverviewUser) => {
    setCreditsTarget(target);
    setCreditMode("add");
    setAiCreditsInput("5");
    setVoiceCreditsInput("3");
  }, []);

  const handleSubmitCustomCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditsTarget) return;
    const aiVal = Math.max(0, Math.floor(Number(aiCreditsInput) || 0));
    const voiceVal = Math.max(0, Math.floor(Number(voiceCreditsInput) || 0));

    if (creditMode === "add" && aiVal === 0 && voiceVal === 0) {
      setErrorMessage("Enter at least 1 AI or Voice bonus credit to grant.");
      return;
    }

    setSavingCredits(true);
    const payload: AdminUpdateUserPayload =
      creditMode === "add"
        ? {
            ...(aiVal > 0 ? { addAiCredits: aiVal } : {}),
            ...(voiceVal > 0 ? { addVoiceCredits: voiceVal } : {}),
          }
        : {
            bonusAiCredits: aiVal,
            bonusVoiceCredits: voiceVal,
          };

    try {
      await adminApi.updateUser(creditsTarget.id, payload);
      const msg =
        creditMode === "add"
          ? `Granted +${aiVal} AI and +${voiceVal} Voice bonus credits to ${creditsTarget.name}.`
          : `Set bonus credits to ${aiVal} AI and ${voiceVal} Voice for ${creditsTarget.name}.`;
      setCreditsTarget(null);
      await loadOverview(true);
      setStatusMessage(msg);
      emitAuthToast({
        type: "success",
        title: "Bonus credits updated",
        message: msg,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update bonus credits."
      );
    } finally {
      setSavingCredits(false);
    }
  };

  const handleExportUsersCsv = useCallback(() => {
    const todayStamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `studyweb-users-${todayStamp}.csv`,
      [
        "User ID",
        "Name",
        "Email",
        "Role",
        "Plan Tier",
        "Effective Tier",
        "Suspended",
        "Streak (Days)",
        "Longest Streak",
        "Workspaces",
        "Quizzes",
        "AI Used Today",
        "Voice Used Today",
        "Bonus AI Credits",
        "Bonus Voice Credits",
        "Pending UPI",
        "Last Active At",
        "Created At",
      ],
      users.map((u) => [
        u.id,
        u.name,
        u.email,
        u.isAdmin ? "Admin" : "Student",
        u.planTier,
        u.effectiveTier,
        u.suspended ? "Yes" : "No",
        u.streak,
        u.longestStreak,
        u.workspacesCount,
        u.quizzesCount,
        u.usage.used.ai,
        u.usage.used.voice,
        u.usage.bonusAiCredits ?? 0,
        u.usage.bonusVoiceCredits ?? 0,
        u.usage.pendingUpgrade ? "Yes" : "No",
        u.lastActiveAt ?? "",
        u.createdAt ?? "",
      ])
    );
  }, [users]);

  const handleExportUpiCsv = useCallback(() => {
    const todayStamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `studyweb-upi-requests-${todayStamp}.csv`,
      [
        "Request ID",
        "User ID",
        "User Name",
        "User Email",
        "User Plan Tier",
        "UTR",
        "Plan Label",
        "Billing Cycle",
        "Amount (INR)",
        "Status",
        "Note",
        "Submitted At",
      ],
      upiRequests.map((req) => [
        req.id,
        req.userId,
        req.userName,
        req.userEmail,
        req.userPlanTier,
        req.utr,
        req.planLabel,
        req.billingCycle,
        req.amountInr,
        req.status,
        req.note ?? "",
        req.submittedAt,
      ])
    );
  }, [upiRequests]);

  const upiTabItems = useMemo<SlidingTabItem<UpiFilterTab>[]>(() => {
    const pendingCount = upiRequests.filter(
      (r) => r.status === "pending_verification"
    ).length;
    const verifiedCount = upiRequests.filter(
      (r) => r.status === "verified"
    ).length;
    const rejectedCount = upiRequests.filter(
      (r) => r.status === "rejected"
    ).length;
    return [
      { value: "pending", label: "Pending", count: pendingCount },
      { value: "all", label: "All", count: upiRequests.length },
      { value: "verified", label: "Verified", count: verifiedCount },
      { value: "rejected", label: "Rejected", count: rejectedCount },
    ];
  }, [upiRequests]);

  const filteredUpiRequests = useMemo(() => {
    if (upiFilter === "all") return upiRequests;
    if (upiFilter === "pending") {
      return upiRequests.filter((r) => r.status === "pending_verification");
    }
    return upiRequests.filter((r) => r.status === upiFilter);
  }, [upiRequests, upiFilter]);

  const userTabItems = useMemo<SlidingTabItem<UserFilterTab>[]>(() => {
    const proCount = users.filter((u) => u.planTier === "pro").length;
    const freeCount = users.filter((u) => u.planTier !== "pro").length;
    const pendingUpiUsers = users.filter(
      (u) =>
        u.usage.pendingUpgrade ||
        u.upiRequests.some((r) => r.status === "pending_verification")
    ).length;
    const suspendedCount = users.filter((u) => u.suspended).length;
    return [
      { value: "all", label: "All", count: users.length },
      { value: "pro", label: "Pro", count: proCount },
      { value: "free", label: "Free", count: freeCount },
      { value: "pending_upi", label: "Pending UPI", count: pendingUpiUsers },
      { value: "suspended", label: "Suspended", count: suspendedCount },
    ];
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === "pro" && u.planTier !== "pro") return false;
      if (userFilter === "free" && u.planTier === "pro") return false;
      if (
        userFilter === "pending_upi" &&
        !u.usage.pendingUpgrade &&
        !u.upiRequests.some((r) => r.status === "pending_verification")
      ) {
        return false;
      }
      if (userFilter === "suspended" && !u.suspended) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, userFilter, searchQuery]);

  if (authLoading || !user || !user.isAdmin) {
    return (
      <div className="flex h-full min-h-[280px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
        <p className="text-sm text-muted">
          {authLoading ? "Verifying admin session..." : "Redirecting to dashboard..."}
        </p>
      </div>
    );
  }

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Admin Control Panel"
          subtitle="Platform usage metrics, UPI UTR verification, and user controls"
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void loadOverview(true)}
              disabled={refreshing || loadingData}
              className="gap-1.5"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          }
        />
      }
    >
      <div
        data-testid="admin-page"
        className="mx-auto w-full max-w-[1440px] min-w-0 space-y-5"
      >
        {/* Status / Error Alerts */}
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-red-500/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Dismiss notice"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-emerald-500/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* 1. Platform Metrics Header + CSV Exports */}
        <section aria-labelledby="admin-metrics-heading" data-testid="admin-metrics">
          <GlassCard className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/12 text-[var(--primary)]">
                    <Shield className="h-4 w-4" />
                  </span>
                  <h2
                    id="admin-metrics-heading"
                    className="text-base font-bold text-foreground sm:text-lg"
                  >
                    Platform Overview
                  </h2>
                  <Badge variant="default" className="font-mono text-[11px]">
                    Admin: {user.email}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Real-time accounts, Pro upgrades, daily AI/Voice consumption, and CSV exports.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="export-users-csv"
                  disabled={loadingData || users.length === 0}
                  onClick={handleExportUsersCsv}
                  className="min-h-10 gap-1.5 sm:min-h-8"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Users CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="export-upi-csv"
                  disabled={loadingData || upiRequests.length === 0}
                  onClick={handleExportUpiCsv}
                  className="min-h-10 gap-1.5 sm:min-h-8"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export UPI CSV
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
                  <span>Total Users</span>
                  <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  {loadingData ? "—" : metrics.totalUsers}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {metrics.freeUsers} Free · {metrics.suspendedUsers} Suspended
                </p>
              </div>

              <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
                  <span>Pro Members</span>
                  <Crown className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  {loadingData ? "—" : metrics.proUsers}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Unlimited AI &amp; Voice Tutor
                </p>
              </div>

              <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
                  <span>Pending UPI Requests</span>
                  <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  {loadingData ? "—" : metrics.pendingUpiCount}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Awaiting manual UTR review
                </p>
              </div>

              <div className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
                  <span>AI / Voice Used Today</span>
                  <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  {loadingData
                    ? "—"
                    : `${metrics.aiUsedToday} / ${metrics.voiceUsedToday}`}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {metrics.aiUsedToday} AI · {metrics.voiceUsedToday} Voice calls
                </p>
              </div>
            </div>
          </GlassCard>
        </section>

        {/* 2. Pending UPI Verification Queue */}
        <section aria-labelledby="admin-upi-heading" data-testid="admin-upi-queue">
          <GlassCard className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <h2
                  id="admin-upi-heading"
                  className="text-base font-bold text-foreground"
                >
                  UPI UTR Verification Queue
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Verify UPI transaction references to unlock Pro Student access or reject invalid submissions.
                </p>
              </div>

              <SlidingTabs
                items={upiTabItems}
                value={upiFilter}
                onChange={setUpiFilter}
                layoutId="admin-upi-tabs"
                ariaLabel="Filter UPI requests"
                size="sm"
              />
            </div>

            {loadingData ? (
              <div className="flex items-center gap-2 py-6 text-xs text-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading UPI verification queue...
              </div>
            ) : filteredUpiRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/40 px-4 py-6 text-center text-xs text-muted">
                {upiFilter === "pending"
                  ? "No pending UPI UTR submissions waiting for review."
                  : "No UPI submissions match this filter."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredUpiRequests.map((req) => {
                  const isBusy = busyUpiId === req.id;
                  const isPending = req.status === "pending_verification";
                  const isVerified = req.status === "verified";
                  return (
                    <div
                      key={`${req.userId}-${req.id}`}
                      data-testid={`upi-row-${req.id}`}
                      className="flex flex-col gap-3 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/60 p-3.5 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {req.userName}
                          </span>
                          <span className="truncate text-xs text-muted">
                            {req.userEmail}
                          </span>
                          <Badge
                            variant={
                              isPending
                                ? "warning"
                                : isVerified
                                  ? "success"
                                  : "danger"
                            }
                          >
                            {isPending
                              ? "Pending"
                              : isVerified
                                ? "Verified"
                                : "Rejected"}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--panel-border)] bg-[var(--surface-solid)] px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                            UTR: {req.utr}
                          </span>
                          <span>
                            {req.planLabel} ·{" "}
                            <span className="capitalize">{req.billingCycle}</span>
                          </span>
                          <span className="font-semibold text-foreground">
                            {formatInr(req.amountInr)}
                          </span>
                          <span>{formatDateTime(req.submittedAt)}</span>
                        </div>

                        {req.note ? (
                          <p className="text-xs text-muted">
                            Note: <span className="text-foreground">{req.note}</span>
                          </p>
                        ) : null}
                      </div>

                      {isPending ? (
                        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleReviewUpi(req, "approve")}
                            className="min-h-10 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 sm:min-h-8"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve &amp; Unlock Pro
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleReviewUpi(req, "reject")}
                            className="min-h-10 gap-1.5 border-red-500/35 text-red-600 hover:bg-red-500/10 dark:text-red-400 sm:min-h-8"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </section>

        {/* 3. User Control Directory */}
        <section
          aria-labelledby="admin-directory-heading"
          data-testid="admin-user-directory"
        >
          <GlassCard className="space-y-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h2
                    id="admin-directory-heading"
                    className="text-base font-bold text-foreground"
                  >
                    User Control Directory
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Manage user plans, grant bonus AI/Voice credits, reset daily quotas, suspend, or delete accounts.
                  </p>
                </div>

                <div className="relative w-full lg:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input
                    type="search"
                    data-testid="admin-user-search"
                    aria-label="Search users"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name or email..."
                    className="h-10 pl-9 text-sm"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <SlidingTabs
                  items={userTabItems}
                  value={userFilter}
                  onChange={setUserFilter}
                  layoutId="admin-user-tabs"
                  ariaLabel="Filter users"
                  size="sm"
                />
              </div>
            </div>

            {loadingData ? (
              <div className="flex items-center gap-2 py-8 text-xs text-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading user directory...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--panel-border)] bg-[var(--panel-subtle)]/40 px-4 py-8 text-center text-xs text-muted">
                No users match the current search or filter.
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="User control directory table"
                className="w-full max-w-full overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <table className="block w-full border-collapse text-left xl:table">
                  <thead className="hidden xl:table-header-group">
                    <tr className="border-b border-[var(--panel-divider)] text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th scope="col" className="px-3 py-2.5">
                        User
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Activity
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Quota &amp; Bonus Credits
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Controls
                      </th>
                    </tr>
                  </thead>
                  <tbody className="block space-y-3 xl:table-row-group xl:space-y-0">
                    {filteredUsers.map((u) => {
                      const isSelfOrAdmin = u.id === user.id || u.isAdmin;
                      const isBusy = busyUserId === u.id;
                      const isPro = u.planTier === "pro";
                      const aiLimit = u.usage.limits.aiDaily ?? FREE_AI_DAILY_LIMIT;
                      const voiceLimit =
                        u.usage.limits.voiceDaily ?? FREE_VOICE_DAILY_LIMIT;
                      const bonusAi = u.usage.bonusAiCredits ?? 0;
                      const bonusVoice = u.usage.bonusVoiceCredits ?? 0;
                      const hasPendingUpi =
                        u.usage.pendingUpgrade ||
                        u.upiRequests.some(
                          (r) => r.status === "pending_verification"
                        );

                      return (
                        <tr
                          key={u.id}
                          data-testid={`admin-user-row-${u.id}`}
                          className="block rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)]/55 p-3.5 xl:table-row xl:rounded-none xl:border-0 xl:border-b xl:border-[var(--panel-divider)] xl:bg-transparent xl:p-0"
                        >
                          {/* User Info */}
                          <th
                            scope="row"
                            className="block pb-2.5 font-normal xl:table-cell xl:px-3 xl:py-3.5 xl:align-top"
                          >
                            <div className="flex items-start gap-2.5">
                              <UserAvatar
                                name={u.name}
                                avatar={u.avatar}
                                size="sm"
                                className="mt-0.5 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-foreground">
                                    {u.name}
                                  </span>
                                  {u.isAdmin ? (
                                    <Badge variant="default">Admin</Badge>
                                  ) : null}
                                  <Badge variant={isPro ? "success" : "muted"}>
                                    {isPro ? "Pro" : "Free"}
                                  </Badge>
                                  {u.suspended ? (
                                    <Badge variant="danger">Suspended</Badge>
                                  ) : null}
                                  {hasPendingUpi ? (
                                    <Badge variant="warning">Pending UPI</Badge>
                                  ) : null}
                                </div>
                                <p className="mt-0.5 truncate text-xs text-muted">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </th>

                          {/* Activity Stats */}
                          <td className="block border-t border-[var(--panel-divider)] py-2.5 text-xs xl:table-cell xl:border-t-0 xl:px-3 xl:py-3.5 xl:align-top">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted xl:hidden">
                              Activity
                            </span>
                            <div className="space-y-1 text-muted">
                              <div className="flex flex-wrap items-center gap-2 text-foreground">
                                <span className="inline-flex items-center gap-1 font-medium">
                                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                                  {u.streak}d streak
                                </span>
                                <span className="text-[11px] text-muted">
                                  (best {u.longestStreak}d)
                                </span>
                              </div>
                              <p>
                                {u.workspacesCount} workspaces · {u.quizzesCount}{" "}
                                quizzes
                              </p>
                              <p className="text-[11px]">
                                Last active: {formatDateTime(u.lastActiveAt)}
                              </p>
                            </div>
                          </td>

                          {/* Daily Quota + Bonus Credits */}
                          <td className="block border-t border-[var(--panel-divider)] py-2.5 text-xs xl:table-cell xl:border-t-0 xl:px-3 xl:py-3.5 xl:align-top">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted xl:hidden">
                              Quota &amp; Bonus Credits
                            </span>
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                <span className="font-medium text-foreground">
                                  AI:{" "}
                                  {isPro
                                    ? `${u.usage.used.ai} used (Unlimited)`
                                    : `${u.usage.used.ai}/${aiLimit}`}
                                </span>
                                <span className="rounded-md bg-indigo-500/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                                  +{bonusAi} bonus
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Mic className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
                                <span className="font-medium text-foreground">
                                  Voice:{" "}
                                  {isPro
                                    ? `${u.usage.used.voice} used (Unlimited)`
                                    : `${u.usage.used.voice}/${voiceLimit}`}
                                </span>
                                <span className="rounded-md bg-purple-500/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                                  +{bonusVoice} bonus
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Per-User Controls */}
                          <td className="block border-t border-[var(--panel-divider)] pt-2.5 xl:table-cell xl:border-t-0 xl:px-3 xl:py-3.5 xl:align-top">
                            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted xl:hidden">
                              Controls
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUserMutation(
                                    u,
                                    { addAiCredits: 5 },
                                    `Granted +5 AI credits to ${u.name}.`
                                  )
                                }
                                className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                              >
                                <Plus className="h-3 w-3" />5 AI Credits
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUserMutation(
                                    u,
                                    { addVoiceCredits: 3 },
                                    `Granted +3 Voice credits to ${u.name}.`
                                  )
                                }
                                className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                              >
                                <Plus className="h-3 w-3" />3 Voice Credits
                              </Button>

                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => openCreditsModal(u)}
                                className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                              >
                                <Coins className="h-3 w-3" />
                                Custom Credits
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUserMutation(
                                    u,
                                    { resetDailyQuota: true },
                                    `Reset daily AI & Voice quota for ${u.name}.`
                                  )
                                }
                                className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Reset Quota
                              </Button>

                              <Button
                                type="button"
                                variant={isPro ? "outline" : "default"}
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUserMutation(
                                    u,
                                    { planTier: isPro ? "free" : "pro" },
                                    `Updated ${u.name} to ${isPro ? "Free" : "Pro"} plan.`
                                  )
                                }
                                className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                              >
                                <Crown className="h-3 w-3" />
                                {isPro ? "Set Free" : "Make Pro"}
                              </Button>

                              {!isSelfOrAdmin ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleUserMutation(
                                        u,
                                        { suspended: !u.suspended },
                                        u.suspended
                                          ? `Unsuspended ${u.name}.`
                                          : `Suspended ${u.name}.`
                                      )
                                    }
                                    className={cn(
                                      "min-h-10 gap-1 px-2.5 text-xs sm:min-h-8",
                                      u.suspended
                                        ? "border-emerald-500/35 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                                        : "border-amber-500/35 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                                    )}
                                  >
                                    {u.suspended ? (
                                      <>
                                        <UserCheck className="h-3 w-3" />
                                        Unsuspend
                                      </>
                                    ) : (
                                      <>
                                        <Ban className="h-3 w-3" />
                                        Suspend
                                      </>
                                    )}
                                  </Button>

                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    disabled={isBusy}
                                    data-testid={`delete-user-btn-${u.id}`}
                                    onClick={() => setDeleteTarget(u)}
                                    className="min-h-10 gap-1 px-2.5 text-xs sm:min-h-8"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Delete User
                                  </Button>
                                </>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </section>
      </div>

      {/* Custom Bonus Credits Native Modal Dialog */}
      <dialog
        ref={creditsDialogRef}
        aria-labelledby="custom-credits-title"
        {...({ closedby: "any" } as Record<string, unknown>)}
        style={{ overscrollBehavior: "contain" }}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-solid)] p-5 text-foreground shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-xs"
      >
        {creditsTarget ? (
          <form onSubmit={(e) => void handleSubmitCustomCredits(e)} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  id="custom-credits-title"
                  className="text-base font-bold text-foreground"
                >
                  Bonus Credits · {creditsTarget.name}
                </h1>
                <p className="mt-0.5 truncate text-xs text-muted">
                  Current bonus: {creditsTarget.usage.bonusAiCredits ?? 0} AI ·{" "}
                  {creditsTarget.usage.bonusVoiceCredits ?? 0} Voice
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                disabled={savingCredits}
                onClick={() => creditsDialogRef.current?.close()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-[var(--panel-hover)] hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-subtle)] p-1">
              <button
                type="button"
                onClick={() => setCreditMode("add")}
                className={cn(
                  "min-h-9 rounded-lg px-3 text-xs font-semibold transition",
                  creditMode === "add"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                    : "text-muted hover:text-foreground"
                )}
              >
                Add Credits
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreditMode("set");
                  setAiCreditsInput(
                    String(creditsTarget.usage.bonusAiCredits ?? 0)
                  );
                  setVoiceCreditsInput(
                    String(creditsTarget.usage.bonusVoiceCredits ?? 0)
                  );
                }}
                className={cn(
                  "min-h-9 rounded-lg px-3 text-xs font-semibold transition",
                  creditMode === "set"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                    : "text-muted hover:text-foreground"
                )}
              >
                Set Exact Total
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="custom-ai-credits"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  {creditMode === "add" ? "Add AI Credits" : "Bonus AI Total"}
                </label>
                <Input
                  id="custom-ai-credits"
                  type="number"
                  min={0}
                  max={10000}
                  autoFocus
                  value={aiCreditsInput}
                  onChange={(e) => setAiCreditsInput(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="custom-voice-credits"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  {creditMode === "add"
                    ? "Add Voice Credits"
                    : "Bonus Voice Total"}
                </label>
                <Input
                  id="custom-voice-credits"
                  type="number"
                  min={0}
                  max={10000}
                  value={voiceCreditsInput}
                  onChange={(e) => setVoiceCreditsInput(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingCredits}
                onClick={() => creditsDialogRef.current?.close()}
                className="min-h-10 sm:min-h-8"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingCredits}
                className="min-h-10 gap-1.5 sm:min-h-8"
              >
                {savingCredits ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : creditMode === "add" ? (
                  "Grant Bonus Credits"
                ) : (
                  "Save Credit Totals"
                )}
              </Button>
            </div>
          </form>
        ) : null}
      </dialog>

      {/* Delete User Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name || "user"}?`}
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.email} and their workspaces, notes, quizzes, and study data. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete User"
        cancelLabel="Cancel"
        destructive
        confirming={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteUser}
      />
    </PageShell>
  );
}
