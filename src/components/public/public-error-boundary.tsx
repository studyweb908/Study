"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

type Props = {
  children: React.ReactNode;
  fallbackTitle?: string;
  compact?: boolean;
};

type State = {
  hasError: boolean;
};

export class PublicErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("[StudyWeb PublicErrorBoundary]", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className={`mx-auto my-6 max-w-2xl rounded-2xl border border-[var(--panel-border)] bg-[var(--surface-elevated)] text-center ${
            this.props.compact ? "p-6" : "p-10"
          }`}
        >
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--panel-subtle)] text-foreground">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">
            {this.props.fallbackTitle || "This section encountered an issue"}
          </h2>
          <p className="mt-2 text-sm text-muted">
            The rest of StudyWeb is still working normally. You can retry loading
            this section or continue directly to sign in.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
            >
              <RotateCcw className="h-4 w-4" />
              Try again
            </button>
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl border border-[var(--panel-border)] px-4 text-sm font-medium text-foreground transition hover:bg-[var(--panel-hover)]"
            >
              Go to Login
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
