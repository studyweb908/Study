"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type ErrorBoundaryProps = {
  children: React.ReactNode;
  title?: string;
  description?: string;
  resetLabel?: string;
};

type ErrorBoundaryState = {
  hasError: boolean;
  message: string;
};

export class FeatureErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected display error occurred.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("[FeatureErrorBoundary]", error);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="glass-panel flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-3xl p-6 text-center"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              {this.props.title || "This section encountered an error"}
            </h2>
            <p className="text-sm text-muted">
              {this.props.description ||
                "Your other StudyWeb tools are unaffected. Try reloading this panel."}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={this.handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            {this.props.resetLabel || "Reload section"}
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
