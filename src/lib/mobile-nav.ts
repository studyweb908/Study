import type { NavItem } from "@/lib/navigation";

export const MOBILE_NAV_STORAGE_KEY = "studyweb_mobile_nav_routes";
export const MOBILE_NAV_UPDATED_EVENT = "studyweb:mobile-nav-updated";
export const MOBILE_NAV_SLOT_COUNT = 5;

export const MOBILE_PRIMARY_ROUTES = [
  "/dashboard",
  "/workspace",
  "/assistant",
  "/planner",
] as const;

export const DEFAULT_MOBILE_NAV_ROUTES = [
  "/dashboard",
  "/workspace",
  "/assistant",
  "/planner",
  "/settings",
] as const;

export const MOBILE_PRIMARY_LABELS: Record<string, string> = {
  "/dashboard": "Home",
  "/workspace": "Workspace",
  "/assistant": "Chat",
  "/summariser": "Summarise",
  "/quizzes": "Quizzes",
  "/flashcards": "Flashcards",
  "/planner": "Planner",
  "/progress": "Progress",
  "/activity": "Activity",
  "/mind-maps": "Mind Maps",
  "/groups": "Groups",
  "/voice-tutor": "Voice",
  "/settings": "Profile",
};

export function isRouteActive(pathname: string, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getMobilePrimaryItems(navItems: NavItem[]): NavItem[] {
  return MOBILE_PRIMARY_ROUTES.map((href) => {
    const found = navItems.find((item) => item.href === href);
    if (!found) return null;
    return {
      ...found,
      label: MOBILE_PRIMARY_LABELS[href] ?? found.label,
    };
  }).filter((item): item is NavItem => item !== null);
}

export function getMobileOverflowItems(navItems: NavItem[]): NavItem[] {
  const primarySet = new Set<string>(MOBILE_PRIMARY_ROUTES);
  return navItems.filter((item) => !primarySet.has(item.href));
}

export function isMoreRouteActive(
  pathname: string,
  overflowItems: NavItem[]
): boolean {
  return overflowItems.some((item) => isRouteActive(pathname, item.href));
}

/**
 * Validates and normalizes a user's customized bottom navigation bar routes.
 * Ensures every route exists in `allowedRoutes`, deduplicates entries, and
 * fills missing slots from `DEFAULT_MOBILE_NAV_ROUTES` up to 5 slots.
 */
export function normalizeMobileNavRoutes(
  routes: unknown,
  allowedRoutes: readonly string[]
): string[] {
  const allowedSet = new Set(allowedRoutes);
  const result: string[] = [];

  if (Array.isArray(routes)) {
    for (const entry of routes) {
      if (
        typeof entry === "string" &&
        allowedSet.has(entry) &&
        !result.includes(entry)
      ) {
        result.push(entry);
        if (result.length === MOBILE_NAV_SLOT_COUNT) {
          return result;
        }
      }
    }
  }

  for (const fallback of DEFAULT_MOBILE_NAV_ROUTES) {
    if (allowedSet.has(fallback) && !result.includes(fallback)) {
      result.push(fallback);
      if (result.length === MOBILE_NAV_SLOT_COUNT) {
        return result;
      }
    }
  }

  for (const candidate of allowedRoutes) {
    if (!result.includes(candidate)) {
      result.push(candidate);
      if (result.length === MOBILE_NAV_SLOT_COUNT) {
        return result;
      }
    }
  }

  return result;
}

/**
 * Replaces the route at `slotIndex` with `nextHref`.
 * If `nextHref` is already assigned to another slot, cleanly swaps the two slots
 * so users never hit dead/blocked options while customizing their bottom bar.
 */
export function swapOrSetMobileNavSlot(
  current: readonly string[],
  slotIndex: number,
  nextHref: string
): string[] {
  if (slotIndex < 0 || slotIndex >= current.length) return [...current];
  const next = [...current];
  const existingIndex = next.indexOf(nextHref);
  if (existingIndex === slotIndex) return next;
  if (existingIndex !== -1) {
    const prevValue = next[slotIndex];
    next[slotIndex] = nextHref;
    next[existingIndex] = prevValue;
    return next;
  }
  next[slotIndex] = nextHref;
  return next;
}

/**
 * Moves a bottom navigation slot from `fromIndex` to `toIndex`.
 */
export function moveMobileNavSlot(
  current: readonly string[],
  fromIndex: number,
  toIndex: number
): string[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= current.length ||
    toIndex >= current.length ||
    fromIndex === toIndex
  ) {
    return [...current];
  }
  const next = [...current];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Resolves customized bottom bar routes into renderable NavItems with concise mobile labels.
 */
export function getCustomizableMobileNavItems(
  navItems: NavItem[],
  customRoutes?: readonly string[] | null
): NavItem[] {
  const allowed = navItems.map((item) => item.href);
  const normalized = normalizeMobileNavRoutes(customRoutes, allowed);
  return normalized
    .map((href) => {
      const found = navItems.find((item) => item.href === href);
      if (!found) return null;
      return {
        ...found,
        label: MOBILE_PRIMARY_LABELS[href] ?? found.label,
      };
    })
    .filter((item): item is NavItem => item !== null);
}

export function readStoredMobileNavRoutes(
  allowedRoutes: readonly string[]
): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(MOBILE_NAV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return normalizeMobileNavRoutes(parsed, allowedRoutes);
  } catch {
    return null;
  }
}

export function saveStoredMobileNavRoutes(routes: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MOBILE_NAV_STORAGE_KEY, JSON.stringify(routes));
    window.dispatchEvent(
      new CustomEvent(MOBILE_NAV_UPDATED_EVENT, { detail: [...routes] })
    );
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export type FloatingDockTabId = "home" | "study" | "progress" | "profile";

export type FloatingDockTab = {
  id: FloatingDockTabId;
  label: string;
  href: string;
  matchPrefixes: readonly string[];
};

export const FLOATING_DOCK_TABS: readonly FloatingDockTab[] = [
  {
    id: "home",
    label: "Home",
    href: "/dashboard",
    matchPrefixes: ["/dashboard"],
  },
  {
    id: "study",
    label: "Study",
    href: "/workspace",
    matchPrefixes: [
      "/workspace",
      "/summariser",
      "/quizzes",
      "/flashcards",
      "/planner",
      "/mind-maps",
      "/assistant",
      "/voice-tutor",
      "/groups",
    ],
  },
  {
    id: "progress",
    label: "Progress",
    href: "/progress",
    matchPrefixes: ["/progress", "/activity"],
  },
  {
    id: "profile",
    label: "Profile",
    href: "/settings",
    matchPrefixes: ["/settings"],
  },
] as const;

export type FloatingCreateActionId =
  | "notes"
  | "quiz"
  | "flashcards"
  | "ai-tutor"
  | "workspace";

export type FloatingCreateAction = {
  id: FloatingCreateActionId;
  label: string;
  description: string;
  href: string;
};

export const FLOATING_CREATE_ACTIONS: readonly FloatingCreateAction[] = [
  {
    id: "notes",
    label: "Create Notes",
    description: "Upload files or paste notes",
    href: "/summariser",
  },
  {
    id: "quiz",
    label: "Generate Quiz",
    description: "Practice from your material",
    href: "/quizzes",
  },
  {
    id: "flashcards",
    label: "Create Flashcards",
    description: "Build active recall decks",
    href: "/flashcards",
  },
  {
    id: "ai-tutor",
    label: "Open AI Tutor",
    description: "Ask questions & revise",
    href: "/assistant",
  },
  {
    id: "workspace",
    label: "Open Workspace",
    description: "Subject hubs & study files",
    href: "/workspace",
  },
] as const;

export function getActiveFloatingDockTab(
  pathname: string | null | undefined
): FloatingDockTabId | null {
  if (!pathname) return null;
  for (const tab of FLOATING_DOCK_TABS) {
    if (tab.matchPrefixes.some((prefix) => isRouteActive(pathname, prefix))) {
      return tab.id;
    }
  }
  return null;
}

