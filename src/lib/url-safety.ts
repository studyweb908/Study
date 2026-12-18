export type UrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

export type RemoteMediaKind = "image" | "video" | "pdf" | "html" | "text" | "binary";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog",
  "metadata",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

function isPrivateIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = nums;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host.includes(":")) return false;
  if (host === "::" || host === "::1") return true;
  if (host.startsWith("fc") || host.startsWith("fd")) return true; // unique local fc00::/7
  if (host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb")) {
    return true; // link-local fe80::/10
  }
  if (host.startsWith("::ffff:")) {
    const mapped = host.slice("::ffff:".length);
    if (isPrivateIpv4(mapped)) return true;
    // Also block hex-encoded IPv4 mapped addresses like ::ffff:7f00:1
    if (/^[0-9a-f]+:[0-9a-f]+$/i.test(mapped)) return true;
  }
  return false;
}

/**
 * Validates that a user-submitted URL is a public http:// or https:// URL
 * and does not target localhost, private RFC1918 networks, link-local, or cloud metadata endpoints.
 */
export function validateSafePublicUrl(raw: string): UrlValidationResult {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    return { ok: false, reason: "Please enter a valid http:// or https:// link." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Please enter a valid http:// or https:// link." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "Only http:// and https:// URLs are supported." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URLs with embedded credentials are not allowed." };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) {
    return { ok: false, reason: "URL must include a valid domain name." };
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateIpv4(host) ||
    isPrivateIpv6(host)
  ) {
    return {
      ok: false,
      reason: "Private, local, or internal network links cannot be fetched for security reasons.",
    };
  }

  // Reject decimal/hex integer IP obfuscations (e.g. http://2130706433 or http://0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return {
      ok: false,
      reason: "Numeric IP shortcuts are not allowed. Please use a standard public web address.",
    };
  }

  return { ok: true, url: parsed };
}

/**
 * Normalizes or infers a clean image MIME type from a header value and/or filename/URL.
 */
export function inferImageMimeType(contentType?: string, fileNameOrUrl?: string): string {
  const clean = (contentType || "").split(";")[0].trim().toLowerCase();
  if (clean.startsWith("image/")) {
    if (clean === "image/jpg") return "image/jpeg";
    return clean;
  }
  const target = (fileNameOrUrl || "").split("?")[0].split("#")[0].toLowerCase();
  if (target.endsWith(".jpg") || target.endsWith(".jpeg")) return "image/jpeg";
  if (target.endsWith(".webp")) return "image/webp";
  if (target.endsWith(".gif")) return "image/gif";
  if (target.endsWith(".bmp")) return "image/bmp";
  if (target.endsWith(".avif")) return "image/avif";
  if (target.endsWith(".svg")) return "image/svg+xml";
  return "image/png";
}

/**
 * Classifies a remote HTTP response into image, video, pdf, html, text, or binary
 * using Content-Type first and falling back to URL path extensions.
 */
export function classifyRemoteMedia(contentType: string, urlPath: string): RemoteMediaKind {
  const mime = (contentType || "").split(";")[0].trim().toLowerCase();
  const cleanPath = (urlPath || "").split("?")[0].split("#")[0].toLowerCase();

  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "pdf";
  if (mime === "text/html" || mime === "application/xhtml+xml") return "html";
  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml"
  ) {
    return "text";
  }

  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(cleanPath)) return "image";
  if (/\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(cleanPath)) return "video";
  if (/\.pdf$/i.test(cleanPath)) return "pdf";
  if (/\.(txt|md|csv|json)$/i.test(cleanPath)) return "text";
  if (/\.(html?|php|asp|aspx)$/i.test(cleanPath)) return "html";

  return "binary";
}
