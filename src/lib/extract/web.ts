import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { ExtractionError } from "./errors";
import { BROWSER_USER_AGENT, failIfNotOk, fetchCapped } from "./http";
import type { ExtractedSource } from "./types";
import { collapseWhitespace } from "./text";

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MIN_TEXT_LENGTH = 200;
const HTML_TYPES = ["text/html", "application/xhtml+xml"];
const BLOCK_SELECTOR = "p,h1,h2,h3,h4,h5,h6,li,pre,blockquote,figcaption,td,th,dt,dd";
const NON_CONTENT_SELECTOR = "script,style,noscript,template";

function isHtmlContentType(contentType: string): boolean {
  const lowered = contentType.toLowerCase();
  return HTML_TYPES.some((type) => lowered.includes(type));
}

function stripNonContent(root: Element): void {
  for (const element of Array.from(root.querySelectorAll(NON_CONTENT_SELECTOR))) {
    element.remove();
  }
}

/** Text of the innermost block elements, one paragraph per block. */
function blockParagraphs(root: Element): string[] {
  const innermost = Array.from(root.querySelectorAll(BLOCK_SELECTOR)).filter(
    (element) => element.querySelector(BLOCK_SELECTOR) === null,
  );
  const paragraphs = innermost
    .map((element) => collapseWhitespace(element.textContent ?? ""))
    .filter((paragraph) => paragraph.length > 0);
  if (paragraphs.length > 0) return paragraphs;

  return (root.textContent ?? "")
    .split(/\n+/)
    .map(collapseWhitespace)
    .filter((line) => line.length > 0);
}

function canonicalFrom(document: Document, pageUrl: string): string {
  const href = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
  if (href) {
    try {
      const resolved = new URL(href, pageUrl);
      resolved.hash = "";
      return resolved.toString();
    } catch {
      // A malformed canonical link falls back to the page URL below.
    }
  }
  const page = new URL(pageUrl);
  page.hash = "";
  return page.toString();
}

export function parseArticleHtml(
  html: string,
  pageUrl: string,
): { canonicalUrl: string; title: string | null; author: string | null; text: string } {
  const { document: readableDocument } = parseHTML(html);
  const canonicalUrl = canonicalFrom(readableDocument as unknown as Document, pageUrl);
  const article = new Readability(readableDocument as unknown as Document).parse();

  let paragraphs: string[] = [];
  if (article?.content) {
    const { document: contentDocument } = parseHTML(
      `<!doctype html><html><body>${article.content}</body></html>`,
    );
    const body = contentDocument.body as unknown as Element;
    stripNonContent(body);
    paragraphs = blockParagraphs(body);
  }

  if (paragraphs.join("\n\n").length < MIN_TEXT_LENGTH) {
    const { document: fallbackDocument } = parseHTML(html);
    const body = fallbackDocument.body as unknown as Element;
    stripNonContent(body);
    paragraphs = blockParagraphs(body);
  }

  const text = paragraphs.join("\n\n");
  if (text.length < MIN_TEXT_LENGTH) {
    throw new ExtractionError(
      "Not enough readable text was found on this page. It may need a login or rely on scripts.",
    );
  }

  const titleFromDocument = collapseWhitespace(
    readableDocument.querySelector("title")?.textContent ?? "",
  );
  return {
    canonicalUrl,
    title: article?.title?.trim() || titleFromDocument || null,
    author: article?.byline?.trim() || null,
    text,
  };
}

export async function extractWeb(inputUrl: string, pageUrl: URL): Promise<ExtractedSource> {
  const { response, body, finalUrl } = await fetchCapped(pageUrl.toString(), {
    headers: {
      "User-Agent": BROWSER_USER_AGENT,
      Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    timeoutMs: TIMEOUT_MS,
    maxBytes: MAX_BYTES,
  });
  failIfNotOk(response);

  if (!isHtmlContentType(response.headers.get("content-type") ?? "")) {
    throw new ExtractionError("This link does not point to an HTML page.");
  }

  const article = parseArticleHtml(body, finalUrl);
  return {
    kind: "web",
    url: inputUrl,
    canonicalUrl: article.canonicalUrl,
    title: article.title,
    author: article.author,
    text: article.text,
  };
}
