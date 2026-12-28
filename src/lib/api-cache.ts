export type ApiCacheDomain =
  | "auth"
  | "progress"
  | "study-queue"
  | "planner"
  | "notes"
  | "quizzes"
  | "flashcards"
  | "mind-maps"
  | "groups"
  | "workspaces"
  | "summaries"
  | "billing";

/**
 * Resolves which GET cache domains a mutating API path belongs to so we never wipe
 * unrelated client caches (for example, background study-time sync pings should only
 * clear auth/progress caches, leaving groups, quizzes, and workspaces warm).
 */
export function resolveAffectedCacheDomains(path: string): Set<ApiCacheDomain> | "all" {
  const clean = path.split("?")[0] || "/";

  if (
    clean.startsWith("/auth/login") ||
    clean.startsWith("/auth/register") ||
    clean.startsWith("/auth/google") ||
    clean.startsWith("/auth/demo") ||
    clean === "/auth/me"
  ) {
    if (clean === "/auth/me") {
      return new Set<ApiCacheDomain>(["auth", "progress"]);
    }
    return "all";
  }
  if (clean.startsWith("/auth/")) {
    return new Set<ApiCacheDomain>(["auth", "progress"]);
  }

  if (clean.startsWith("/progress/study-time") || clean.startsWith("/progress")) {
    return new Set<ApiCacheDomain>(["auth", "progress"]);
  }

  if (clean.startsWith("/notifications")) {
    return new Set<ApiCacheDomain>(["auth"]);
  }

  if (clean.startsWith("/billing")) {
    return new Set<ApiCacheDomain>(["auth", "billing"]);
  }

  if (clean.startsWith("/planner")) {
    return new Set<ApiCacheDomain>(["planner", "progress", "study-queue"]);
  }

  if (clean.startsWith("/notes")) {
    return new Set<ApiCacheDomain>(["notes", "progress", "workspaces"]);
  }

  if (clean.startsWith("/quizzes")) {
    return new Set<ApiCacheDomain>(["quizzes", "progress", "study-queue", "workspaces"]);
  }

  if (clean.startsWith("/flashcards")) {
    return new Set<ApiCacheDomain>(["flashcards", "progress", "study-queue", "workspaces"]);
  }

  if (clean.startsWith("/mind-maps")) {
    return new Set<ApiCacheDomain>(["mind-maps", "progress", "workspaces"]);
  }

  if (clean.startsWith("/summaries")) {
    return new Set<ApiCacheDomain>(["summaries", "workspaces"]);
  }

  if (clean.startsWith("/groups")) {
    return new Set<ApiCacheDomain>(["groups", "progress"]);
  }

  if (clean.startsWith("/workspaces")) {
    return new Set<ApiCacheDomain>([
      "workspaces",
      "notes",
      "summaries",
      "quizzes",
      "flashcards",
      "mind-maps",
      "planner",
      "progress",
      "study-queue",
      "billing",
      "auth",
    ]);
  }

  if (clean.startsWith("/ai/")) {
    return new Set<ApiCacheDomain>([
      "quizzes",
      "flashcards",
      "mind-maps",
      "summaries",
      "workspaces",
      "progress",
      "study-queue",
      "auth",
      "billing",
    ]);
  }

  return "all";
}

export function getCachePathDomain(getPath: string): ApiCacheDomain | null {
  const clean = getPath.split("?")[0] || "/";
  if (clean === "/auth/me") return "auth";
  if (clean === "/progress") return "progress";
  if (clean === "/study-queue") return "study-queue";
  if (clean.startsWith("/planner")) return "planner";
  if (clean.startsWith("/notes")) return "notes";
  if (clean.startsWith("/quizzes")) return "quizzes";
  if (clean.startsWith("/flashcards")) return "flashcards";
  if (clean.startsWith("/mind-maps")) return "mind-maps";
  if (clean.startsWith("/groups")) return "groups";
  if (clean.startsWith("/workspaces")) return "workspaces";
  if (clean.startsWith("/summaries")) return "summaries";
  if (clean.startsWith("/billing")) return "billing";
  return null;
}

/**
 * Determines whether a stored cacheKey (`${token}::${path}`) should be evicted
 * when mutating `mutationPath`.
 */
export function shouldInvalidateCacheKey(
  cacheKey: string,
  mutationPath: string
): boolean {
  const domains = resolveAffectedCacheDomains(mutationPath);
  if (domains === "all") return true;

  const sepIdx = cacheKey.indexOf("::");
  const cachedPath = sepIdx >= 0 ? cacheKey.slice(sepIdx + 2) : cacheKey;
  const cachedDomain = getCachePathDomain(cachedPath);
  if (!cachedDomain) return true;

  if (domains.has(cachedDomain)) {
    // When mutating a specific group sub-resource or workspace, still invalidate
    // the group/list endpoints because counts and metadata depend on it.
    return true;
  }
  return false;
}
