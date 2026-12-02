export type DetectedSource =
  | { kind: "youtube"; videoId: string }
  | { kind: "twitter"; handle: string; tweetId: string }
  | { kind: "web" };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const TWEET_ID = /^\d+$/;
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com"]);
const TWITTER_HOSTS = new Set(["x.com", "twitter.com", "mobile.twitter.com"]);

function bareHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

function validVideoId(candidate: string | null | undefined): string | null {
  return candidate && VIDEO_ID.test(candidate) ? candidate : null;
}

export function youtubeVideoId(url: URL): string | null {
  const host = bareHost(url);
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") return validVideoId(segments[0]);
  if (!YOUTUBE_HOSTS.has(host)) return null;
  if (segments[0] === "watch") return validVideoId(url.searchParams.get("v"));
  if (["shorts", "embed", "live"].includes(segments[0] ?? "")) return validVideoId(segments[1]);
  return null;
}

export function tweetRef(url: URL): { handle: string; tweetId: string } | null {
  if (!TWITTER_HOSTS.has(bareHost(url))) return null;
  const [handle, status, tweetId] = url.pathname.split("/").filter(Boolean);
  if (!handle || status !== "status" || !tweetId) return null;
  if (!HANDLE.test(handle) || !TWEET_ID.test(tweetId)) return null;
  return { handle, tweetId };
}

export function detectSource(url: URL): DetectedSource {
  const videoId = youtubeVideoId(url);
  if (videoId) return { kind: "youtube", videoId };

  const tweet = tweetRef(url);
  if (tweet) return { kind: "twitter", handle: tweet.handle, tweetId: tweet.tweetId };

  return { kind: "web" };
}
