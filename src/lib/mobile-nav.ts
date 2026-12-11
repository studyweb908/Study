import type { NavItem } from "@/lib/navigation";

export const MOBILE_PRIMARY_ROUTES = [
  "/dashboard",
  "/workspace",
  "/assistant",
  "/planner",
] as const;

export const MOBILE_PRIMARY_LABELS: Record<string, string> = {
  "/dashboard": "Home",
  "/workspace": "Workspace",
  "/assistant": "AI Chat",
  "/planner": "Planner",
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

export function isMoreRouteActive(pathname: string, overflowItems: NavItem[]): boolean {
  return overflowItems.some((item) => isRouteActive(pathname, item.href));
}
