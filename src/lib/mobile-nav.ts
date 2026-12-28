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
  "/admin": "Admin",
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

export function getMobileBarSlideDirection(
  prevPath: string | null | undefined,
  nextPath: string,
  navItems: NavItem[],
  customRoutes?: readonly string[] | null
): 1 | -1 | null {
  if (!prevPath) return null;
  const items = getCustomizableMobileNavItems(navItems, customRoutes);
  const prevIdx = items.findIndex((item) => isRouteActive(prevPath, item.href));
  const nextIdx = items.findIndex((item) => isRouteActive(nextPath, item.href));
  if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
    return nextIdx > prevIdx ? 1 : -1;
  }
  return null;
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
  | "workspace"
  | "planner"
  | "mind-maps";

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

export const ALL_FLOATING_CREATE_ACTIONS: readonly FloatingCreateAction[] = [
  ...FLOATING_CREATE_ACTIONS,
  {
    id: "planner",
    label: "Plan Study Session",
    description: "Schedule tasks & reminders",
    href: "/planner",
  },
  {
    id: "mind-maps",
    label: "Build Mind Map",
    description: "Visualize linked concepts",
    href: "/mind-maps",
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

export const MOBILE_CUSTOMIZATION_STORAGE_KEY = "studyweb_mobile_customization";
export const MOBILE_CUSTOMIZATION_UPDATED_EVENT =
  "studyweb:mobile-customization-updated";
export const MOBILE_DOCK_SLOT_COUNT = 4;

export const DEFAULT_MOBILE_DOCK_ROUTES = [
  "/dashboard",
  "/workspace",
  "/progress",
  "/settings",
] as const;

export type MobileTabAnimationStyle = "slide" | "fade" | "none";
export type MobileTabAnimationSpeed = "fast" | "balanced" | "smooth";
export type MobileDockSurfaceStyle = "frosted" | "solid";

export type MobileNavCustomization = {
  dockRoutes: string[];
  showCreateButton: boolean;
  createActionIds: FloatingCreateActionId[];
  tabAnimationStyle: MobileTabAnimationStyle;
  tabAnimationSpeed: MobileTabAnimationSpeed;
  dockSlidingIndicator: boolean;
  dockShowLabels: boolean;
  dockSurfaceStyle: MobileDockSurfaceStyle;
};

export const DEFAULT_MOBILE_CUSTOMIZATION: MobileNavCustomization = {
  dockRoutes: [...DEFAULT_MOBILE_DOCK_ROUTES],
  showCreateButton: true,
  createActionIds: ["notes", "quiz", "flashcards", "ai-tutor", "workspace"],
  tabAnimationStyle: "slide",
  tabAnimationSpeed: "balanced",
  dockSlidingIndicator: true,
  dockShowLabels: false,
  dockSurfaceStyle: "frosted",
};

const VALID_CREATE_IDS = new Set<string>(
  ALL_FLOATING_CREATE_ACTIONS.map((action) => action.id)
);

export function normalizeMobileDockRoutes(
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
        if (result.length === MOBILE_DOCK_SLOT_COUNT) {
          return result;
        }
      }
    }
  }

  for (const fallback of DEFAULT_MOBILE_DOCK_ROUTES) {
    if (allowedSet.has(fallback) && !result.includes(fallback)) {
      result.push(fallback);
      if (result.length === MOBILE_DOCK_SLOT_COUNT) {
        return result;
      }
    }
  }

  for (const candidate of allowedRoutes) {
    if (!result.includes(candidate)) {
      result.push(candidate);
      if (result.length === MOBILE_DOCK_SLOT_COUNT) {
        return result;
      }
    }
  }

  return result;
}

export function normalizeMobileCustomization(
  raw: unknown,
  allowedRoutes: readonly string[]
): MobileNavCustomization {
  const obj =
    raw && typeof raw === "object"
      ? (raw as Partial<Record<keyof MobileNavCustomization, unknown>>)
      : {};

  const dockRoutes = normalizeMobileDockRoutes(obj.dockRoutes, allowedRoutes);

  const showCreateButton =
    typeof obj.showCreateButton === "boolean"
      ? obj.showCreateButton
      : DEFAULT_MOBILE_CUSTOMIZATION.showCreateButton;

  const rawActions = Array.isArray(obj.createActionIds)
    ? obj.createActionIds.filter(
        (id): id is FloatingCreateActionId =>
          typeof id === "string" && VALID_CREATE_IDS.has(id)
      )
    : [];
  const dedupedActions = Array.from(new Set(rawActions));
  const createActionIds =
    dedupedActions.length > 0
      ? dedupedActions
      : [...DEFAULT_MOBILE_CUSTOMIZATION.createActionIds];

  const tabAnimationStyle: MobileTabAnimationStyle =
    obj.tabAnimationStyle === "slide" ||
    obj.tabAnimationStyle === "fade" ||
    obj.tabAnimationStyle === "none"
      ? obj.tabAnimationStyle
      : DEFAULT_MOBILE_CUSTOMIZATION.tabAnimationStyle;

  const tabAnimationSpeed: MobileTabAnimationSpeed =
    obj.tabAnimationSpeed === "fast" ||
    obj.tabAnimationSpeed === "balanced" ||
    obj.tabAnimationSpeed === "smooth"
      ? obj.tabAnimationSpeed
      : DEFAULT_MOBILE_CUSTOMIZATION.tabAnimationSpeed;

  const dockSlidingIndicator =
    typeof obj.dockSlidingIndicator === "boolean"
      ? obj.dockSlidingIndicator
      : DEFAULT_MOBILE_CUSTOMIZATION.dockSlidingIndicator;

  const dockShowLabels =
    typeof obj.dockShowLabels === "boolean"
      ? obj.dockShowLabels
      : DEFAULT_MOBILE_CUSTOMIZATION.dockShowLabels;

  const dockSurfaceStyle: MobileDockSurfaceStyle =
    obj.dockSurfaceStyle === "frosted" || obj.dockSurfaceStyle === "solid"
      ? obj.dockSurfaceStyle
      : DEFAULT_MOBILE_CUSTOMIZATION.dockSurfaceStyle;

  return {
    dockRoutes,
    showCreateButton,
    createActionIds,
    tabAnimationStyle,
    tabAnimationSpeed,
    dockSlidingIndicator,
    dockShowLabels,
    dockSurfaceStyle,
  };
}

export type ResolvedMobileDockTab = {
  href: string;
  label: string;
  matchPrefixes: readonly string[];
};

const STUDY_HUB_PREFIXES = [
  "/workspace",
  "/summariser",
  "/quizzes",
  "/flashcards",
  "/planner",
  "/mind-maps",
  "/assistant",
  "/voice-tutor",
  "/groups",
] as const;

export function resolveMobileDockTabs(
  navItems: NavItem[],
  dockRoutes: readonly string[]
): ResolvedMobileDockTab[] {
  const allowed = navItems.map((item) => item.href);
  const normalized = normalizeMobileDockRoutes(dockRoutes, allowed);
  const normalizedSet = new Set(normalized);

  return normalized.map((href) => {
    const found = navItems.find((item) => item.href === href);
    const defaultLabel = MOBILE_PRIMARY_LABELS[href] ?? found?.label ?? href;

    if (href === "/workspace") {
      // Only claim other study sub-routes if they are not pinned as their own dock tab
      const prefixes = STUDY_HUB_PREFIXES.filter(
        (prefix) => prefix === "/workspace" || !normalizedSet.has(prefix)
      );
      return {
        href,
        label: normalized.every((r, idx) => r === DEFAULT_MOBILE_DOCK_ROUTES[idx])
          ? "Study"
          : defaultLabel,
        matchPrefixes: prefixes,
      };
    }

    if (href === "/progress") {
      return {
        href,
        label: defaultLabel,
        matchPrefixes: normalizedSet.has("/activity")
          ? ["/progress"]
          : ["/progress", "/activity"],
      };
    }

    return {
      href,
      label: defaultLabel,
      matchPrefixes: [href],
    };
  });
}

export function resolveMobileCreateActions(
  actionIds: readonly FloatingCreateActionId[]
): FloatingCreateAction[] {
  const map = new Map(ALL_FLOATING_CREATE_ACTIONS.map((a) => [a.id, a]));
  const resolved = actionIds
    .map((id) => map.get(id))
    .filter((a): a is FloatingCreateAction => Boolean(a));
  return resolved.length > 0 ? resolved : [...FLOATING_CREATE_ACTIONS];
}

export function getActiveDockTabIndex(
  pathname: string | null | undefined,
  tabs: readonly { href: string; matchPrefixes: readonly string[] }[]
): number {
  if (!pathname) return -1;
  // Exact/direct tab href match takes precedence over fallback hub prefixes
  const directIdx = tabs.findIndex((tab) => isRouteActive(pathname, tab.href));
  if (directIdx !== -1) return directIdx;
  return tabs.findIndex((tab) =>
    tab.matchPrefixes.some((prefix) => isRouteActive(pathname, prefix))
  );
}

export function getMobileTabSlideDirection(
  prevPath: string | null | undefined,
  nextPath: string,
  tabs: readonly { href: string; matchPrefixes: readonly string[] }[]
): 1 | -1 | null {
  if (!prevPath) return null;
  const prevIdx = getActiveDockTabIndex(prevPath, tabs);
  const nextIdx = getActiveDockTabIndex(nextPath, tabs);
  if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
    return nextIdx > prevIdx ? 1 : -1;
  }
  return null;
}

export function getTabAnimationDuration(speed: MobileTabAnimationSpeed): number {
  if (speed === "fast") return 0.14;
  if (speed === "smooth") return 0.32;
  return 0.22;
}

export function readStoredMobileCustomization(
  allowedRoutes: readonly string[]
): MobileNavCustomization {
  if (typeof window === "undefined") {
    return normalizeMobileCustomization(DEFAULT_MOBILE_CUSTOMIZATION, allowedRoutes);
  }
  try {
    const raw = localStorage.getItem(MOBILE_CUSTOMIZATION_STORAGE_KEY);
    if (raw) {
      return normalizeMobileCustomization(JSON.parse(raw), allowedRoutes);
    }
    const legacy = localStorage.getItem(MOBILE_NAV_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return normalizeMobileCustomization(
          { dockRoutes: parsed.slice(0, MOBILE_DOCK_SLOT_COUNT) },
          allowedRoutes
        );
      }
    }
  } catch {
    // Ignore storage errors
  }
  return normalizeMobileCustomization(DEFAULT_MOBILE_CUSTOMIZATION, allowedRoutes);
}

export function saveStoredMobileCustomization(
  prefs: MobileNavCustomization
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MOBILE_CUSTOMIZATION_STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(
      new CustomEvent(MOBILE_CUSTOMIZATION_UPDATED_EVENT, { detail: prefs })
    );
  } catch {
    // Ignore storage errors
  }
}

export type MobileDockBlueToneId =
  | "cobalt"
  | "sapphire"
  | "sky"
  | "cyan"
  | "royal"
  | "ocean";

export type MobileDockBlueTone = {
  id: MobileDockBlueToneId;
  name: string;
  activeIconClass: string;
  inactiveIconClass: string;
  pillClass: string;
  restPillClass: string;
  dotClass: string;
  labelActiveClass: string;
  labelInactiveClass: string;
  ringClass: string;
};

export const MOBILE_DOCK_BLUE_TONES: Record<MobileDockBlueToneId, MobileDockBlueTone> = {
  cobalt: {
    id: "cobalt",
    name: "Cobalt Blue",
    activeIconClass: "text-[#2563eb] dark:text-[#60a5fa]",
    inactiveIconClass:
      "text-[#2563eb]/90 group-hover:text-[#2563eb] dark:text-[#60a5fa]/90 dark:group-hover:text-[#60a5fa]",
    pillClass:
      "bg-[#2563eb]/20 ring-1 ring-[#2563eb]/25 dark:bg-[#60a5fa]/25 dark:ring-[#60a5fa]/30",
    restPillClass: "bg-[#2563eb]/10 dark:bg-[#60a5fa]/12",
    dotClass: "bg-[#2563eb] dark:bg-[#60a5fa]",
    labelActiveClass: "text-[#2563eb] dark:text-[#60a5fa]",
    labelInactiveClass: "text-[#2563eb]/85 dark:text-[#60a5fa]/85",
    ringClass: "focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]",
  },
  sapphire: {
    id: "sapphire",
    name: "Sapphire Blue",
    activeIconClass: "text-[#1e40af] dark:text-[#93c5fd]",
    inactiveIconClass:
      "text-[#1e40af]/90 group-hover:text-[#1e40af] dark:text-[#93c5fd]/90 dark:group-hover:text-[#93c5fd]",
    pillClass:
      "bg-[#1e40af]/20 ring-1 ring-[#1e40af]/25 dark:bg-[#93c5fd]/24 dark:ring-[#93c5fd]/30",
    restPillClass: "bg-[#1e40af]/10 dark:bg-[#93c5fd]/12",
    dotClass: "bg-[#1e40af] dark:bg-[#93c5fd]",
    labelActiveClass: "text-[#1e40af] dark:text-[#93c5fd]",
    labelInactiveClass: "text-[#1e40af]/85 dark:text-[#93c5fd]/85",
    ringClass: "focus-visible:ring-[#1e40af] dark:focus-visible:ring-[#93c5fd]",
  },
  sky: {
    id: "sky",
    name: "Sky Blue",
    activeIconClass: "text-[#0284c7] dark:text-[#38bdf8]",
    inactiveIconClass:
      "text-[#0284c7]/90 group-hover:text-[#0284c7] dark:text-[#38bdf8]/90 dark:group-hover:text-[#38bdf8]",
    pillClass:
      "bg-[#0284c7]/20 ring-1 ring-[#0284c7]/25 dark:bg-[#38bdf8]/25 dark:ring-[#38bdf8]/30",
    restPillClass: "bg-[#0284c7]/10 dark:bg-[#38bdf8]/12",
    dotClass: "bg-[#0284c7] dark:bg-[#38bdf8]",
    labelActiveClass: "text-[#0284c7] dark:text-[#38bdf8]",
    labelInactiveClass: "text-[#0284c7]/85 dark:text-[#38bdf8]/85",
    ringClass: "focus-visible:ring-[#0284c7] dark:focus-visible:ring-[#38bdf8]",
  },
  cyan: {
    id: "cyan",
    name: "Cerulean Blue",
    activeIconClass: "text-[#0891b2] dark:text-[#22d3ee]",
    inactiveIconClass:
      "text-[#0891b2]/90 group-hover:text-[#0891b2] dark:text-[#22d3ee]/90 dark:group-hover:text-[#22d3ee]",
    pillClass:
      "bg-[#0891b2]/20 ring-1 ring-[#0891b2]/25 dark:bg-[#22d3ee]/24 dark:ring-[#22d3ee]/30",
    restPillClass: "bg-[#0891b2]/10 dark:bg-[#22d3ee]/12",
    dotClass: "bg-[#0891b2] dark:bg-[#22d3ee]",
    labelActiveClass: "text-[#0891b2] dark:text-[#22d3ee]",
    labelInactiveClass: "text-[#0891b2]/85 dark:text-[#22d3ee]/85",
    ringClass: "focus-visible:ring-[#0891b2] dark:focus-visible:ring-[#22d3ee]",
  },
  royal: {
    id: "royal",
    name: "Azure Blue",
    activeIconClass: "text-[#1d4ed8] dark:text-[#60a5fa]",
    inactiveIconClass:
      "text-[#1d4ed8]/90 group-hover:text-[#1d4ed8] dark:text-[#60a5fa]/90 dark:group-hover:text-[#60a5fa]",
    pillClass:
      "bg-[#1d4ed8]/20 ring-1 ring-[#1d4ed8]/25 dark:bg-[#60a5fa]/25 dark:ring-[#60a5fa]/30",
    restPillClass: "bg-[#1d4ed8]/10 dark:bg-[#60a5fa]/12",
    dotClass: "bg-[#1d4ed8] dark:bg-[#60a5fa]",
    labelActiveClass: "text-[#1d4ed8] dark:text-[#60a5fa]",
    labelInactiveClass: "text-[#1d4ed8]/85 dark:text-[#60a5fa]/85",
    ringClass: "focus-visible:ring-[#1d4ed8] dark:focus-visible:ring-[#60a5fa]",
  },
  ocean: {
    id: "ocean",
    name: "Ocean Blue",
    activeIconClass: "text-[#0369a1] dark:text-[#7dd3fc]",
    inactiveIconClass:
      "text-[#0369a1]/90 group-hover:text-[#0369a1] dark:text-[#7dd3fc]/90 dark:group-hover:text-[#7dd3fc]",
    pillClass:
      "bg-[#0369a1]/20 ring-1 ring-[#0369a1]/25 dark:bg-[#7dd3fc]/24 dark:ring-[#7dd3fc]/30",
    restPillClass: "bg-[#0369a1]/10 dark:bg-[#7dd3fc]/12",
    dotClass: "bg-[#0369a1] dark:bg-[#7dd3fc]",
    labelActiveClass: "text-[#0369a1] dark:text-[#7dd3fc]",
    labelInactiveClass: "text-[#0369a1]/85 dark:text-[#7dd3fc]/85",
    ringClass: "focus-visible:ring-[#0369a1] dark:focus-visible:ring-[#7dd3fc]",
  },
};

const ROUTE_PREFERRED_BLUE_TONE: Record<string, MobileDockBlueToneId> = {
  "/dashboard": "cobalt",
  "/workspace": "sapphire",
  "/progress": "sky",
  "/settings": "cyan",
  "/assistant": "sky",
  "/quizzes": "royal",
  "/flashcards": "ocean",
  "/summariser": "cyan",
  "/voice-tutor": "sapphire",
  "/planner": "ocean",
  "/activity": "royal",
  "/mind-maps": "sapphire",
  "/groups": "sky",
  "/admin": "cobalt",
};

const ORDERED_BLUE_TONE_IDS: readonly MobileDockBlueToneId[] = [
  "cobalt",
  "sapphire",
  "sky",
  "cyan",
  "royal",
  "ocean",
];

/**
 * Resolves a distinct shade of blue for every tab in the mobile bottom dock
 * so the dock uses a cohesive blue palette while each tab remains visually distinct.
 */
export function resolveMobileDockTabBlueTones(
  tabs: readonly { href: string }[]
): MobileDockBlueTone[] {
  const used = new Set<MobileDockBlueToneId>();
  return tabs.map((tab, index) => {
    const preferred =
      ROUTE_PREFERRED_BLUE_TONE[tab.href] ??
      ORDERED_BLUE_TONE_IDS[index % ORDERED_BLUE_TONE_IDS.length];
    if (!used.has(preferred)) {
      used.add(preferred);
      return MOBILE_DOCK_BLUE_TONES[preferred];
    }
    const fallback =
      ORDERED_BLUE_TONE_IDS.find((id) => !used.has(id)) ??
      ORDERED_BLUE_TONE_IDS[index % ORDERED_BLUE_TONE_IDS.length];
    used.add(fallback);
    return MOBILE_DOCK_BLUE_TONES[fallback];
  });
}
