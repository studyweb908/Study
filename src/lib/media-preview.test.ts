import test from "node:test";
import assert from "node:assert/strict";
import { classifyMaterialPreview } from "./media-preview";

test("classifyMaterialPreview detects YouTube links with embed and thumbnail URLs", () => {
  const info = classifyMaterialPreview({
    id: "n1",
    title: "Calculus Video",
    fileType: "Link",
    fileUrl: "https://www.youtube.com/watch?v=aircAruvnKk",
    tags: ["Video", "YouTube"],
  });
  assert.equal(info.kind, "youtube");
  assert.equal(info.youtubeVideoId, "aircAruvnKk");
  assert.equal(info.youtubeEmbedUrl, "https://www.youtube.com/embed/aircAruvnKk");
  assert.ok(info.youtubeThumbnailUrl?.includes("aircAruvnKk"));
  assert.equal(info.canRenderVisualPreview, true);
});

test("classifyMaterialPreview classifies uploaded image, video, audio, and pdf sources", () => {
  const img = classifyMaterialPreview({
    fileType: "Image",
    fileUrl: "data:image/png;base64,iVBORw0KGgo=",
    tags: ["Image"],
  });
  assert.equal(img.kind, "image");
  assert.equal(img.canRenderVisualPreview, true);

  const vid = classifyMaterialPreview({
    fileType: "Video",
    fileUrl: "/api/workspaces/w1/notes/n2/media?token=abc",
    posterUrl: "data:image/jpeg;base64,/9j/4AAQ",
    tags: ["Video"],
  });
  assert.equal(vid.kind, "video");
  assert.equal(vid.mediaSrc, "/api/workspaces/w1/notes/n2/media?token=abc");
  assert.equal(vid.posterUrl, "data:image/jpeg;base64,/9j/4AAQ");
  assert.equal(vid.canRenderVisualPreview, true);

  const aud = classifyMaterialPreview({
    fileType: "Audio",
    fileUrl: "data:audio/mpeg;base64,SUQz",
    tags: ["Audio"],
  });
  assert.equal(aud.kind, "audio");
  assert.equal(aud.canRenderVisualPreview, true);

  const pdf = classifyMaterialPreview({
    fileType: "PDF",
    fileUrl: "/api/workspaces/w1/notes/n4/media?token=xyz",
    tags: ["PDF"],
  });
  assert.equal(pdf.kind, "pdf");
  assert.equal(pdf.canRenderVisualPreview, true);
});

test("classifyMaterialPreview treats placeholder # URLs cleanly without broken media srcs", () => {
  const fallback = classifyMaterialPreview({
    fileType: "PDF",
    fileUrl: "#",
    tags: ["PDF"],
  });
  assert.equal(fallback.kind, "pdf");
  assert.equal(fallback.mediaSrc, null);
  assert.equal(fallback.canRenderVisualPreview, false);
});
