import test from "node:test";
import assert from "node:assert/strict";
import { safeAuthRedirect } from "./auth-redirect";
import {
  checkSlidingWindowRateLimit,
  validateContactInput,
  validateLoginInput,
  validateResetPasswordInput,
  validateSignupInput,
} from "./public-validation";

test("safeAuthRedirect defaults to /dashboard and blocks open redirects", () => {
  assert.equal(safeAuthRedirect(null), "/dashboard");
  assert.equal(safeAuthRedirect(undefined), "/dashboard");
  assert.equal(safeAuthRedirect(""), "/dashboard");
  assert.equal(safeAuthRedirect("https://evil.example"), "/dashboard");
  assert.equal(safeAuthRedirect("//evil.example"), "/dashboard");
  assert.equal(safeAuthRedirect("/workspace"), "/workspace");
  assert.equal(safeAuthRedirect("/dashboard"), "/dashboard");
});

test("validateLoginInput requires valid email and non-empty password", () => {
  const bad = validateLoginInput({ email: "not-an-email", password: "" });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);

  const ok = validateLoginInput({
    email: "student@example.edu",
    password: "secret",
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test("validateSignupInput enforces student registration rules and terms", () => {
  const bad = validateSignupInput({
    name: "A",
    email: "bad",
    password: "123",
    confirmPassword: "456",
    acceptedTerms: false,
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);
  assert.ok(bad.errors.confirmPassword);
  assert.ok(bad.errors.acceptedTerms);

  const ok = validateSignupInput({
    name: "Maya Lin",
    email: "maya@university.edu",
    password: "StrongPassword123!",
    confirmPassword: "StrongPassword123!",
    acceptedTerms: true,
  });
  assert.equal(ok.valid, true);
});

test("validateResetPasswordInput checks token and matching password", () => {
  const bad = validateResetPasswordInput({
    token: "",
    password: "short",
    confirmPassword: "mismatch",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.token);
  assert.ok(bad.errors.password);
  assert.ok(bad.errors.confirmPassword);

  const ok = validateResetPasswordInput({
    token: "signed.jwt.token",
    password: "newpassword123",
    confirmPassword: "newpassword123",
  });
  assert.equal(ok.valid, true);
});

test("validateContactInput blocks honeypot spam and validates message fields", () => {
  const spam = validateContactInput({
    name: "Bot",
    email: "bot@example.com",
    subject: "Hello",
    message: "This is a spam message over fifteen characters.",
    website: "https://spam.example",
  });
  assert.equal(spam.valid, false);
  assert.equal(spam.isSpam, true);

  const shortMsg = validateContactInput({
    name: "Alex",
    email: "alex@example.com",
    subject: "Hi",
    message: "Too short",
  });
  assert.equal(shortMsg.valid, false);
  assert.equal(shortMsg.isSpam, false);
  assert.ok(shortMsg.errors.subject);
  assert.ok(shortMsg.errors.message);

  const valid = validateContactInput({
    name: "Alex Rivera",
    email: "alex@example.com",
    subject: "Question about Workspaces",
    message: "How do I export a subject workspace to back up my notes?",
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.isSpam, false);
});

test("checkSlidingWindowRateLimit enforces request cap and resets after window", () => {
  const state = { timestamps: [] as number[] };
  assert.equal(checkSlidingWindowRateLimit(state, 1000, 60_000, 2).allowed, true);
  assert.equal(checkSlidingWindowRateLimit(state, 2000, 60_000, 2).allowed, true);
  const blocked = checkSlidingWindowRateLimit(state, 3000, 60_000, 2);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0);

  const afterWindow = checkSlidingWindowRateLimit(state, 62_000, 60_000, 2);
  assert.equal(afterWindow.allowed, true);
});
