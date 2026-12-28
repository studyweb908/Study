import crypto from "crypto";

export const DEFAULT_ADMIN_EMAIL = "studyweb908@gmail.com";

// Pre-computed salted scrypt hash (scrypt:<16-byte-hex-salt>:<64-byte-hex-key>)
export const DEFAULT_ADMIN_PASSWORD_HASH =
  "scrypt:8475ca71f4cbe54d0a9ce272bdd6869a:c90398af7d26919175b9a301373ff9cb0ba08bae3d6accc69ef2667b9302db5d22982eed407e69dcaa810fc9feaca6877fa7c74a39883b8a830ef29cb93da9f5";

export type AdminEnv = Record<string, string | undefined>;

function normalizeEmail(email: string | undefined | null): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function getPrimaryAdminEmail(env: AdminEnv = process.env): string {
  const configured = normalizeEmail(env.ADMIN_EMAIL);
  return configured || DEFAULT_ADMIN_EMAIL;
}

export function getAdminEmails(env: AdminEnv = process.env): string[] {
  const emails = new Set<string>();
  emails.add(getPrimaryAdminEmail(env));

  const allowlist = env.ADMIN_EMAILS;
  if (typeof allowlist === "string" && allowlist.trim()) {
    for (const entry of allowlist.split(",")) {
      const normalized = normalizeEmail(entry);
      if (normalized) {
        emails.add(normalized);
      }
    }
  }

  return Array.from(emails);
}

export function isAdminEmail(
  email: string | undefined | null,
  env: AdminEnv = process.env
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getAdminEmails(env).includes(normalized);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function verifyScryptPasswordHash(password: string, stored: string): boolean {
  if (!password || !stored || !stored.startsWith("scrypt:")) return false;
  const parts = stored.trim().split(":");
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex || !/^[0-9a-f]+$/i.test(hashHex)) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyAdminPassword(
  password: string,
  env: AdminEnv = process.env
): boolean {
  if (typeof password !== "string" || password.length === 0) {
    return false;
  }

  const envPassword = env.ADMIN_PASSWORD;
  const envHash = env.ADMIN_PASSWORD_HASH?.trim();

  if (typeof envPassword === "string" && envPassword.length > 0) {
    if (timingSafeStringEqual(password, envPassword)) {
      return true;
    }
    if (envHash && verifyScryptPasswordHash(password, envHash)) {
      return true;
    }
    return false;
  }

  if (envHash) {
    return verifyScryptPasswordHash(password, envHash);
  }

  return verifyScryptPasswordHash(password, DEFAULT_ADMIN_PASSWORD_HASH);
}
