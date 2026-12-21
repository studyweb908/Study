import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { formatTranscriptTimestamp } from "@/lib/material-analysis";

export type ExtractedWebArticle = {
  title: string;
  byline?: string;
  siteName?: string;
  publishedTime?: string;
  excerpt?: string;
  contentText: string;
  isLikelySpaShell: boolean;
};

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

/**
 * Converts clean HTML (e.g. Readability article output) into readable structured Markdown/text
 * with headings, lists, blockquotes, and paragraph spacing intact.
 */
export function convertArticleHtmlToMarkdown(articleHtml: string): string {
  if (!articleHtml) return "";

  const normalized = articleHtml
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n")
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
    .replace(/<h[4-6]\b[^>]*>([\s\S]*?)<\/h[4-6]>/gi, "\n\n#### $1\n\n")
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n\n> $1\n\n")
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, "\n\n```\n$1\n```\n\n")
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<\/(?:p|div|section|article|tr|ul|ol|dl|dt|dd|figcaption)>/gi, "\n\n")
    .replace(/<(?:td|th)\b[^>]*>/gi, " | ")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeBasicEntities(normalized);

  const lines = decoded
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .reduce<string[]>((acc, line) => {
      if (!line) {
        if (acc.length > 0 && acc[acc.length - 1] !== "") {
          acc.push("");
        }
        return acc;
      }
      acc.push(line);
      return acc;
    }, []);

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function readMetaContent(doc: Document, selectors: string[]): string | undefined {
  for (const selector of selectors) {
    const el = doc.querySelector(selector);
    const val = el?.getAttribute("content")?.trim();
    if (val) return val;
  }
  return undefined;
}

function extractJsonLdMetadata(doc: Document): {
  headline?: string;
  author?: string;
  datePublished?: string;
  description?: string;
} {
  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  for (const script of scripts) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown> | Array<Record<string, unknown>>;
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { "@graph"?: unknown })["@graph"])
          ? ((parsed as { "@graph": Array<Record<string, unknown>> })["@graph"])
          : [parsed];

      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const headline =
          typeof item.headline === "string"
            ? item.headline.trim()
            : typeof item.name === "string"
              ? item.name.trim()
              : undefined;
        let author: string | undefined;
        if (typeof item.author === "string") {
          author = item.author.trim();
        } else if (Array.isArray(item.author) && item.author[0] && typeof item.author[0] === "object") {
          const first = item.author[0] as { name?: unknown };
          if (typeof first.name === "string") author = first.name.trim();
        } else if (item.author && typeof item.author === "object") {
          const obj = item.author as { name?: unknown };
          if (typeof obj.name === "string") author = obj.name.trim();
        }
        const datePublished =
          typeof item.datePublished === "string" ? item.datePublished.trim() : undefined;
        const description =
          typeof item.description === "string" ? item.description.trim() : undefined;

        if (headline || author || datePublished || description) {
          return { headline, author, datePublished, description };
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return {};
}

function detectSpaOrBotShell(rawHtml: string, extractedLength: number): boolean {
  if (extractedLength >= 220) return false;
  const lower = rawHtml.toLowerCase();
  const markers = [
    'id="__next"',
    'id="root"',
    'id="app"',
    "enable javascript",
    "javascript is required",
    "just a moment...",
    "checking your browser",
    "cf-browser-verification",
    "attention required! | cloudflare",
    "please turn javascript on",
  ];
  return markers.some((m) => lower.includes(m)) || extractedLength < 120;
}

/**
 * Extracts clean NotebookLM-style article text and metadata from raw HTML using LinkeDOM + Mozilla Readability.
 */
export function extractReadableArticleFromHtml(html: string, pageUrl: string): ExtractedWebArticle {
  const { document } = parseHTML(html);

  // Set document URI when supported so Readability resolves relative links cleanly
  try {
    Object.defineProperty(document, "baseURI", { value: pageUrl, configurable: true });
  } catch {
    // Non-fatal if read-only in runtime
  }

  const jsonLd = extractJsonLdMetadata(document as unknown as Document);
  const ogTitle = readMetaContent(document as unknown as Document, [
    'meta[property="og:title"]',
    'meta[name="twitter:title"]',
  ]);
  const siteName = readMetaContent(document as unknown as Document, [
    'meta[property="og:site_name"]',
    'meta[name="application-name"]',
  ]);
  const metaAuthor = readMetaContent(document as unknown as Document, [
    'meta[name="author"]',
    'meta[property="article:author"]',
  ]);
  const publishedTime =
    readMetaContent(document as unknown as Document, [
      'meta[property="article:published_time"]',
      'meta[name="publishdate"]',
      'meta[name="date"]',
    ]) || jsonLd.datePublished;
  const metaDescription =
    readMetaContent(document as unknown as Document, [
      'meta[property="og:description"]',
      'meta[name="description"]',
    ]) || jsonLd.description;

  const clonedDoc = document.cloneNode(true) as unknown as Document;
  const reader = new Readability(clonedDoc);
  const article = reader.parse();

  let contentText = "";
  if (article?.content) {
    contentText = convertArticleHtmlToMarkdown(article.content);
  }
  if (contentText.length < 100 && article?.textContent) {
    contentText = article.textContent.replace(/\s+/g, " ").trim();
  }

  // Fallback to semantic <main>/<article>/<body> text if Readability found nothing
  if (contentText.length < 100) {
    const doc = document as unknown as Document;
    for (const bad of Array.from(doc.querySelectorAll("script, style, noscript, svg, nav, footer"))) {
      bad.remove();
    }
    const container = doc.querySelector("article") || doc.querySelector("main") || doc.body;
    const fallbackHtml = container?.innerHTML || "";
    const fallbackMd = convertArticleHtmlToMarkdown(fallbackHtml);
    if (fallbackMd.length > contentText.length) {
      contentText = fallbackMd;
    }
  }

  const docTitle = (document as unknown as Document).querySelector("title")?.textContent?.trim();
  const title = (
    article?.title?.trim() ||
    ogTitle ||
    jsonLd.headline ||
    docTitle ||
    new URL(pageUrl).hostname
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

  const byline = article?.byline?.trim() || metaAuthor || jsonLd.author;
  const excerpt = article?.excerpt?.trim() || metaDescription;

  return {
    title,
    byline: byline || undefined,
    siteName: article?.siteName?.trim() || siteName || undefined,
    publishedTime: publishedTime || undefined,
    excerpt: excerpt || undefined,
    contentText: contentText.slice(0, 45_000),
    isLikelySpaShell: detectSpaOrBotShell(html, contentText.length),
  };
}

export function formatNotebookYouTubeSource(params: {
  canonicalUrl: string;
  originalTitle?: string;
  author?: string;
  lengthSeconds?: number;
  chapters?: string[];
  sourceGuide: string;
  shortDescription?: string;
  timestampedTranscript?: string;
}): string {
  const headerLines = [
    `Source Type: YouTube Video`,
    `Source URL: ${params.canonicalUrl}`,
    params.originalTitle ? `Original Video Title: ${params.originalTitle}` : "",
    params.author ? `Channel: ${params.author}` : "",
    params.lengthSeconds ? `Duration: ${formatTranscriptTimestamp(params.lengthSeconds)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const sections: string[] = [headerLines];

  if (params.sourceGuide.trim()) {
    sections.push(`## Source Guide\n\n${params.sourceGuide.trim()}`);
  }

  if (params.chapters && params.chapters.length > 0) {
    sections.push(`## Video Chapters\n\n${params.chapters.join("\n")}`);
  }

  if (params.timestampedTranscript?.trim()) {
    sections.push(
      `## Full Timestamped Transcript\n\n${params.timestampedTranscript.trim().slice(0, 45_000)}`
    );
  } else if (params.shortDescription?.trim()) {
    sections.push(`## Video Description\n\n${params.shortDescription.trim().slice(0, 4000)}`);
  }

  return sections.join("\n\n---\n\n");
}

export function formatNotebookWebSource(params: {
  finalUrl: string;
  title: string;
  siteName?: string;
  byline?: string;
  publishedTime?: string;
  sourceGuide?: string;
  visualAnalysis?: string;
  extractedContent?: string;
}): string {
  const headerLines = [
    `Source Type: Web Source`,
    `Source URL: ${params.finalUrl}`,
    params.siteName ? `Publisher / Site: ${params.siteName}` : "",
    params.byline ? `Author: ${params.byline}` : "",
    params.publishedTime ? `Published: ${params.publishedTime}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const sections: string[] = [headerLines];

  if (params.sourceGuide?.trim()) {
    sections.push(`## Source Guide\n\n${params.sourceGuide.trim()}`);
  }

  if (params.visualAnalysis?.trim()) {
    sections.push(`## Visual / Diagram Analysis\n\n${params.visualAnalysis.trim()}`);
  }

  if (params.extractedContent?.trim()) {
    sections.push(
      `## Full Extracted Source Content\n\n${params.extractedContent.trim().slice(0, 45_000)}`
    );
  }

  return sections.join("\n\n---\n\n");
}
