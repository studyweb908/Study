import test from "node:test";
import assert from "node:assert/strict";
import {
  convertArticleHtmlToMarkdown,
  extractReadableArticleFromHtml,
  formatNotebookWebSource,
  formatNotebookYouTubeSource,
} from "./notebook-source";

test("extractReadableArticleFromHtml strips navigation noise and extracts clean Markdown article + metadata", () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <title>Photosynthesis Explained | BioLab</title>
        <meta property="og:site_name" content="BioLab Academy" />
        <meta name="author" content="Dr. Maya Lin" />
        <meta property="article:published_time" content="2026-03-10" />
      </head>
      <body>
        <nav><a href="/">Home</a><a href="/pricing">Pricing</a><a href="/login">Sign in</a></nav>
        <article>
          <h1>Photosynthesis Explained</h1>
          <p>Photosynthesis is the process by which plants, algae, and certain bacteria convert light energy into chemical energy stored in glucose.</p>
          <h2>Light-Dependent Reactions</h2>
          <p>Inside the thylakoid membranes, chlorophyll absorbs photons and splits water molecules, releasing oxygen and generating ATP and NADPH.</p>
          <ul>
            <li>Photosystem II absorbs 680 nm light.</li>
            <li>Photosystem I reduces NADP+ to NADPH.</li>
          </ul>
          <h2>The Calvin Cycle</h2>
          <p>In the stroma, RuBisCO fixes carbon dioxide into 3-phosphoglycerate, which is reduced into G3P sugars using ATP and NADPH.</p>
        </article>
        <footer>Copyright 2026 BioLab. Cookie preferences.</footer>
      </body>
    </html>
  `;

  const extracted = extractReadableArticleFromHtml(html, "https://biolab.example.com/photosynthesis");
  assert.equal(extracted.title, "Photosynthesis Explained | BioLab");
  assert.equal(extracted.siteName, "BioLab Academy");
  assert.equal(extracted.byline, "Dr. Maya Lin");
  assert.equal(extracted.publishedTime, "2026-03-10");
  assert.equal(extracted.isLikelySpaShell, false);
  assert.match(extracted.contentText, /Light-Dependent Reactions/);
  assert.match(extracted.contentText, /Photosystem II absorbs 680 nm light/);
  assert.doesNotMatch(extracted.contentText, /Cookie preferences/);
  assert.doesNotMatch(extracted.contentText, /Pricing/);
});

test("extractReadableArticleFromHtml flags JS-only SPA shells cleanly", () => {
  const spaHtml = `
    <html>
      <head><title>App</title></head>
      <body>
        <div id="__next"></div>
        <noscript>Please enable JavaScript to view this page.</noscript>
      </body>
    </html>
  `;
  const extracted = extractReadableArticleFromHtml(spaHtml, "https://spa.example.com/doc");
  assert.equal(extracted.isLikelySpaShell, true);
});

test("convertArticleHtmlToMarkdown formats headings and list items cleanly", () => {
  const md = convertArticleHtmlToMarkdown(
    "<h2>Core Law</h2><p>Energy is conserved.</p><ul><li>First law</li><li>Second law</li></ul>"
  );
  assert.match(md, /^## Core Law/m);
  assert.match(md, /^- First law/m);
  assert.match(md, /^- Second law/m);
});

test("formatNotebookYouTubeSource and formatNotebookWebSource assemble NotebookLM-style sections", () => {
  const ytDoc = formatNotebookYouTubeSource({
    canonicalUrl: "https://www.youtube.com/watch?v=aircAruvnKk",
    originalTitle: "But what is a neural network?",
    author: "3Blue1Brown",
    lengthSeconds: 1153,
    chapters: ["[0:00] Intro", "[5:30] Layers"],
    sourceGuide: "### Overview\nExplains multilayer perceptrons visually.",
    timestampedTranscript: "[00:00] This is a 3. It's sloppily written.",
  });
  assert.match(ytDoc, /Duration: 19:13/);
  assert.match(ytDoc, /## Source Guide/);
  assert.match(ytDoc, /## Video Chapters/);
  assert.match(ytDoc, /## Full Timestamped Transcript/);
  assert.match(ytDoc, /\[00:00\] This is a 3\./);

  const webDoc = formatNotebookWebSource({
    finalUrl: "https://example.com/article",
    title: "Neural Networks Intro",
    siteName: "Example Docs",
    byline: "Jane Doe",
    sourceGuide: "### Overview\nKey concepts.",
    extractedContent: "# Neural Networks Intro\n\nFull article content here.",
  });
  assert.match(webDoc, /Publisher \/ Site: Example Docs/);
  assert.match(webDoc, /Author: Jane Doe/);
  assert.match(webDoc, /## Source Guide/);
  assert.match(webDoc, /## Full Extracted Source Content/);
});
