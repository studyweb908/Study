import test from "node:test";
import assert from "node:assert/strict";
import {
  buildVideoKeyframeTimestamps,
  detectUploadedMediaKind,
  inferVideoMimeType,
  isPdfTextReadable,
  looksLikeAiRefusal,
  parseYouTubePlayerPayload,
  parseYouTubeTranscriptPayload,
  parseYouTubeUrl,
  sanitizeGeneratedMaterialTitle,
} from "./material-analysis";

test("parseYouTubeUrl supports watch, short links, shorts, live, and embed URLs", () => {
  const watch = parseYouTubeUrl("https://www.youtube.com/watch?v=aircAruvnKk&t=42s");
  assert.equal(watch?.videoId, "aircAruvnKk");
  assert.equal(watch?.canonicalUrl, "https://www.youtube.com/watch?v=aircAruvnKk");

  const shortLink = parseYouTubeUrl("https://youtu.be/aircAruvnKk?si=abc");
  assert.equal(shortLink?.videoId, "aircAruvnKk");

  const shorts = parseYouTubeUrl("https://youtube.com/shorts/dQw4w9WgXcQ");
  assert.equal(shorts?.videoId, "dQw4w9WgXcQ");

  const live = parseYouTubeUrl("https://www.youtube.com/live/jfKfPfyJRdk");
  assert.equal(live?.videoId, "jfKfPfyJRdk");

  const embed = parseYouTubeUrl("https://www.youtube-nocookie.com/embed/aircAruvnKk");
  assert.equal(embed?.videoId, "aircAruvnKk");

  assert.equal(parseYouTubeUrl("https://example.com/watch?v=aircAruvnKk"), null);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/watch?v=invalid"), null);
});

test("parseYouTubePlayerPayload extracts metadata and caption tracks cleanly", () => {
  const sampleHtml = `
    <html><script>
    var ytInitialPlayerResponse = {"videoDetails":{"title":"Neural Networks {Chapter 1}","author":"3Blue1Brown","lengthSeconds":"1153","shortDescription":"Intro to deep learning & gradients.","keywords":["ml","nn"]},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=aircAruvnKk&lang=en","languageCode":"en","name":{"simpleText":"English"}}]}}};
    </script></html>
  `;
  const parsed = parseYouTubePlayerPayload(sampleHtml);
  assert.equal(parsed?.title, "Neural Networks {Chapter 1}");
  assert.equal(parsed?.author, "3Blue1Brown");
  assert.equal(parsed?.lengthSeconds, 1153);
  assert.equal(parsed?.captionTracks.length, 1);
  assert.equal(parsed?.captionTracks[0].languageCode, "en");
});

test("parseYouTubeTranscriptPayload handles both XML and JSON3 formats", () => {
  const xml = `<transcript><text start="0.0" dur="2.1">Hello &amp; welcome to calculus.</text><text start="2.2">Today we study derivatives.</text></transcript>`;
  assert.equal(
    parseYouTubeTranscriptPayload(xml),
    "Hello & welcome to calculus. Today we study derivatives."
  );

  const json3 = JSON.stringify({
    events: [
      { segs: [{ utf8: "First step " }, { utf8: "is integration." }] },
      { segs: [{ utf8: "\n" }] },
    ],
  });
  assert.equal(parseYouTubeTranscriptPayload(json3), "First step is integration.");
});

test("detectUploadedMediaKind and inferVideoMimeType classify video and image inputs accurately", () => {
  assert.equal(detectUploadedMediaKind("video/mp4", "lecture.mp4"), "video");
  assert.equal(detectUploadedMediaKind("application/octet-stream", "demo.mov"), "video");
  assert.equal(detectUploadedMediaKind("image/webp", "diagram.webp"), "image");
  assert.equal(detectUploadedMediaKind("application/pdf", "notes.pdf"), "pdf");
  assert.equal(detectUploadedMediaKind("text/markdown", "readme.md"), "text");
  assert.equal(inferVideoMimeType("", "clip.webm"), "video/webm");
  assert.equal(inferVideoMimeType("video/mp4; codecs=avc1", "clip"), "video/mp4");
});

test("isPdfTextReadable rejects PDF font/operator noise and accepts real prose", () => {
  assert.equal(
    isPdfTextReadable("Helvetica Times-Roman FlateDecode endobj endstream TrueType"),
    false
  );
  assert.equal(
    isPdfTextReadable(
      "Cellular respiration converts glucose and oxygen into ATP molecules through glycolysis, the Krebs cycle, and oxidative phosphorylation."
    ),
    true
  );
});

test("looksLikeAiRefusal catches canned image/video refusal strings", () => {
  assert.equal(
    looksLikeAiRefusal(
      "I am unable to analyze the direct image directly, but I can help with the description based on your request. Please provide the image or its content for further assistance."
    ),
    true
  );
  assert.equal(
    looksLikeAiRefusal(
      "Photosynthesis converts light energy into ATP and NADPH within chloroplast thylakoid membranes."
    ),
    false
  );
});

test("sanitizeGeneratedMaterialTitle strips noise, quotes, and extensions", () => {
  assert.equal(
    sanitizeGeneratedMaterialTitle('Title: "Photosynthesis Light Reactions.png"', "IMG_9981.png"),
    "Photosynthesis Light Reactions"
  );
  assert.equal(sanitizeGeneratedMaterialTitle("Image", "cellular_respiration.jpg"), "cellular respiration");
});

test("buildVideoKeyframeTimestamps spans short and longer videos cleanly", () => {
  assert.deepEqual(buildVideoKeyframeTimestamps(0.8, 6), [0.2]);
  assert.equal(buildVideoKeyframeTimestamps(60, 5).length, 5);
});
