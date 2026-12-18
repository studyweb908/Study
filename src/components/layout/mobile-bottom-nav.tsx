"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  FilePlus2,
  FolderKanban,
  GitBranch,
  House,
  Layers,
  Plus,
  User,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  DEFAULT_MOBILE_CUSTOMIZATION,
  getActiveDockTabIndex,
  MOBILE_CUSTOMIZATION_STORAGE_KEY,
  MOBILE_CUSTOMIZATION_UPDATED_EVENT,
  normalizeMobileCustomization,
  readStoredMobileCustomization,
  resolveMobileCreateActions,
  resolveMobileDockTabs,
  type FloatingCreateActionId,
  type MobileNavCustomization,
  type MobileTabAnimationSpeed,
} from "@/lib/mobile-nav";
import { mainNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ALLOWED_ROUTES = mainNav.map((item) => item.href);

const ROUTE_ICON_OVERRIDES: Record<string, LucideIcon> = {
  "/dashboard": House,
  "/workspace": BookOpen,
  "/progress": BarChart3,
  "/settings": User,
};

const NAV_ICON_MAP = new Map<string, LucideIcon>(
  mainNav.map((item) => [
    item.href,
    ROUTE_ICON_OVERRIDES[item.href] ?? item.icon,
  ])
);

const CREATE_ACTION_ICONS: Record<FloatingCreateActionId, LucideIcon> = {
  notes: FilePlus2,
  quiz: ClipboardList,
  flashcards: Layers,
  "ai-tutor": Bot,
  workspace: FolderKanban,
  planner: CalendarDays,
  "mind-maps": GitBranch,
};

function getSpringForSpeed(speed: MobileTabAnimationSpeed) {
  if (speed === "fast") {
    return { type: "spring" as const, stiffness: 620, damping: 42, mass: 0.7 };
  }
  if (speed === "smooth") {
    return { type: "spring" as const, stiffness: 340, damping: 32, mass: 1 };
  }
  return { type: "spring" as const, stiffness: 480, damping: 36, mass: 0.85 };
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const { user } = useAuth();
  const [menuOpenPathname, setMenuOpenPathname] = useState<string | null>(null);
  const [customization, setCustomization] = useState<MobileNavCustomization>(
    DEFAULT_MOBILE_CUSTOMIZATION
  );
  const dockContainerRef = useRef<HTMLDivElement>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);

  const userMobileCustomization = user?.preferences?.mobileCustomization;

  useEffect(() => {
    const hasLocal = Boolean(
      typeof window !== "undefined" &&
        localStorage.getItem(MOBILE_CUSTOMIZATION_STORAGE_KEY)
    );
    if (!hasLocal && userMobileCustomization) {
      setCustomization(
        normalizeMobileCustomization(userMobileCustomization, ALLOWED_ROUTES)
      );
    } else {
      setCustomization(readStoredMobileCustomization(ALLOWED_ROUTES));
    }

    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<MobileNavCustomization>).detail;
      if (detail) {
        setCustomization(normalizeMobileCustomization(detail, ALLOWED_ROUTES));
      } else {
        setCustomization(readStoredMobileCustomization(ALLOWED_ROUTES));
      }
    };

    window.addEventListener(MOBILE_CUSTOMIZATION_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(
        MOBILE_CUSTOMIZATION_UPDATED_EVENT,
        handleUpdate
      );
    };
  }, [userMobileCustomization]);

  const createMenuOpen = menuOpenPathname === pathname;

  useEffect(() => {
    if (!createMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenPathname(null);
        createButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        dockContainerRef.current &&
        !dockContainerRef.current.contains(target)
      ) {
        setMenuOpenPathname(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [createMenuOpen]);

  const dockTabs = useMemo(
    () => resolveMobileDockTabs(mainNav, customization.dockRoutes),
    [customization.dockRoutes]
  );

  const createActions = useMemo(
    () => resolveMobileCreateActions(customization.createActionIds),
    [customization.createActionIds]
  );

  const activeTabIndex = getActiveDockTabIndex(pathname, dockTabs);
  const leftTabs = customization.showCreateButton
    ? dockTabs.slice(0, 2)
    : dockTabs;
  const rightTabs = customization.showCreateButton ? dockTabs.slice(2, 4) : [];

  const warmRoute = useCallback(
    (href: string) => {
      try {
        router.prefetch(href);
      } catch {
        // Ignore prefetch failures
      }
    },
    [router]
  );

  const useSlidingPill =
    customization.dockSlidingIndicator &&
    customization.tabAnimationStyle !== "none" &&
    !prefersReduced;

  const pillSpring = getSpringForSpeed(customization.tabAnimationSpeed);

  const renderTabLink = (tab: (typeof dockTabs)[number], idx: number) => {
    const active = activeTabIndex === idx;
    const Icon = NAV_ICON_MAP.get(tab.href) ?? House;
    const showLabels = customization.dockShowLabels;

    return (
      <Link
        key={`${tab.href}-${idx}`}
        href={tab.href}
        prefetch={false}
        aria-label={tab.label}
        title={tab.label}
        aria-current={active ? "page" : undefined}
        data-testid={`mobile-dock-tab-${idx}`}
        onPointerDown={() => warmRoute(tab.href)}
        onMouseEnter={() => warmRoute(tab.href)}
        onClick={() => setMenuOpenPathname(null)}
        className={cn(
          "group relative mx-auto flex min-w-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] dark:focus-visible:ring-[#c4b5fd]",
          showLabels
            ? "h-[48px] w-full max-w-[66px] flex-col gap-0.5 px-1"
            : "h-11 w-11"
        )}
      >
        {active ? (
          useSlidingPill ? (
            <motion.span
              layoutId="mobile-dock-active-indicator"
              data-testid="mobile-dock-active-indicator"
              aria-hidden="true"
              transition={pillSpring}
              className="absolute inset-1 rounded-full bg-[#7c3aed]/14 dark:bg-[#a78bfa]/20"
            />
          ) : (
            <span
              data-testid="mobile-dock-active-indicator"
              aria-hidden="true"
              className="absolute inset-1 rounded-full bg-[#7c3aed]/14 dark:bg-[#a78bfa]/20"
            />
          )
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-1 scale-90 rounded-full bg-transparent opacity-0 transition-all duration-150 group-hover:scale-95 group-hover:bg-slate-500/8 group-hover:opacity-100"
          />
        )}

        <Icon
          aria-hidden="true"
          className={cn(
            "relative z-10 shrink-0 transition-transform duration-150 ease-out motion-reduce:transform-none motion-reduce:transition-none",
            showLabels ? "h-[18px] w-[18px]" : "h-[20px] w-[20px]",
            active
              ? "-translate-y-[0.5px] text-[#7c3aed] dark:text-[#c4b5fd]"
              : "text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-slate-200"
          )}
          strokeWidth={active ? 2.2 : 1.8}
        />

        {showLabels ? (
          <span
            className={cn(
              "relative z-10 max-w-full truncate text-[9.5px] font-semibold leading-none tracking-tight",
              active
                ? "text-[#7c3aed] dark:text-[#c4b5fd]"
                : "text-slate-500 dark:text-slate-400"
            )}
          >
            {tab.label}
          </span>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={cn(
                "absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#7c3aed] transition-all duration-150 motion-reduce:transition-none dark:bg-[#c4b5fd]",
                active ? "scale-100 opacity-100" : "scale-0 opacity-0"
              )}
            />
            <span className="sr-only">{tab.label}</span>
          </>
        )}
      </Link>
    );
  };

  return (
    <div className="md:hidden">
      <AnimatePresence>
        {createMenuOpen && customization.showCreateButton ? (
          <motion.div
            key="create-menu-scrim"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.05 : 0.14 }}
            onClick={() => setMenuOpenPathname(null)}
            className="fixed inset-0 z-30 bg-slate-950/18 dark:bg-black/40"
          />
        ) : null}
      </AnimatePresence>

      <div
        ref={dockContainerRef}
        className="fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[min(86%,336px)] -translate-x-1/2"
      >
        <AnimatePresence>
          {createMenuOpen && customization.showCreateButton ? (
            <div className="pointer-events-none absolute bottom-[calc(100%+12px)] left-1/2 w-[min(86vw,296px)] -translate-x-1/2">
              <motion.div
                id="mobile-create-menu"
                data-testid="mobile-create-menu"
                role="region"
                aria-label="Quick create actions"
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: 10, scale: 0.96 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: 8, scale: 0.96 }
                }
                transition={{
                  duration: prefersReduced ? 0.06 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={cn(
                  "pointer-events-auto overflow-hidden rounded-[24px] p-2",
                  customization.dockSurfaceStyle === "solid"
                    ? "border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-[0_18px_38px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_20px_42px_-12px_rgba(0,0,0,0.65)]"
                    : "glass-floating-menu"
                )}
              >
                <div className="px-3 pb-1.5 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    Quick Create
                  </p>
                </div>
                <div className="space-y-0.5">
                  {createActions.map((action) => {
                    const ActionIcon =
                      CREATE_ACTION_ICONS[action.id] ?? FilePlus2;
                    return (
                      <Link
                        key={action.id}
                        href={action.href}
                        prefetch={false}
                        onPointerDown={() => warmRoute(action.href)}
                        onMouseEnter={() => warmRoute(action.href)}
                        onClick={() => setMenuOpenPathname(null)}
                        className="group flex min-h-[44px] items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors duration-150 hover:bg-[#7c3aed]/8 active:bg-[#7c3aed]/14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] dark:hover:bg-[#a78bfa]/12 dark:active:bg-[#a78bfa]/18 dark:focus-visible:ring-[#c4b5fd]"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed]/10 text-[#7c3aed] transition-colors group-hover:bg-[#7c3aed]/16 dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd] dark:group-hover:bg-[#a78bfa]/24">
                          <ActionIcon
                            className="h-[17px] w-[17px]"
                            strokeWidth={2}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-semibold leading-tight text-foreground">
                            {action.label}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] leading-tight text-muted">
                            {action.description}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#7c3aed] motion-reduce:transform-none dark:group-hover:text-[#c4b5fd]"
                        />
                      </Link>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          ) : null}
        </AnimatePresence>

        <LayoutGroup id="mobile-floating-dock">
          <nav
            data-testid="mobile-bottom-nav"
            data-surface-style={customization.dockSurfaceStyle}
            data-show-labels={customization.dockShowLabels ? "true" : "false"}
            data-show-create={
              customization.showCreateButton ? "true" : "false"
            }
            aria-label="Mobile navigation"
            className={cn(
              "relative grid w-full items-center rounded-full px-1.5",
              customization.dockShowLabels ? "h-[62px]" : "h-[56px]",
              customization.showCreateButton ? "grid-cols-5" : "grid-cols-4",
              customization.dockSurfaceStyle === "solid"
                ? "border border-[var(--panel-border)] bg-[var(--surface-solid)] shadow-[0_10px_26px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_30px_-8px_rgba(0,0,0,0.62)]"
                : "glass-floating-dock"
            )}
          >
            {leftTabs.map((tab, idx) => renderTabLink(tab, idx))}

            {customization.showCreateButton ? (
              <div className="flex items-center justify-center">
                <button
                  ref={createButtonRef}
                  type="button"
                  data-testid="mobile-dock-create-button"
                  aria-label={
                    createMenuOpen ? "Close create menu" : "Create study item"
                  }
                  title={createMenuOpen ? "Close" : "Create"}
                  aria-expanded={createMenuOpen}
                  aria-controls="mobile-create-menu"
                  onClick={() =>
                    setMenuOpenPathname((prev) =>
                      prev === pathname ? null : pathname
                    )
                  }
                  className="group relative flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] dark:focus-visible:ring-[#c4b5fd]"
                >
                  <span
                    className={cn(
                      "flex h-[40px] w-[40px] -translate-y-1.5 items-center justify-center rounded-full bg-gradient-to-b from-[#8b5cf6] to-[#7c3aed] text-white ring-1 ring-white/30 shadow-[0_6px_18px_-3px_rgba(124,58,237,0.52)] transition-all duration-150 ease-out motion-reduce:transform-none motion-reduce:transition-none",
                      "group-hover:brightness-105 group-active:scale-95",
                      createMenuOpen &&
                        "shadow-[0_8px_22px_-3px_rgba(124,58,237,0.65)] ring-white/45"
                    )}
                  >
                    <Plus
                      aria-hidden="true"
                      className={cn(
                        "h-5 w-5 transition-transform duration-150 ease-out motion-reduce:transition-none",
                        createMenuOpen && "rotate-45"
                      )}
                      strokeWidth={2.25}
                    />
                  </span>
                </button>
              </div>
            ) : null}

            {rightTabs.map((tab, idx) => renderTabLink(tab, idx + 2))}
          </nav>
        </LayoutGroup>
      </div>
    </div>
  );
}
