import test from "node:test";
import assert from "node:assert/strict";
import {
  getCachePathDomain,
  resolveAffectedCacheDomains,
  shouldInvalidateCacheKey,
} from "./api-cache";

test("study-time sync only invalidates auth and progress caches", () => {
  const domains = resolveAffectedCacheDomains("/progress/study-time");
  assert.ok(domains instanceof Set);
  assert.equal(domains.has("auth"), true);
  assert.equal(domains.has("progress"), true);
  assert.equal(domains.has("groups"), false);
  assert.equal(domains.has("quizzes"), false);
  assert.equal(domains.has("workspaces"), false);

  assert.equal(shouldInvalidateCacheKey("tok::/auth/me", "/progress/study-time"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/progress", "/progress/study-time"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/groups", "/progress/study-time"), false);
  assert.equal(shouldInvalidateCacheKey("tok::/groups/g1", "/progress/study-time"), false);
  assert.equal(shouldInvalidateCacheKey("tok::/quizzes", "/progress/study-time"), false);
  assert.equal(shouldInvalidateCacheKey("tok::/workspaces", "/progress/study-time"), false);
});

test("group mutations invalidate groups and progress without flushing quizzes or notes", () => {
  assert.equal(shouldInvalidateCacheKey("tok::/groups", "/groups/abc/messages"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/groups/abc", "/groups/abc/session"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/progress", "/groups/abc/challenges/c1/submit"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/quizzes", "/groups/abc/messages"), false);
  assert.equal(shouldInvalidateCacheKey("tok::/workspaces", "/groups/abc/tasks"), false);
});

test("auth sign-in/demo clears all caches while profile updates stay scoped", () => {
  assert.equal(resolveAffectedCacheDomains("/auth/demo"), "all");
  assert.equal(shouldInvalidateCacheKey("tok::/groups", "/auth/demo"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/groups", "/auth/me"), false);
  assert.equal(shouldInvalidateCacheKey("tok::/auth/me", "/auth/me"), true);
});

test("getCachePathDomain classifies query-stringed workspace paths", () => {
  assert.equal(getCachePathDomain("/workspaces?archived=active"), "workspaces");
  assert.equal(getCachePathDomain("/groups/group-123"), "groups");
  assert.equal(getCachePathDomain("/study-queue"), "study-queue");
});

test("workspace AI and lecture mutations invalidate billing, auth, and summaries caches", () => {
  for (const path of [
    "/workspaces/ws-1/lectures/process",
    "/workspaces/ws-1/study-pack",
  ]) {
    const domains = resolveAffectedCacheDomains(path);
    assert.ok(domains instanceof Set);
    assert.equal(domains.has("billing"), true);
    assert.equal(domains.has("auth"), true);
    assert.equal(domains.has("summaries"), true);
    assert.equal(domains.has("workspaces"), true);
    assert.equal(domains.has("quizzes"), true);
    assert.equal(shouldInvalidateCacheKey("tok::/billing/status", path), true);
    assert.equal(shouldInvalidateCacheKey("tok::/auth/me", path), true);
    assert.equal(shouldInvalidateCacheKey("tok::/summaries", path), true);
    assert.equal(shouldInvalidateCacheKey("tok::/groups", path), false);
  }
});

test("billing mutations invalidate billing and auth caches without clearing study content", () => {
  assert.equal(shouldInvalidateCacheKey("tok::/billing/status", "/billing/demo-tier"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/auth/me", "/billing/demo-tier"), true);
  assert.equal(shouldInvalidateCacheKey("tok::/workspaces", "/billing/demo-tier"), false);
});

