import { ExtractionError } from "./errors";
import { BROWSER_USER_AGENT, failIfNotOk, fetchCapped } from "./http";
import type { ExtractedSource } from "./types";
import {
  dig,
  extractInnertubeApiKey,
  extractInnertubeConfig,
  extractYoutubeTitle,
  parseCaptionXml,
  parseTranscriptResponse,
  rankCaptionTracks,
  readJsonObjectAfter,
  type InnertubeConfig,
} from "./youtube-parse";

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 5 * 1024 * 1024;
const PAGE_HEADERS = {
  "User-Agent": BROWSER_USER_AGENT,
  "Accept-Language": "en-US,en;q=0.9",
};
const ANDROID_CLIENT = { clientName: "ANDROID", clientVersion: "20.10.38" };
const NO_TRANSCRIPT =
  "No transcript could be retrieved for this YouTube video. It may have no captions, or YouTube is blocking the caption download for automated clients (its transcript API and caption URLs returned empty or rejected responses).";

async function fetchTranscriptFromEndpoint(
  config: InnertubeConfig,
  pageUrl: string,
): Promise<string | null> {
  const existingClient = config.context.client;
  const payload = {
    context: {
      ...config.context,
      client: {
        ...(typeof existingClient === "object" && existingClient !== null ? existingClient : {}),
        originalUrl: pageUrl,
      },
    },
    params: config.params,
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": BROWSER_USER_AGENT,
    Accept: "application/json",
    Origin: "https://www.youtube.com",
    Referer: pageUrl,
  };
  if (config.clientName) headers["X-Youtube-Client-Name"] = config.clientName;
  if (config.clientVersion) headers["X-Youtube-Client-Version"] = config.clientVersion;

  try {
    const { response, body } = await fetchCapped(
      `https://www.youtube.com/youtubei/v1/get_transcript?key=${encodeURIComponent(config.apiKey)}`,
      { method: "POST", headers, body: JSON.stringify(payload), timeoutMs: TIMEOUT_MS, maxBytes: MAX_BYTES },
    );
    if (!response.ok) return null;
    return parseTranscriptResponse(JSON.parse(body));
  } catch {
    return null;
  }
}

async function fetchTranscriptFromCaptionTracks(playerResponse: unknown): Promise<string | null> {
  for (const track of rankCaptionTracks(playerResponse)) {
    try {
      const { response, body } = await fetchCapped(track.baseUrl, {
        headers: PAGE_HEADERS,
        timeoutMs: TIMEOUT_MS,
        maxBytes: MAX_BYTES,
      });
      if (!response.ok) continue;
      const transcript = parseCaptionXml(body);
      if (transcript) return transcript;
    } catch {
      // A failed track falls through to the next one.
    }
  }
  return null;
}

/**
 * Asks the player endpoint as the ANDROID client. Its caption URLs return XML
 * while the watch page's web caption URLs return empty bodies.
 */
async function fetchAndroidPlayerResponse(apiKey: string, videoId: string): Promise<unknown> {
  try {
    const { response, body } = await fetchCapped(
      `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { ...PAGE_HEADERS, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ context: { client: ANDROID_CLIENT }, videoId }),
        timeoutMs: TIMEOUT_MS,
        maxBytes: MAX_BYTES,
      },
    );
    return response.ok ? JSON.parse(body) : null;
  } catch {
    return null;
  }
}

async function fetchTranscriptFromAndroidPlayer(apiKey: string, videoId: string): Promise<string | null> {
  const playerResponse = await fetchAndroidPlayerResponse(apiKey, videoId);
  return playerResponse ? fetchTranscriptFromCaptionTracks(playerResponse) : null;
}

export async function extractYoutube(inputUrl: string, videoId: string): Promise<ExtractedSource> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const { response, body: html } = await fetchCapped(watchUrl, {
    headers: PAGE_HEADERS,
    timeoutMs: TIMEOUT_MS,
    maxBytes: MAX_BYTES,
  });
  failIfNotOk(response);

  const playerResponse = readJsonObjectAfter(html, "ytInitialPlayerResponse = ");
  const config = extractInnertubeConfig(html);
  const apiKey = extractInnertubeApiKey(html);
  // Fallback order: transcript endpoint, then watch-page caption tracks, then ANDROID player caption tracks.
  // Each step is only tried when the previous one returned nothing.
  const text =
    (config ? await fetchTranscriptFromEndpoint(config, watchUrl) : null) ??
    (await fetchTranscriptFromCaptionTracks(playerResponse)) ??
    (apiKey ? await fetchTranscriptFromAndroidPlayer(apiKey, videoId) : null);
  if (!text) throw new ExtractionError(NO_TRANSCRIPT);

  const author = dig(playerResponse, ["videoDetails", "author"]);
  return {
    kind: "youtube",
    url: inputUrl,
    canonicalUrl: watchUrl,
    title: extractYoutubeTitle(html),
    author: typeof author === "string" ? author : null,
    text,
  };
}
