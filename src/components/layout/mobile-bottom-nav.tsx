"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  Bot,
  ChevronRight,
  ClipboardList,
  FilePlus2,
  FolderKanban,
  House,
  Layers,
  Plus,
  User,
  type LucideIcon,
} from "lucide-react";
import {
  FLOATING_CREATE_ACTIONS,
  FLOATING_DOCK_TABS,
  getActiveFloatingDockTab,
  type FloatingCreateActionId,
  type FloatingDockTabId,
} from "@/lib/mobile-nav";
import { cn } from "@/lib/utils";

const TAB_ICONS: Record<FloatingDockTabId, LucideIcon> = {
  home: House,
  study: BookOpen,
  progress: BarChart3,
  profile: User,
};

const CREATE_ACTION_ICONS: Record<FloatingCreateActionId, LucideIcon> = {
  notes: FilePlus2,
  quiz: ClipboardList,
  flashcards: Layers,
  "ai-tutor": Bot,
  workspace: FolderKanban,
};

export function MobileBottomNav() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const [menuOpenPathname, setMenuOpenPathname] = useState<string | null>(null);
  const dockContainerRef = useRef<HTMLDivElement>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);

  const createMenuOpen = menuOpenPathname === pathname;
  const activeTab = getActiveFloatingDockTab(pathname);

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

  const leftTabs = FLOATING_DOCK_TABS.slice(0, 2);
  const rightTabs = FLOATING_DOCK_TABS.slice(2, 4);

  const renderTabLink = (tab: (typeof FLOATING_DOCK_TABS)[number]) => {
    const active = activeTab === tab.id;
    const Icon = TAB_ICONS[tab.id];

    return (
      <Link
        key={tab.id}
        href={tab.href}
        aria-label={tab.label}
        title={tab.label}
        aria-current={active ? "page" : undefined}
        onClick={() => setMenuOpenPathname(null)}
        className="group relative mx-auto flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] dark:focus-visible:ring-[#c4b5fd]"
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-1 rounded-full transition-all duration-200 ease-out motion-reduce:transition-none",
            active
              ? "scale-100 bg-[#7c3aed]/12 opacity-100 dark:bg-[#a78bfa]/18"
              : "scale-75 bg-transparent opacity-0 group-hover:scale-95 group-hover:bg-slate-500/8 group-hover:opacity-100"
          )}
        />
        <Icon
          aria-hidden="true"
          className={cn(
            "relative z-10 h-[20px] w-[20px] transition-all duration-200 ease-out motion-reduce:transform-none motion-reduce:transition-none",
            active
              ? "-translate-y-[1px] text-[#7c3aed] dark:text-[#c4b5fd]"
              : "text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-slate-200"
          )}
          strokeWidth={active ? 2.2 : 1.8}
        />
        <span
          aria-hidden="true"
          className={cn(
            "absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#7c3aed] transition-all duration-200 motion-reduce:transition-none dark:bg-[#c4b5fd]",
            active ? "scale-100 opacity-100" : "scale-0 opacity-0"
          )}
        />
        <span className="sr-only">{tab.label}</span>
      </Link>
    );
  };

  return (
    <div className="md:hidden">
      <AnimatePresence>
        {createMenuOpen ? (
          <motion.div
            key="create-menu-scrim"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.05 : 0.16 }}
            onClick={() => setMenuOpenPathname(null)}
            className="fixed inset-0 z-30 bg-slate-950/15 backdrop-blur-[1px] dark:bg-black/35"
          />
        ) : null}
      </AnimatePresence>

      <div
        ref={dockContainerRef}
        className="fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[min(82%,320px)] -translate-x-1/2"
      >
        <AnimatePresence>
          {createMenuOpen ? (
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
                  duration: prefersReduced ? 0.06 : 0.18,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="glass-floating-menu pointer-events-auto overflow-hidden rounded-[24px] p-2"
              >
                <div className="px-3 pb-1.5 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    Quick Create
                  </p>
                </div>
                <div className="space-y-0.5">
                  {FLOATING_CREATE_ACTIONS.map((action) => {
                    const ActionIcon = CREATE_ACTION_ICONS[action.id];
                    return (
                      <Link
                        key={action.id}
                        href={action.href}
                        onClick={() => setMenuOpenPathname(null)}
                        className="group flex min-h-[44px] items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors duration-150 hover:bg-[#7c3aed]/8 active:bg-[#7c3aed]/14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] dark:hover:bg-[#a78bfa]/12 dark:active:bg-[#a78bfa]/18 dark:focus-visible:ring-[#c4b5fd]"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed]/10 text-[#7c3aed] transition-colors group-hover:bg-[#7c3aed]/16 dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd] dark:group-hover:bg-[#a78bfa]/24">
                          <ActionIcon className="h-[17px] w-[17px]" strokeWidth={2} />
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

        <nav
          data-testid="mobile-bottom-nav"
          aria-label="Mobile navigation"
          className="glass-floating-dock relative grid h-[56px] w-full grid-cols-5 items-center rounded-full px-1.5"
        >
          {leftTabs.map(renderTabLink)}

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
                  "flex h-[40px] w-[40px] -translate-y-1.5 items-center justify-center rounded-full bg-gradient-to-b from-[#8b5cf6] to-[#7c3aed] text-white ring-1 ring-white/30 shadow-[0_6px_18px_-3px_rgba(124,58,237,0.52)] transition-all duration-200 ease-out motion-reduce:transform-none motion-reduce:transition-none",
                  "group-hover:brightness-105 group-active:scale-95",
                  createMenuOpen &&
                    "shadow-[0_8px_22px_-3px_rgba(124,58,237,0.65)] ring-white/45"
                )}
              >
                <Plus
                  aria-hidden="true"
                  className={cn(
                    "h-5 w-5 transition-transform duration-200 ease-out motion-reduce:transition-none",
                    createMenuOpen && "rotate-45"
                  )}
                  strokeWidth={2.25}
                />
              </span>
            </button>
          </div>

          {rightTabs.map(renderTabLink)}
        </nav>
      </div>
    </div>
  );
}
