"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Settings } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { mainNav } from "@/lib/navigation";
import {
  evaluateSidebarProximity,
  isPointerOverAnchor,
  SIDEBAR_CLOSE_DELAY_MS,
  SIDEBAR_OPEN_DELAY_MS,
} from "@/lib/sidebar-proximity";
import { cn } from "@/lib/utils";

const railNavItems = mainNav.filter((item) => item.href !== "/settings");

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const settingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/");

  const anchorRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [proximityExpanded, setProximityExpanded] = useState(false);
  const [focusExpanded, setFocusExpanded] = useState(false);

  const isExpanded = proximityExpanded || focusExpanded;
  const isExpandedRef = useRef(isExpanded);
  useEffect(() => {
    isExpandedRef.current = isExpanded;
  }, [isExpanded]);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const expandNow = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setProximityExpanded(true);
  }, []);

  const scheduleExpand = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (isExpandedRef.current || openTimerRef.current !== null) return;
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      setProximityExpanded(true);
    }, SIDEBAR_OPEN_DELAY_MS);
  }, []);

  const scheduleCollapse = useCallback(() => {
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (!isExpandedRef.current || closeTimerRef.current !== null) return;
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setProximityExpanded(false);
    }, SIDEBAR_CLOSE_DELAY_MS);
  }, []);

  const collapseNow = useCallback(() => {
    clearTimers();
    setProximityExpanded(false);
    setFocusExpanded(false);
  }, [clearTimers]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const decision = evaluateSidebarProximity({
        pointerX: e.clientX,
        pointerY: e.clientY,
        isExpanded: isExpandedRef.current,
        anchorRect: {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        },
        pointerType: e.pointerType,
        buttons: e.buttons,
        viewportWidth: window.innerWidth,
      });

      if (decision === "expand") {
        if (isPointerOverAnchor(e.clientX, e.clientY, rect)) {
          expandNow();
        } else {
          scheduleExpand();
        }
      } else if (decision === "collapse") {
        scheduleCollapse();
      } else if (isExpandedRef.current) {
        if (closeTimerRef.current !== null) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
      } else if (openTimerRef.current !== null) {
        clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
    };

    const handleMouseLeaveDocument = () => {
      scheduleCollapse();
    };

    const handleWindowBlur = () => {
      collapseNow();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isExpandedRef.current) {
        collapseNow();
        if (
          document.activeElement instanceof HTMLElement &&
          asideRef.current?.contains(document.activeElement)
        ) {
          document.activeElement.blur();
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.documentElement.addEventListener(
      "mouseleave",
      handleMouseLeaveDocument
    );
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimers();
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener(
        "mouseleave",
        handleMouseLeaveDocument
      );
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [clearTimers, collapseNow, expandNow, scheduleCollapse, scheduleExpand]);

  const indicatorTransition = prefersReduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 460, damping: 36, mass: 0.85 };

  return (
    <div
      ref={anchorRef}
      className="relative z-40 my-3 ml-3 hidden w-[74px] shrink-0 md:block"
    >
      <aside
        ref={asideRef}
        data-testid="desktop-sidebar"
        data-expanded={isExpanded ? "true" : "false"}
        aria-label="StudyWeb workspace navigation"
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") {
            expandNow();
          }
        }}
        onFocusCapture={(e) => {
          if (
            e.target instanceof HTMLElement &&
            e.target.matches(":focus-visible")
          ) {
            setFocusExpanded(true);
          }
        }}
        onBlurCapture={(e) => {
          const nextFocused = e.relatedTarget;
          if (
            !(nextFocused instanceof Node) ||
            !asideRef.current?.contains(nextFocused)
          ) {
            setFocusExpanded(false);
          }
        }}
        className={cn(
          "absolute inset-y-0 left-0 flex flex-col justify-between overflow-hidden rounded-[28px] px-3 py-3.5",
          "transition-[width,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          isExpanded
            ? "glass-rail-expanded w-[248px] text-[#f6f3ef]"
            : "glass-rail w-[74px] text-foreground"
        )}
      >
        <div className="shrink-0 pb-2">
          <Link
            href="/dashboard"
            prefetch={false}
            aria-label="StudyWeb Home"
            title={isExpanded ? undefined : "StudyWeb"}
            className={cn(
              "group/brand flex h-12 w-full items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2",
              isExpanded
                ? "hover:bg-white/10 focus-visible:ring-white/60"
                : "hover:bg-[var(--panel-hover)] focus-visible:ring-[var(--primary)]"
            )}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center">
              <BrandEmblem
                className={cn(
                  "h-9 w-9 transition-transform duration-150 group-hover/brand:scale-105",
                  isExpanded && "invert brightness-110 contrast-125"
                )}
              />
            </span>
            <span
              className={cn(
                "whitespace-nowrap pr-3 text-[16px] font-bold tracking-tight text-[#f6f3ef]",
                "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                isExpanded
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              )}
            >
              StudyWeb
            </span>
          </Link>
        </div>

        <nav
          className="scrollbar-none my-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-1"
          aria-label="Main navigation"
        >
          {railNavItems.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                title={isExpanded ? undefined : item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group/item relative z-10 flex h-10 w-full shrink-0 items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2",
                  isExpanded
                    ? active
                      ? "text-[#141414] focus-visible:ring-white/70"
                      : "text-white/78 hover:bg-white/10 hover:text-white focus-visible:ring-white/60"
                    : active
                      ? "text-[var(--primary-fg)] focus-visible:ring-[var(--primary)]"
                      : "text-foreground/75 hover:bg-[var(--panel-hover)] hover:text-foreground focus-visible:ring-[var(--primary)]"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="sidebar-active-indicator"
                    transition={indicatorTransition}
                    className={cn(
                      "absolute inset-0 -z-10 rounded-2xl transition-colors duration-200",
                      isExpanded
                        ? "bg-[#f6f3ef] shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
                        : "bg-[var(--primary)] shadow-sm"
                    )}
                  />
                ) : null}
                <span className="flex h-10 w-12 shrink-0 items-center justify-center">
                  <Icon
                    className={cn(
                      "h-[19px] w-[19px] transition-transform duration-150",
                      !active && "group-hover/item:scale-105"
                    )}
                    strokeWidth={active ? 2.2 : 1.85}
                  />
                </span>
                <span
                  className={cn(
                    "whitespace-nowrap pr-3.5 text-[13.5px] leading-none",
                    "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                    active ? "font-semibold" : "font-medium",
                    isExpanded
                      ? "translate-x-0 opacity-100"
                      : "pointer-events-none -translate-x-2 opacity-0"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div
          className={cn(
            "shrink-0 space-y-1 border-t pt-2.5 transition-colors duration-200",
            isExpanded ? "border-white/12" : "border-[var(--panel-divider)]"
          )}
        >
          <Link
            href="/settings"
            prefetch={false}
            aria-label="Settings"
            title={isExpanded ? undefined : "Settings"}
            aria-current={settingsActive ? "page" : undefined}
            className={cn(
              "group/item relative z-10 flex h-10 w-full items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2",
              isExpanded
                ? settingsActive
                  ? "text-[#141414] focus-visible:ring-white/70"
                  : "text-white/78 hover:bg-white/10 hover:text-white focus-visible:ring-white/60"
                : settingsActive
                  ? "text-[var(--primary-fg)] focus-visible:ring-[var(--primary)]"
                  : "text-foreground/75 hover:bg-[var(--panel-hover)] hover:text-foreground focus-visible:ring-[var(--primary)]"
            )}
          >
            {settingsActive ? (
              <motion.span
                layoutId="sidebar-active-indicator"
                transition={indicatorTransition}
                className={cn(
                  "absolute inset-0 -z-10 rounded-2xl transition-colors duration-200",
                  isExpanded
                    ? "bg-[#f6f3ef] shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
                    : "bg-[var(--primary)] shadow-sm"
                )}
              />
            ) : null}
            <span className="flex h-10 w-12 shrink-0 items-center justify-center">
              <Settings
                className={cn(
                  "h-[19px] w-[19px] transition-transform duration-150",
                  !settingsActive && "group-hover/item:scale-105"
                )}
                strokeWidth={settingsActive ? 2.2 : 1.85}
              />
            </span>
            <span
              className={cn(
                "whitespace-nowrap pr-3.5 text-[13.5px] leading-none",
                "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                settingsActive ? "font-semibold" : "font-medium",
                isExpanded
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              )}
            >
              Settings
            </span>
          </Link>

          <Link
            href="/settings"
            prefetch={false}
            aria-label="Profile settings"
            title={isExpanded ? undefined : user?.name || "Demo Student"}
            className={cn(
              "group/profile flex h-11 w-full items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2",
              isExpanded
                ? "hover:bg-white/10 focus-visible:ring-white/60"
                : "hover:bg-[var(--panel-hover)] focus-visible:ring-[var(--primary)]"
            )}
          >
            <span className="flex h-11 w-12 shrink-0 items-center justify-center">
              <UserAvatar
                name={user?.name}
                avatar={user?.avatar}
                size="sm"
                className="transition-transform duration-150 group-hover/profile:scale-105"
              />
            </span>
            <span
              className={cn(
                "flex min-w-0 flex-col pr-3.5",
                "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                isExpanded
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              )}
            >
              <span className="truncate text-[13px] font-semibold leading-tight text-[#f6f3ef]">
                {user?.name || "Demo Student"}
              </span>
              <span className="truncate text-[11px] leading-tight text-white/60">
                Profile &amp; account
              </span>
            </span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
