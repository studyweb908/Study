"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { validateLoginInput } from "@/lib/public-validation";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, login } = useAuth();

  const nextParam = searchParams.get("next");
  const hasExplicitNext = Boolean(
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
  );
  const redirectTarget = safeAuthRedirect(nextParam);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const hasGoogleOAuth = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  useEffect(() => {
    if (!loading && user) {
      const target =
        user.isAdmin && !hasExplicitNext ? "/admin" : redirectTarget;
      router.replace(target);
    }
  }, [loading, user, hasExplicitNext, redirectTarget, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const validation = validateLoginInput({ email, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setPending(true);
    try {
      const result = await login(email.trim(), password);
      const target =
        result.user.isAdmin && !hasExplicitNext ? "/admin" : redirectTarget;
      router.replace(target);
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please check your credentials."
      );
    } finally {
      setPending(false);
    }
  }

  if (!loading && user) {
    return (
      <div className="glass-layer-2 rounded-2xl p-8 text-center">
        <p className="text-sm font-medium text-foreground">
          Signed in as {user.name || "student"}
        </p>
        <p className="mt-1.5 text-xs text-muted">
          Opening your StudyWeb{" "}
          {user.isAdmin && !hasExplicitNext ? "admin panel" : "dashboard"}…
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-2xl p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Sign in to StudyWeb
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Enter your student account details to continue to your dashboard.
        </p>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="login-email"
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
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-foreground"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="inline-flex min-h-9 items-center rounded-md px-1 text-xs font-semibold text-muted transition hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-10 pr-12 text-base text-foreground placeholder:text-muted focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Login to StudyWeb
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {hasGoogleOAuth ? (
        <div className="mt-5">
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center" aria-hidden>
              <div className="w-full border-t border-[var(--panel-divider)]" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-[var(--surface-solid)] px-3 text-xs text-muted">
                or continue with
              </span>
            </div>
          </div>
          <GoogleSignInButton
            onSuccess={() => router.replace(redirectTarget)}
            onError={(msg) => setServerError(msg)}
          />
        </div>
      ) : null}

      <p className="mt-6 text-center text-sm text-muted">
        New to StudyWeb?{" "}
        <Link
          href={
            nextParam
              ? `/signup?next=${encodeURIComponent(nextParam)}`
              : "/signup"
          }
          className="inline-flex min-h-10 items-center font-semibold text-foreground hover:underline"
        >
          Create a free student account
        </Link>
      </p>
    </div>
  );
}
