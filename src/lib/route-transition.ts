import { mainNav } from "./navigation";

const EXTRA_ROUTES = ["/settings"];

const ORDERED_ROUTES: string[] = [
  ...mainNav.map((item) => item.href),
  ...EXTRA_ROUTES.filter((href) => !mainNav.some((item) => item.href === href)),
];

export function getNavIndex(pathname: string): number {
  const clean = pathname.split("?")[0].split("#")[0] || "/";
  for (let i = 0; i < ORDERED_ROUTES.length; i++) {
    const base = ORDERED_ROUTES[i];
    if (clean === base || clean.startsWith(`${base}/`)) {
      return i;
    }
  }
  return -1;
}

export function getRouteSlideDirection(prevPath: string, nextPath: string): 1 | -1 {
  const prevIdx = getNavIndex(prevPath);
  const nextIdx = getNavIndex(nextPath);

  if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
    return nextIdx > prevIdx ? 1 : -1;
  }

  const prevClean = prevPath.split("?")[0].replace(/\/+$/, "");
  const nextClean = nextPath.split("?")[0].replace(/\/+$/, "");
  const prevDepth = prevClean.split("/").filter(Boolean).length;
  const nextDepth = nextClean.split("/").filter(Boolean).length;

  if (nextDepth !== prevDepth) {
    return nextDepth > prevDepth ? 1 : -1;
  }

  return nextClean >= prevClean ? 1 : -1;
}

export function getIndexedDirection(prevIndex: number, nextIndex: number): 1 | -1 {
  return nextIndex >= prevIndex ? 1 : -1;
}
