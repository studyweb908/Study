const DEFAULT_ORIGINS = ["http://localhost:3000"];

/**
 * Parse comma-separated CLIENT_URL origins, stripping trailing slashes.
 */
export function parseAllowedOrigins() {
  const raw = process.env.CLIENT_URL;
  if (!raw || !raw.trim()) {
    return DEFAULT_ORIGINS;
  }
  const origins = raw
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return origins.length > 0 ? origins : DEFAULT_ORIGINS;
}

/**
 * Return the primary frontend origin for invite links and HTTP referrers.
 */
export function getPrimaryClientUrl() {
  return parseAllowedOrigins()[0];
}

/**
 * Check whether an incoming request Origin matches the configured allowlist.
 */
export function corsOriginDelegate(origin, callback) {
  if (!origin) {
    return callback(null, true);
  }
  const normalized = origin.replace(/\/+$/, "");
  return callback(null, parseAllowedOrigins().includes(normalized));
}
