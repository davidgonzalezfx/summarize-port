import { detectSource } from "./detect"

const TRACKING_PARAM = /^(utm_|fbclid$|gclid$)/i

/** Stable identity for a submitted URL, computed before any network request. Null when the URL does not parse. */
export function cacheKeyFor(rawUrl: string): string | null {
  let url: URL
  try {
    url = new URL(rawUrl.trim())
  } catch {
    return null
  }
  const source = detectSource(url)
  if (source.kind === "youtube") return `youtube:${source.videoId}`
  if (source.kind === "twitter") return `twitter:${source.tweetId}`
  return `web:${normalizeWebUrl(url)}`
}

function normalizeWebUrl(url: URL): string {
  const normalized = new URL(url.toString())
  normalized.hash = ""
  for (const name of new Set(normalized.searchParams.keys())) {
    if (TRACKING_PARAM.test(name)) normalized.searchParams.delete(name)
  }
  normalized.searchParams.sort()
  return normalized.toString()
}
