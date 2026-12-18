import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyRemoteMedia,
  inferImageMimeType,
  validateSafePublicUrl,
} from "./url-safety";

test("validateSafePublicUrl accepts valid public https and http URLs", () => {
  const ok1 = validateSafePublicUrl("https://upload.wikimedia.org/wikipedia/commons/diagram.png");
  assert.equal(ok1.ok, true);

  const ok2 = validateSafePublicUrl("http://example.com/physics/solar-cell.pdf");
  assert.equal(ok2.ok, true);
});

test("validateSafePublicUrl blocks localhost, private IPs, metadata, and non-http schemes", () => {
  const blocked = [
    "http://127.0.0.1:3000/api/auth/me",
    "http://localhost:3000/secret",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://10.0.0.5/internal",
    "http://192.168.1.10/router",
    "http://172.16.0.1/admin",
    "http://[::1]:3000/",
    "http://[fe80::1]/",
    "http://2130706433/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "https://user:pass@example.com/file.png",
  ];

  for (const url of blocked) {
    const res = validateSafePublicUrl(url);
    assert.equal(res.ok, false, `Expected ${url} to be blocked`);
  }
});

test("inferImageMimeType normalizes headers and falls back to filename extensions", () => {
  assert.equal(inferImageMimeType("image/jpg; charset=utf-8", "x"), "image/jpeg");
  assert.equal(inferImageMimeType("image/webp", "pic.png"), "image/webp");
  assert.equal(inferImageMimeType("application/octet-stream", "https://cdn.site/chart.jpeg?v=2"), "image/jpeg");
  assert.equal(inferImageMimeType("", "notes.webp"), "image/webp");
  assert.equal(inferImageMimeType("", "diagram.png"), "image/png");
});

test("classifyRemoteMedia distinguishes images, videos, PDFs, HTML pages, and plain text", () => {
  assert.equal(classifyRemoteMedia("image/png", "/media/12345"), "image");
  assert.equal(classifyRemoteMedia("application/octet-stream", "https://cdn.ex/pic.jpg?w=800"), "image");
  assert.equal(classifyRemoteMedia("video/mp4", "/lesson.mp4"), "video");
  assert.equal(classifyRemoteMedia("application/octet-stream", "https://cdn.ex/lecture.webm?t=1"), "video");
  assert.equal(classifyRemoteMedia("application/pdf; charset=binary", "/download"), "pdf");
  assert.equal(classifyRemoteMedia("text/html; charset=utf-8", "/article"), "html");
  assert.equal(classifyRemoteMedia("text/plain", "/notes"), "text");
  assert.equal(classifyRemoteMedia("application/zip", "/archive.zip"), "binary");
});
