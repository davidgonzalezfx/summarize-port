import { z } from "zod";
import { ExtractionError } from "./errors";
import { BROWSER_USER_AGENT, fetchCapped } from "./http";
import type { ExtractedSource } from "./types";
import { collapseWhitespace } from "./text";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 1024 * 1024;
const TITLE_LENGTH = 80;

const author = z.object({ name: z.string().nullish(), screen_name: z.string() });
const mediaItems = z.array(z.object({ url: z.string().nullish() })).nullish();
const media = z
  .object({ all: mediaItems, photos: mediaItems, videos: mediaItems })
  .nullish();
const baseTweet = z.object({ text: z.string().nullish(), author, media });
const tweet = baseTweet.extend({ quote: baseTweet.nullish() });
const statusResponse = z.object({ code: z.number().nullish(), status: tweet.nullish() });

type Tweet = z.infer<typeof baseTweet>;
type MediaLike = z.infer<typeof media>;

const NOT_FOUND = "This tweet could not be found. It may have been deleted or made private.";

function mediaUrls(media: MediaLike): string[] {
  if (!media) return [];
  const items = media.all ?? [...(media.photos ?? []), ...(media.videos ?? [])];
  const urls = items.map((item) => item.url).filter((url): url is string => Boolean(url));
  return [...new Set(urls)];
}

function describe(tweet: Tweet, label: string): string[] {
  const name = tweet.author.name?.trim() || tweet.author.screen_name;
  const lines = [`${label} ${name} (@${tweet.author.screen_name}):`];
  const text = (tweet.text ?? "").trim();
  if (text) lines.push(text);
  const urls = mediaUrls(tweet.media);
  if (urls.length > 0) lines.push("Media:", ...urls);
  return lines;
}

function shortTitle(text: string, fallback: string): string {
  const collapsed = collapseWhitespace(text);
  if (!collapsed) return fallback;
  return collapsed.length > TITLE_LENGTH ? `${collapsed.slice(0, TITLE_LENGTH - 1)}…` : collapsed;
}

/** Maps an fxtwitter status response to an ExtractedSource. Pure, so it can be tested on fixtures. */
export function mapFxTwitterResponse(
  data: unknown,
  requested: { handle: string; tweetId: string },
  inputUrl: string,
): ExtractedSource {
  const parsed = statusResponse.safeParse(data);
  if (!parsed.success) {
    throw new ExtractionError("The tweet service returned an unexpected response.");
  }
  const status = parsed.data.status;
  if (status === null || parsed.data.code === 404) throw new ExtractionError(NOT_FOUND);
  if (status === undefined) {
    throw new ExtractionError("The tweet service returned an unexpected response.");
  }

  const handle = status.author.screen_name;
  const lines = describe(status, "Tweet by");
  if (status.quote) lines.push("", ...describe(status.quote, "Quoted tweet by"));
  const text = lines.join("\n");
  const hasBody = (status.text ?? "").trim().length > 0 || mediaUrls(status.media).length > 0;
  if (!hasBody && !status.quote) {
    throw new ExtractionError("This tweet has no text or media to summarize.");
  }

  return {
    kind: "twitter",
    url: inputUrl,
    canonicalUrl: `https://x.com/${requested.handle}/status/${requested.tweetId}`,
    title: shortTitle(status.text ?? "", `Tweet by @${handle}`),
    author: `@${handle}`,
    text,
  };
}

export async function extractTwitter(
  inputUrl: string,
  handle: string,
  tweetId: string,
): Promise<ExtractedSource> {
  const { response, body } = await fetchCapped(
    `https://api.fxtwitter.com/2/status/${tweetId}`,
    {
      headers: { "User-Agent": BROWSER_USER_AGENT, Accept: "application/json" },
      timeoutMs: TIMEOUT_MS,
      maxBytes: MAX_BYTES,
    },
  );
  if (response.status === 404) throw new ExtractionError(NOT_FOUND);
  if (!response.ok) {
    throw new ExtractionError(`The tweet service responded with HTTP ${response.status}.`);
  }

  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new ExtractionError("The tweet service returned an unexpected response.");
  }
  return mapFxTwitterResponse(data, { handle, tweetId }, inputUrl);
}
