import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ExtractionError } from "../errors";
import { parseArticleHtml } from "../web";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

describe("parseArticleHtml", () => {
  it("extracts title, canonical URL and paragraph text without scripts or navigation", () => {
    const result = parseArticleHtml(fixture("web-article.html"), "https://example.com/news/solar-storms");

    expect(result.title).toBe("Solar Storms Explained | Example Journal");
    expect(result.canonicalUrl).toBe("https://example.com/news/solar-storms");
    expect(result.text).not.toContain("THIS SHOULD NOT APPEAR");
    expect(result.text).not.toContain("Copyright notice");
    expect(result.text).not.toMatch(/[ \t]{2,}|\n{3,}/);
  });

  it("keeps paragraph breaks between blocks", () => {
    const { text } = parseArticleHtml(fixture("web-article.html"), "https://example.com/a");
    const paragraphs = text.split("\n\n");

    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[0]).toMatch(/^A solar storm is a burst/);
    expect(paragraphs[1]).toContain("magnetosphere");
  });

  it("throws a readable error when the page has too little text", () => {
    const html = "<html><head><title>Empty</title></head><body><p>Short.</p></body></html>";
    expect(() => parseArticleHtml(html, "https://example.com/")).toThrow(ExtractionError);
  });
});
