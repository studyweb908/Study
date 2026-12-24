import test from "node:test";
import assert from "node:assert/strict";
import {
  LayoutDashboard,
  FolderKanban,
  MessageSquare,
  CalendarDays,
  ClipboardList,
  Layers,
  GitBranch,
  Settings,
} from "lucide-react";
import { mainNav, type NavItem } from "./navigation";
import {
  DEFAULT_MOBILE_CUSTOMIZATION,
  DEFAULT_MOBILE_DOCK_ROUTES,
  DEFAULT_MOBILE_NAV_ROUTES,
  FLOATING_CREATE_ACTIONS,
  FLOATING_DOCK_TABS,
  getActiveDockTabIndex,
  getActiveFloatingDockTab,
  getCustomizableMobileNavItems,
  getMobileBarSlideDirection,
  getMobileOverflowItems,
  getMobilePrimaryItems,
  getMobileTabSlideDirection,
  getTabAnimationDuration,
  isMoreRouteActive,
  isRouteActive,
  moveMobileNavSlot,
  normalizeMobileCustomization,
  normalizeMobileDockRoutes,
  normalizeMobileNavRoutes,
  resolveMobileCreateActions,
  resolveMobileDockTabBlueTones,
  resolveMobileDockTabs,
  swapOrSetMobileNavSlot,
} from "./mobile-nav";

const sampleNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Workspace", href: "/workspace", icon: FolderKanban },
  { label: "Mind Maps", href: "/mind-maps", icon: GitBranch },
  { label: "AI Assistant", href: "/assistant", icon: MessageSquare },
  { label: "Quizzes", href: "/quizzes", icon: ClipboardList },
  { label: "Flashcards", href: "/flashcards", icon: Layers },
  { label: "Study Planner", href: "/planner", icon: CalendarDays },
  { label: "Settings", href: "/settings", icon: Settings },
];

const allowedRoutes = sampleNav.map((i) => i.href);

test("getMobilePrimaryItems returns the 4 primary tabs with concise labels", () => {
  const primary = getMobilePrimaryItems(sampleNav);
  assert.deepEqual(
    primary.map((i) => ({ href: i.href, label: i.label })),
    [
      { href: "/dashboard", label: "Home" },
      { href: "/workspace", label: "Workspace" },
      { href: "/assistant", label: "Chat" },
      { href: "/planner", label: "Planner" },
    ]
  );
});

test("getMobileOverflowItems returns remaining routes for the More sheet", () => {
  const overflow = getMobileOverflowItems(sampleNav);
  assert.deepEqual(
    overflow.map((i) => i.href),
    ["/mind-maps", "/quizzes", "/flashcards", "/settings"]
  );
});

test("isRouteActive and isMoreRouteActive handle nested sub-routes accurately", () => {
  const overflow = getMobileOverflowItems(sampleNav);
  assert.equal(isRouteActive("/planner/week", "/planner"), true);
  assert.equal(isRouteActive("/dashboard", "/planner"), false);
  assert.equal(isMoreRouteActive("/quizzes/quiz-123", overflow), true);
  assert.equal(isMoreRouteActive("/settings", overflow), true);
  assert.equal(isMoreRouteActive("/planner/week", overflow), false);
});

test("normalizeMobileNavRoutes falls back to default 5 routes and deduplicates invalid entries", () => {
  assert.deepEqual(
    normalizeMobileNavRoutes(undefined, allowedRoutes),
    [...DEFAULT_MOBILE_NAV_ROUTES]
  );

  assert.deepEqual(
    normalizeMobileNavRoutes(
      ["/quizzes", "/quizzes", "/nonexistent", "/flashcards"],
      allowedRoutes
    ),
    ["/quizzes", "/flashcards", "/dashboard", "/workspace", "/assistant"]
  );
});

test("swapOrSetMobileNavSlot replaces unassigned route or swaps existing route cleanly", () => {
  const initial = [...DEFAULT_MOBILE_NAV_ROUTES];

  const replaced = swapOrSetMobileNavSlot(initial, 3, "/quizzes");
  assert.deepEqual(replaced, [
    "/dashboard",
    "/workspace",
    "/assistant",
    "/quizzes",
    "/settings",
  ]);

  const swapped = swapOrSetMobileNavSlot(replaced, 0, "/quizzes");
  assert.deepEqual(swapped, [
    "/quizzes",
    "/workspace",
    "/assistant",
    "/dashboard",
    "/settings",
  ]);
});

test("moveMobileNavSlot reorders slots cleanly and ignores out-of-bounds moves", () => {
  const initial = [...DEFAULT_MOBILE_NAV_ROUTES];
  const moved = moveMobileNavSlot(initial, 4, 2);
  assert.deepEqual(moved, [
    "/dashboard",
    "/workspace",
    "/settings",
    "/assistant",
    "/planner",
  ]);

  assert.deepEqual(moveMobileNavSlot(initial, 0, -1), initial);
});

test("getCustomizableMobileNavItems resolves 5 customized items with concise labels", () => {
  const items = getCustomizableMobileNavItems(sampleNav, [
    "/dashboard",
    "/mind-maps",
    "/quizzes",
    "/flashcards",
    "/settings",
  ]);
  assert.deepEqual(
    items.map((i) => ({ href: i.href, label: i.label })),
    [
      { href: "/dashboard", label: "Home" },
      { href: "/mind-maps", label: "Mind Maps" },
      { href: "/quizzes", label: "Quizzes" },
      { href: "/flashcards", label: "Flashcards" },
      { href: "/settings", label: "Profile" },
    ]
  );
});

test("FLOATING_DOCK_TABS and FLOATING_CREATE_ACTIONS expose real StudyWeb routes", () => {
  assert.deepEqual(
    FLOATING_DOCK_TABS.map((t) => ({ id: t.id, href: t.href })),
    [
      { id: "home", href: "/dashboard" },
      { id: "study", href: "/workspace" },
      { id: "progress", href: "/progress" },
      { id: "profile", href: "/settings" },
    ]
  );

  assert.deepEqual(
    FLOATING_CREATE_ACTIONS.map((a) => ({ label: a.label, href: a.href })),
    [
      { label: "Create Notes", href: "/summariser" },
      { label: "Generate Quiz", href: "/quizzes" },
      { label: "Create Flashcards", href: "/flashcards" },
      { label: "Open AI Tutor", href: "/assistant" },
      { label: "Open Workspace", href: "/workspace" },
    ]
  );
});

test("getActiveFloatingDockTab maps StudyWeb routes and nested sub-routes accurately", () => {
  assert.equal(getActiveFloatingDockTab("/dashboard"), "home");
  assert.equal(getActiveFloatingDockTab("/workspace"), "study");
  assert.equal(getActiveFloatingDockTab("/workspace/ws-123"), "study");
  assert.equal(getActiveFloatingDockTab("/quizzes/q-1"), "study");
  assert.equal(getActiveFloatingDockTab("/flashcards"), "study");
  assert.equal(getActiveFloatingDockTab("/assistant"), "study");
  assert.equal(getActiveFloatingDockTab("/summariser"), "study");
  assert.equal(getActiveFloatingDockTab("/progress"), "progress");
  assert.equal(getActiveFloatingDockTab("/progress/weak-topics"), "progress");
  assert.equal(getActiveFloatingDockTab("/activity"), "progress");
  assert.equal(getActiveFloatingDockTab("/settings"), "profile");
  assert.equal(getActiveFloatingDockTab("/login"), null);
  assert.equal(getActiveFloatingDockTab(null), null);
});

const fullDockNav: NavItem[] = [
  ...sampleNav,
  { label: "Progress", href: "/progress", icon: ClipboardList },
];
const fullDockAllowed = fullDockNav.map((i) => i.href);

test("normalizeMobileDockRoutes enforces 4 valid unique routes", () => {
  assert.deepEqual(
    normalizeMobileDockRoutes(undefined, fullDockAllowed),
    [...DEFAULT_MOBILE_DOCK_ROUTES]
  );

  assert.deepEqual(
    normalizeMobileDockRoutes(
      ["/quizzes", "/quizzes", "/bad-route", "/flashcards"],
      fullDockAllowed
    ),
    ["/quizzes", "/flashcards", "/dashboard", "/workspace"]
  );
});

test("normalizeMobileCustomization sanitizes invalid values and preserves valid preferences", () => {
  const fallback = normalizeMobileCustomization(null, fullDockAllowed);
  assert.deepEqual(fallback, DEFAULT_MOBILE_CUSTOMIZATION);

  const custom = normalizeMobileCustomization(
    {
      dockRoutes: ["/dashboard", "/quizzes", "/progress", "/settings"],
      showCreateButton: false,
      createActionIds: ["planner", "unknown", "notes", "planner"],
      tabAnimationStyle: "fade",
      tabAnimationSpeed: "fast",
      dockSlidingIndicator: false,
      dockShowLabels: true,
      dockSurfaceStyle: "solid",
    },
    fullDockAllowed
  );

  assert.deepEqual(custom, {
    dockRoutes: ["/dashboard", "/quizzes", "/progress", "/settings"],
    showCreateButton: false,
    createActionIds: ["planner", "notes"],
    tabAnimationStyle: "fade",
    tabAnimationSpeed: "fast",
    dockSlidingIndicator: false,
    dockShowLabels: true,
    dockSurfaceStyle: "solid",
  });
});

test("resolveMobileDockTabs respects pinned sub-routes vs study hub fallback", () => {
  const tabs = resolveMobileDockTabs(fullDockNav, [
    "/dashboard",
    "/workspace",
    "/quizzes",
    "/settings",
  ]);
  assert.equal(tabs[1]?.label, "Workspace");
  assert.equal(getActiveDockTabIndex("/quizzes/q-1", tabs), 2);
  assert.equal(getActiveDockTabIndex("/flashcards", tabs), 1);

  assert.equal(getMobileTabSlideDirection("/dashboard", "/quizzes", tabs), 1);
  assert.equal(getMobileTabSlideDirection("/settings", "/workspace", tabs), -1);
  assert.equal(getMobileTabSlideDirection("/dashboard", "/dashboard", tabs), null);
});

test("resolveMobileCreateActions and getTabAnimationDuration return expected results", () => {
  const actions = resolveMobileCreateActions(["mind-maps", "planner"]);
  assert.deepEqual(
    actions.map((a) => a.id),
    ["mind-maps", "planner"]
  );

  assert.equal(getTabAnimationDuration("fast"), 0.14);
  assert.equal(getTabAnimationDuration("balanced"), 0.22);
  assert.equal(getTabAnimationDuration("smooth"), 0.32);
});

test("mainNav places Dashboard, Workspace, AI Assistant, Quizzes, Flashcards, Summariser, Mind Maps, and Voice Tutor in the upper section", () => {
  assert.deepEqual(
    mainNav.map((item) => item.href),
    [
      "/dashboard",
      "/workspace",
      "/assistant",
      "/quizzes",
      "/flashcards",
      "/summariser",
      "/mind-maps",
      "/voice-tutor",
      "/planner",
      "/progress",
      "/activity",
      "/groups",
      "/settings",
    ]
  );
});

test("resolveMobileDockTabBlueTones assigns a unique pure-blue shade to every tab", () => {
  const defaultTabs = resolveMobileDockTabs(mainNav, [...DEFAULT_MOBILE_DOCK_ROUTES]);
  const tones = resolveMobileDockTabBlueTones(defaultTabs);

  assert.equal(tones.length, 4);
  assert.deepEqual(
    tones.map((tone) => tone.id),
    ["cobalt", "sapphire", "sky", "cyan"]
  );
  assert.equal(new Set(tones.map((tone) => tone.activeIconClass)).size, 4);
  assert.equal(new Set(tones.map((tone) => tone.pillClass)).size, 4);
  assert.equal(new Set(tones.map((tone) => tone.restPillClass)).size, 4);

  for (const tone of tones) {
    assert.ok(!tone.pillClass.includes("#7c3aed"));
    assert.ok(!tone.pillClass.includes("#8b5cf6"));
    assert.ok(!tone.pillClass.includes("#4338ca"));
  }
});

test("getMobileBarSlideDirection computes slide direction from classic 5-tab bar order", () => {
  const routes = [
    "/dashboard",
    "/workspace",
    "/assistant",
    "/planner",
    "/settings",
  ];
  assert.equal(getMobileBarSlideDirection("/dashboard", "/planner", sampleNav, routes), 1);
  assert.equal(getMobileBarSlideDirection("/planner", "/workspace", sampleNav, routes), -1);
  assert.equal(getMobileBarSlideDirection("/assistant", "/assistant", sampleNav, routes), null);
});

