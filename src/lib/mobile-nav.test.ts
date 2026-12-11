import test from "node:test";
import assert from "node:assert/strict";
import { LayoutDashboard, FolderKanban, MessageSquare, CalendarDays, ClipboardList, Settings } from "lucide-react";
import type { NavItem } from "./navigation";
import {
  getMobileOverflowItems,
  getMobilePrimaryItems,
  isMoreRouteActive,
  isRouteActive,
} from "./mobile-nav";

const sampleNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Workspace", href: "/workspace", icon: FolderKanban },
  { label: "AI Assistant", href: "/assistant", icon: MessageSquare },
  { label: "Quizzes", href: "/quizzes", icon: ClipboardList },
  { label: "Study Planner", href: "/planner", icon: CalendarDays },
  { label: "Settings", href: "/settings", icon: Settings },
];

test("getMobilePrimaryItems returns the 4 primary tabs with concise labels", () => {
  const primary = getMobilePrimaryItems(sampleNav);
  assert.deepEqual(
    primary.map((i) => ({ href: i.href, label: i.label })),
    [
      { href: "/dashboard", label: "Home" },
      { href: "/workspace", label: "Workspace" },
      { href: "/assistant", label: "AI Chat" },
      { href: "/planner", label: "Planner" },
    ]
  );
});

test("getMobileOverflowItems returns remaining routes for the More sheet", () => {
  const overflow = getMobileOverflowItems(sampleNav);
  assert.deepEqual(
    overflow.map((i) => i.href),
    ["/quizzes", "/settings"]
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
