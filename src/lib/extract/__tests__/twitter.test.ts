import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ExtractionError } from "../errors";
import { mapFxTwitterResponse } from "../twitter";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const requested = { handle: "jack", tweetId: "20" };
const inputUrl = "https://x.com/jack/status/20";

describe("mapFxTwitterResponse", () => {
  it("maps a plain tweet from a saved fxtwitter response", () => {
    const source = mapFxTwitterResponse(fixture("fxtwitter-status-20.json"), requested, inputUrl);

    expect(source).toEqual({
      kind: "twitter",
      url: inputUrl,
      canonicalUrl: "https://x.com/jack/status/20",
      title: "just setting up my twttr",
      author: "@jack",
      text: "Tweet by jack (@jack):\njust setting up my twttr",
    });
  });

  it("adds quoted tweets and media URLs as plain lines", () => {
    const data = {
      code: 200,
      status: {
        text: "Look at this",
        author: { name: "Ada", screen_name: "ada" },
        media: { photos: [{ url: "https://pbs.example/a.jpg" }], videos: [] },
        quote: {
          text: "Original thought that goes on for a while",
          author: { name: null, screen_name: "grace" },
          media: { all: [{ url: "https://video.example/b.mp4" }, { url: "https://video.example/b.mp4" }] },
        },
      },
    };
    const source = mapFxTwitterResponse(data, { handle: "ada", tweetId: "99" }, "https://x.com/ada/status/99");

    expect(source.text).toBe(
      [
        "Tweet by Ada (@ada):",
        "Look at this",
        "Media:",
        "https://pbs.example/a.jpg",
        "",
        "Quoted tweet by grace (@grace):",
        "Original thought that goes on for a while",
        "Media:",
        "https://video.example/b.mp4",
      ].join("\n"),
    );
    expect(source.title).toBe("Look at this");
  });

  it("truncates long titles", () => {
    const data = { status: { text: "word ".repeat(40), author: { screen_name: "ada" } } };
    const source = mapFxTwitterResponse(data, { handle: "ada", tweetId: "1" }, "https://x.com/ada/status/1");
    expect(source.title?.length).toBe(80);
    expect(source.title?.endsWith("…")).toBe(true);
  });

  it("throws a readable error for a missing tweet", () => {
    const data = { code: 404, status: null, author: null };
    expect(() => mapFxTwitterResponse(data, requested, inputUrl)).toThrow(ExtractionError);
  });

  it("throws when the tweet has neither text nor media", () => {
    const data = { status: { text: "  ", author: { screen_name: "jack" }, media: null } };
    expect(() => mapFxTwitterResponse(data, requested, inputUrl)).toThrow(
      "This tweet has no text or media to summarize.",
    );
  });

  it("throws on an unexpected shape", () => {
    expect(() => mapFxTwitterResponse({ nope: true }, requested, inputUrl)).toThrow(
      "The tweet service returned an unexpected response.",
    );
  });
});
