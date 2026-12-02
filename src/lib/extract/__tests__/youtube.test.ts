import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  extractInnertubeApiKey,
  extractInnertubeConfig,
  extractYoutubeTitle,
  parseCaptionXml,
  parseTranscriptResponse,
  rankCaptionTracks,
  readJsonObjectAfter,
} from "../youtube-parse";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

describe("parseTranscriptResponse", () => {
  it("joins segment runs into one line per segment and drops empty segments", () => {
    const data = JSON.parse(fixture("youtube-transcript-response.json"));
    expect(parseTranscriptResponse(data)).toBe("Hello world\nsecond line");
  });

  it("returns null for responses without segments", () => {
    expect(parseTranscriptResponse({ actions: [] })).toBeNull();
    expect(parseTranscriptResponse(null)).toBeNull();
  });
});

describe("parseCaptionXml", () => {
  it("drops timing, decodes entities and skips blank lines", () => {
    expect(parseCaptionXml(fixture("youtube-captions.xml"))).toBe(
      "Hello & welcome\nit's a test of the captions",
    );
  });

  it("returns null when the XML has no text elements", () => {
    expect(parseCaptionXml("<transcript></transcript>")).toBeNull();
  });

  it("joins word runs of the ANDROID-client format 3 XML into one line per paragraph", () => {
    const xml =
      '<?xml version="1.0" encoding="utf-8" ?><timedtext format="3"><body>' +
      '<p t="0" d="1000"><s>Hello</s><s> world</s></p><p t="1000" d="500"><s>next</s></p>' +
      "</body></timedtext>";
    expect(parseCaptionXml(xml)).toBe("Hello world\nnext");
  });
});

describe("rankCaptionTracks", () => {
  it("puts manual English first, then other manual, then automatic English", () => {
    const player = {
      captions: {
        playerCaptionsTracklistRenderer: {
          captionTracks: [
            { baseUrl: "https://t/de", languageCode: "de", kind: "asr" },
            { baseUrl: "https://t/en-asr", languageCode: "en", kind: "asr" },
            { baseUrl: "https://t/fr", languageCode: "fr" },
            { baseUrl: "https://t/en", languageCode: "en-GB" },
          ],
        },
      },
    };
    expect(rankCaptionTracks(player).map((track) => track.baseUrl)).toEqual([
      "https://t/en",
      "https://t/fr",
      "https://t/en-asr",
      "https://t/de",
    ]);
  });

  it("ignores tracks without a baseUrl", () => {
    const player = { captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: "en" }] } } };
    expect(rankCaptionTracks(player)).toEqual([]);
  });
});

describe("watch page parsing", () => {
  const html = fixture("youtube-watch.html");

  it("reads the player response even when strings contain braces", () => {
    const player = readJsonObjectAfter(html, "ytInitialPlayerResponse = ");
    expect(player).not.toBeNull();
    expect(readJsonObjectAfter(html, "ytInitialPlayerResponse = ")).toEqual(player);
    expect((player?.videoDetails as { title: string }).title).toBe("Brace } inside { string");
  });

  it("extracts the innertube config and transcript params", () => {
    expect(extractInnertubeConfig(html)).toEqual({
      apiKey: "TESTKEY123",
      context: { client: { clientName: "WEB", clientVersion: "2.20260101.00.00", hl: "en" } },
      params: "CgtBQkMxMjM=",
      clientName: "1",
      clientVersion: "2.20260101.00.00",
    });
  });

  it("reads the innertube API key on its own", () => {
    expect(extractInnertubeApiKey(html)).toBe("TESTKEY123");
    expect(extractInnertubeApiKey("<html></html>")).toBeNull();
  });

  it("returns null for a page without transcript config", () => {
    expect(extractInnertubeConfig("<html></html>")).toBeNull();
  });

  it("prefers og:title and strips the YouTube suffix from the page title", () => {
    expect(extractYoutubeTitle(html)).toBe("Caching & Latency - Demo Talk");
    expect(extractYoutubeTitle("<title>Plain - YouTube</title>")).toBe("Plain");
  });
});
