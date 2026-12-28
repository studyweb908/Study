import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD_HASH,
  getAdminEmails,
  getPrimaryAdminEmail,
  isAdminEmail,
  verifyAdminPassword,
  verifyScryptPasswordHash,
} from "./admin-auth";

function makeScryptHash(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

test("getPrimaryAdminEmail and getAdminEmails default to studyweb908@gmail.com and support allowlist", () => {
  assert.equal(getPrimaryAdminEmail({}), DEFAULT_ADMIN_EMAIL);
  assert.deepEqual(getAdminEmails({}), [DEFAULT_ADMIN_EMAIL]);

  const customEnv = {
    ADMIN_EMAIL: "  Owner@StudyWeb.app ",
    ADMIN_EMAILS: "co-admin@studyweb.app, Owner@StudyWeb.app , ops@studyweb.app ",
  };
  assert.equal(getPrimaryAdminEmail(customEnv), "owner@studyweb.app");
  assert.deepEqual(getAdminEmails(customEnv), [
    "owner@studyweb.app",
    "co-admin@studyweb.app",
    "ops@studyweb.app",
  ]);
});

test("isAdminEmail matches case-insensitively and rejects non-admin or blank emails", () => {
  const env = {
    ADMIN_EMAIL: "studyweb908@gmail.com",
    ADMIN_EMAILS: "ops@studyweb.app",
  };
  assert.equal(isAdminEmail("StudyWeb908@Gmail.COM ", env), true);
  assert.equal(isAdminEmail("OPS@studyweb.app", env), true);
  assert.equal(isAdminEmail("student@example.com", env), false);
  assert.equal(isAdminEmail("", env), false);
  assert.equal(isAdminEmail(null, env), false);
  assert.equal(isAdminEmail(undefined, env), false);
});

test("DEFAULT_ADMIN_PASSWORD_HASH is a valid salted scrypt hash", () => {
  assert.match(DEFAULT_ADMIN_PASSWORD_HASH, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(verifyAdminPassword("", {}), false);
  assert.equal(verifyAdminPassword("wrong-password", {}), false);
});

test("verifyAdminPassword validates against ADMIN_PASSWORD env override", () => {
  const env = { ADMIN_PASSWORD: "Custom-Admin-Env-Password!" };
  assert.equal(verifyAdminPassword("Custom-Admin-Env-Password!", env), true);
  assert.equal(verifyAdminPassword("wrong-password", env), false);
  assert.equal(verifyAdminPassword("", env), false);
});

test("verifyAdminPassword validates against ADMIN_PASSWORD_HASH scrypt hash", () => {
  const secret = "S3cure-Scrypt-Hash-Test";
  const hash = makeScryptHash(secret);
  const env = { ADMIN_PASSWORD_HASH: hash };

  assert.equal(verifyScryptPasswordHash(secret, hash), true);
  assert.equal(verifyAdminPassword(secret, env), true);
  assert.equal(verifyAdminPassword("S3cure-Scrypt-Hash-Test-2", env), false);
  assert.equal(verifyAdminPassword(secret, { ADMIN_PASSWORD_HASH: "malformed" }), false);
});
