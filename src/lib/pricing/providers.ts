/** Maps an API host to its models.dev provider id. Subdomains of a listed host match too. */
const PROVIDER_BY_HOST: Record<string, string> = {
  "api.openai.com": "openai",
  "api.anthropic.com": "anthropic",
  "generativelanguage.googleapis.com": "google",
  "api.mistral.ai": "mistral",
  "api.groq.com": "groq",
  "api.deepseek.com": "deepseek",
  "openrouter.ai": "openrouter",
  "api.x.ai": "xai",
}

export const MAPPED_PROVIDERS: readonly string[] = Object.values(PROVIDER_BY_HOST)

/** The models.dev provider for a base URL, or null when the host is not mapped. */
export function providerForBaseUrl(baseUrl: string): string | null {
  let hostname: string
  try {
    hostname = new URL(baseUrl).hostname.toLowerCase()
  } catch {
    return null
  }
  for (const [host, provider] of Object.entries(PROVIDER_BY_HOST)) {
    if (hostname === host || hostname.endsWith(`.${host}`)) return provider
  }
  return null
}
