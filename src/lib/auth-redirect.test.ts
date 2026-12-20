import test from "node:test";
import assert from "node:assert/strict";
import { safeAuthRedirect, shouldRedirectHomeToDashboard } from "./auth-redirect";

test("safeAuthRedirect falls back to /dashboard for missing or external URLs", () => {
  assert.equal(safeAuthRedirect(null), "/dashboard");
  assert.equal(safeAuthRedirect(undefined), "/dashboard");
  assert.equal(safeAuthRedirect("https://evil.example"), "/dashboard");
  assert.equal(safeAuthRedirect("//evil.example"), "/dashboard");
  assert.equal(safeAuthRedirect("/planner"), "/planner");
});

test("shouldRedirectHomeToDashboard redirects authenticated or resuming sessions directly to dashboard", () => {
  assert.equal(
    shouldRedirectHomeToDashboard({
      user: { id: "u1", email: "student@studyweb.app" },
      loading: false,
      hasToken: true,
      justLoggedOut: false,
    }),
    true
  );

  assert.equal(
    shouldRedirectHomeToDashboard({
      user: null,
      loading: true,
      hasToken: true,
      justLoggedOut: false,
    }),
    true
  );

  assert.equal(
    shouldRedirectHomeToDashboard({
      user: null,
      loading: true,
      hasToken: false,
      justLoggedOut: false,
    }),
    false
  );

  assert.equal(
    shouldRedirectHomeToDashboard({
      user: null,
      loading: false,
      hasToken: false,
      justLoggedOut: false,
    }),
    false
  );

  assert.equal(
    shouldRedirectHomeToDashboard({
      user: { id: "u1" },
      loading: false,
      hasToken: true,
      justLoggedOut: true,
    }),
    false
  );
});
