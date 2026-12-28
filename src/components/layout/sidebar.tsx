"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LogOut, Settings, Shield } from "lucide-react";
import { BrandEmblem } from "@/components/ui/brand-emblem";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { isUpperStudyGroupBoundary, mainNav } from "@/lib/navigation";
import { getSectionTheme } from "@/lib/section-themes";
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
  const { user, requestLogout } = useAuth();
  const prefersReduced = useReducedMotion();
  const settingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/");
  const adminActive =
    pathname === "/admin" || pathname.startsWith("/admin/");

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
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    if (!mediaQuery.matches) return;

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
          "absolute inset-y-0 left-0 flex flex-col justify-between overflow-hidden rounded-[28px] px-3 py-3.5 text-slate-900 dark:text-white",
          "transition-[width,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          isExpanded ? "glass-rail-expanded w-[248px]" : "glass-rail w-[74px]"
        )}
      >
        <div className="shrink-0 pb-2">
          <Link
            href="/dashboard"
            prefetch={false}
            aria-label="StudyWeb Home"
            title={isExpanded ? undefined : "StudyWeb"}
            className="group/brand flex h-12 w-full items-center rounded-2xl transition-colors duration-150 hover:bg-slate-900/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/35 dark:hover:bg-white/10 dark:focus-visible:ring-white/60"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center">
              <BrandEmblem className="h-9 w-9 transition-transform duration-150 group-hover/brand:scale-105" />
            </span>
            <span
              className={cn(
                "whitespace-nowrap pr-3 text-[16px] font-bold tracking-tight text-slate-900 dark:text-white",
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
            const sectionTheme = getSectionTheme(item.href);
            return (
              <Fragment key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  title={isExpanded ? undefined : item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group/item flex h-10 w-full shrink-0 items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/35 dark:focus-visible:ring-white/60",
                    active
                      ? "text-slate-950 dark:text-white"
                      : "text-slate-700 hover:bg-slate-900/8 hover:text-slate-950 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
                  )}
                >
                  <span className="flex h-10 w-12 shrink-0 items-center justify-center">
                    <span
                      className={cn(
                        "relative z-10 flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150",
                        active
                          ? "text-[var(--primary-fg)]"
                          : cn(
                              sectionTheme.iconClass,
                              "group-hover/item:scale-105"
                            )
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="sidebar-active-indicator"
                          transition={indicatorTransition}
                          className="absolute inset-0 -z-10 rounded-xl bg-[var(--primary)] shadow-sm"
                        />
                      ) : null}
                      <Icon
                        className="h-[19px] w-[19px] transition-transform duration-150"
                        strokeWidth={active ? 2.25 : 1.9}
                        fill={active ? "currentColor" : "none"}
                        fillOpacity={active ? 0.16 : 0}
                      />
                    </span>
                  </span>
                  <span
                    className={cn(
                      "whitespace-nowrap pr-3.5 text-[13.5px] leading-none",
                      "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                      active
                        ? "font-semibold text-slate-950 dark:text-white"
                        : "font-medium text-slate-700 group-hover/item:text-slate-950 dark:text-white/85 dark:group-hover/item:text-white",
                      isExpanded
                        ? "translate-x-0 opacity-100"
                        : "pointer-events-none -translate-x-2 opacity-0"
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
                {isUpperStudyGroupBoundary(item.href) ? (
                  <div
                    role="separator"
                    aria-hidden="true"
                    data-testid="sidebar-study-group-divider"
                    className="my-1.5 mx-2.5 h-px shrink-0 bg-slate-900/12 dark:bg-white/15"
                  />
                ) : null}
              </Fragment>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-slate-900/12 pt-2.5 transition-colors duration-200 dark:border-white/15">
          {user?.isAdmin ? (
            <Link
              href="/admin"
              prefetch={false}
              data-testid="sidebar-admin-link"
              aria-label="Admin Panel"
              title={isExpanded ? undefined : "Admin Panel"}
              aria-current={adminActive ? "page" : undefined}
              className={cn(
                "group/item flex h-10 w-full items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/35 dark:focus-visible:ring-white/60",
                adminActive
                  ? "text-slate-950 dark:text-white"
                  : "text-slate-700 hover:bg-slate-900/8 hover:text-slate-950 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
              )}
            >
              <span className="flex h-10 w-12 shrink-0 items-center justify-center">
                <span
                  className={cn(
                    "relative z-10 flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150",
                    adminActive
                      ? "text-[var(--primary-fg)]"
                      : "text-indigo-700 dark:text-indigo-400 group-hover/item:scale-105"
                  )}
                >
                  {adminActive ? (
                    <motion.span
                      layoutId="sidebar-active-indicator"
                      transition={indicatorTransition}
                      className="absolute inset-0 -z-10 rounded-xl bg-[var(--primary)] shadow-sm"
                    />
                  ) : null}
                  <Shield
                    className="h-[19px] w-[19px] transition-transform duration-150"
                    strokeWidth={adminActive ? 2.25 : 1.9}
                    fill={adminActive ? "currentColor" : "none"}
                    fillOpacity={adminActive ? 0.16 : 0}
                  />
                </span>
              </span>
              <span
                className={cn(
                  "whitespace-nowrap pr-3.5 text-[13.5px] leading-none",
                  "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                  adminActive
                    ? "font-semibold text-slate-950 dark:text-white"
                    : "font-medium text-slate-700 group-hover/item:text-slate-950 dark:text-white/85 dark:group-hover/item:text-white",
                  isExpanded
                    ? "translate-x-0 opacity-100"
                    : "pointer-events-none -translate-x-2 opacity-0"
                )}
              >
                Admin Panel
              </span>
            </Link>
          ) : null}

          <Link
            href="/settings"
            prefetch={false}
            aria-label="Settings"
            title={isExpanded ? undefined : "Settings"}
            aria-current={settingsActive ? "page" : undefined}
            className={cn(
              "group/item flex h-10 w-full items-center rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/35 dark:focus-visible:ring-white/60",
              settingsActive
                ? "text-slate-950 dark:text-white"
                : "text-slate-700 hover:bg-slate-900/8 hover:text-slate-950 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
            )}
          >
            <span className="flex h-10 w-12 shrink-0 items-center justify-center">
              <span
                className={cn(
                  "relative z-10 flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150",
                  settingsActive
                    ? "text-[var(--primary-fg)]"
                    : cn(
                        getSectionTheme("/settings").iconClass,
                        "group-hover/item:scale-105"
                      )
                )}
              >
                {settingsActive ? (
                  <motion.span
                    layoutId="sidebar-active-indicator"
                    transition={indicatorTransition}
                    className="absolute inset-0 -z-10 rounded-xl bg-[var(--primary)] shadow-sm"
                  />
                ) : null}
                <Settings
                  className="h-[19px] w-[19px] transition-transform duration-150"
                  strokeWidth={settingsActive ? 2.25 : 1.9}
                  fill={settingsActive ? "currentColor" : "none"}
                  fillOpacity={settingsActive ? 0.16 : 0}
                />
              </span>
            </span>
            <span
              className={cn(
                "whitespace-nowrap pr-3.5 text-[13.5px] leading-none",
                "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                settingsActive
                  ? "font-semibold text-slate-950 dark:text-white"
                  : "font-medium text-slate-700 group-hover/item:text-slate-950 dark:text-white/85 dark:group-hover/item:text-white",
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
            className="group/profile flex h-11 w-full items-center rounded-2xl transition-colors duration-150 hover:bg-slate-900/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/35 dark:hover:bg-white/10 dark:focus-visible:ring-white/60"
          >
            <span className="flex h-11 w-12 shrink-0 items-center justify-center">
              <UserAvatar
                name={user?.name}
                avatar={user?.avatar}
                size="sm"
                className="ring-1 ring-slate-900/15 transition-transform duration-150 group-hover/profile:scale-105 dark:ring-white/20"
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
              <span className="truncate text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">
                {user?.name || "Demo Student"}
              </span>
              <span className="truncate text-[11px] leading-tight text-slate-600 dark:text-white/70">
                Profile &amp; account
              </span>
            </span>
          </Link>

          <button
            type="button"
            data-testid="sidebar-logout-button"
            aria-label="Log out"
            title={isExpanded ? undefined : "Log out"}
            onClick={() => {
              collapseNow();
              requestLogout();
            }}
            className="group/logout flex h-10 w-full items-center rounded-2xl text-red-600 transition-colors duration-150 hover:bg-red-500/10 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:text-rose-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-200"
          >
            <span className="flex h-10 w-12 shrink-0 items-center justify-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-150 group-hover/logout:scale-105">
                <LogOut className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
            </span>
            <span
              className={cn(
                "whitespace-nowrap pr-3.5 text-[13.5px] font-medium leading-none",
                "transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                isExpanded
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              )}
            >
              Log out
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
