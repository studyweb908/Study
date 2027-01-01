"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

/**
 * Mobile-only sticky thumb-zone CTA that stays hidden until the user scrolls
 * past #hero-primary-cta, and tucks away cleanly once #final-cta-section enters view.
 * Portaled to document.body so ancestor transforms (StackRecedeSurface) never trap fixed positioning.
 */
export function MobileStickyCta() {
  const { user, loading } = useAuth();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [heroVisible, setHeroVisible] = useState(true);
  const [finalCtaVisible, setFinalCtaVisible] = useState(false);

  useEffect(() => {
    const heroEl = document.getElementById("hero-primary-cta");
    const finalEl = document.getElementById("final-cta-section");

    if (!heroEl || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === heroEl) {
            setHeroVisible(entry.isIntersecting || entry.boundingClientRect.top > 0);
          } else if (entry.target === finalEl) {
            setFinalCtaVisible(entry.isIntersecting);
          }
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(heroEl);
    if (finalEl) {
      observer.observe(finalEl);
    }

    return () => observer.disconnect();
  }, []);

  if (!isClient) {
    return null;
  }

  const visible = !heroVisible && !finalCtaVisible;

  return createPortal(
    <div
      data-testid="mobile-sticky-cta"
      aria-hidden={!visible}
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 transition-all duration-200 motion-reduce:transition-opacity md:hidden",
        visible
          ? "translate-y-0 opacity-100"
          : "translate-y-4 opacity-0 motion-reduce:translate-y-0"
      )}
    >
      <div className="glass-layer-3 pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl p-2 pl-4 shadow-[0_12px_36px_-10px_var(--primary-glow)]">
        <div className="min-w-0">
          <p className="type-caption truncate font-semibold text-foreground">
            {!loading && user ? "Workspace ready" : "Free forever starter tier"}
          </p>
          <p className="type-caption truncate text-muted">
            {!loading && user ? "Jump back into study mode" : "$0 · No credit card"}
          </p>
        </div>

        <Link
          href={!loading && user ? "/dashboard" : "/signup"}
          tabIndex={visible ? 0 : -1}
          className="type-body inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--primary)] px-4 font-semibold text-[var(--primary-fg)] shadow-[0_6px_18px_-6px_var(--primary-glow)] transition-transform duration-150 hover:opacity-92 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          {!loading && user ? (
            <>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </>
          ) : (
            <>
              Start Free
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Link>
      </div>
    </div>,
    document.body
  );
}
