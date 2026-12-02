import { assertAllowedUrl } from "./address";
import { detectSource } from "./detect";
import { ExtractionError } from "./errors";
import { extractTwitter } from "./twitter";
import type { ExtractedSource } from "./types";
import { extractWeb } from "./web";
import { extractYoutube } from "./youtube";

export type { ExtractedSource, SourceKind } from "./types";
export { ExtractionError } from "./errors";

function parseSourceUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new ExtractionError("That is not a valid URL.");
  }
  assertAllowedUrl(url);
  return url;
}

export async function extractSource(rawUrl: string): Promise<ExtractedSource> {
  const url = parseSourceUrl(rawUrl);
  const source = detectSource(url);

  switch (source.kind) {
    case "youtube":
      return extractYoutube(url.toString(), source.videoId);
    case "twitter":
      return extractTwitter(url.toString(), source.handle, source.tweetId);
    case "web":
      return extractWeb(url.toString(), url);
  }
}
