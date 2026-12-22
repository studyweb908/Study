"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
} from "lucide-react";
import { authApi } from "@/lib/api";
import { isValidEmail } from "@/lib/public-validation";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [response, setResponse] = useState<{
    message: string;
    emailDeliveryConfigured: boolean;
    resetPath?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResponse(null);

    const cleaned = email.trim();
    if (!isValidEmail(cleaned)) {
      setError("Please enter a valid email address.");
      return;
    }

    setPending(true);
    try {
      const res = await authApi.forgotPassword(cleaned);
      setResponse(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process password reset request."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="glass-panel rounded-2xl p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Forgot your password?
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Enter the email address associated with your StudyWeb account to
          request a password reset link.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {response ? (
        <div
          role="status"
          className={`mt-5 space-y-3 rounded-xl border p-4 text-sm ${
            response.emailDeliveryConfigured
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {response.emailDeliveryConfigured ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p>{response.message}</p>
          </div>
          {response.resetPath ? (
            <Link
              href={response.resetPath}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
            >
              Continue to Reset Password
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="forgot-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-10 pr-3.5 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Requesting reset...
            </>
          ) : (
            <>
              Request Password Reset
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-10 items-center font-semibold text-foreground hover:underline"
        >
          Back to Login
        </Link>
      </p>
    </div>
  );
}
