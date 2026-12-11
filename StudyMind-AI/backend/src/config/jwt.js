import crypto from "crypto";

const fallbackSecret = crypto.randomBytes(32).toString("hex");

export function getJwtSecret() {
  return process.env.JWT_SECRET?.trim() || fallbackSecret;
}
