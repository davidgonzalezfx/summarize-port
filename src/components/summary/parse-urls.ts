export type InvalidUrl = { value: string; reason: string }

export type ParsedUrls = { valid: string[]; invalid: InvalidUrl[] }

/** Splits typed text on commas and whitespace into http(s) links. Empty items and repeats are dropped. */
export function parseUrls(input: string): ParsedUrls {
  const valid: string[] = []
  const invalid: InvalidUrl[] = []
  const seen = new Set<string>()

  for (const value of input.split(/[\s,]+/)) {
    if (value === "") continue
    const check = checkLink(value)
    if (!check.ok) {
      if (!invalid.some((item) => item.value === value)) invalid.push({ value, reason: check.reason })
    } else if (!seen.has(check.href)) {
      seen.add(check.href)
      valid.push(value)
    }
  }

  return { valid, invalid }
}

function checkLink(value: string): { ok: true; href: string } | { ok: false; reason: string } {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return { ok: false, reason: "not a valid link" }
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "only http and https links are supported" }
  }
  return { ok: true, href: url.href }
}
