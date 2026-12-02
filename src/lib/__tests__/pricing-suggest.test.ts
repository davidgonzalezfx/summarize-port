import { describe, expect, it } from "vitest"

import { findPriceSuggestion, type PriceSuggestion } from "../pricing/suggest"
import type { PriceCatalog } from "../pricing/catalog"

const catalog: PriceCatalog = {
  fetchedAt: "2026-01-01T00:00:00.000Z",
  providers: {
    openai: { "gpt-4o": { input: 2.5, output: 10 } },
    openrouter: { "openai/gpt-4o": { input: 3, output: 12 } },
    anthropic: { "claude-x": { input: 1, output: 5 } },
  },
}

const find = (baseUrl: string, model: string): PriceSuggestion | null => findPriceSuggestion(catalog, baseUrl, model)

describe("findPriceSuggestion", () => {
  it("matches the host exactly and its subdomains", () => {
    expect(find("https://api.openai.com/v1", "gpt-4o")).toMatchObject({ provider: "openai", inputPricePerMTok: 2.5 })
    expect(find("https://eu.api.openai.com/v1", "gpt-4o")?.provider).toBe("openai")
    expect(find("https://API.OPENAI.COM/v1", "gpt-4o")?.provider).toBe("openai")
  })

  it("does not match hosts that only end with a mapped name", () => {
    expect(find("https://evilapi.openai.com/v1", "gpt-4o")).toBeNull()
    expect(find("https://api.openai.com.evil.example/v1", "gpt-4o")).toBeNull()
  })

  it("returns null for an unknown host", () => {
    expect(find("http://localhost:4000/v1", "gpt-4o")).toBeNull()
    expect(find("https://llm.example.com/v1", "gpt-4o")).toBeNull()
  })

  it("returns null for a base URL that is not a URL", () => {
    expect(find("api.openai.com", "gpt-4o")).toBeNull()
  })

  it("requires an exact model id within the provider", () => {
    expect(find("https://api.openai.com/v1", "GPT-4o")).toBeNull()
    expect(find("https://api.openai.com/v1", "gpt-4")).toBeNull()
    expect(find("https://api.openai.com/v1", "constructor")).toBeNull()
  })

  it("never matches a model from another provider", () => {
    expect(find("https://api.openai.com/v1", "openai/gpt-4o")).toBeNull()
    expect(find("https://openrouter.ai/api/v1", "gpt-4o")).toBeNull()
    expect(find("https://api.anthropic.com/v1", "gpt-4o")).toBeNull()
  })

  it("maps OpenRouter ids inside the openrouter provider", () => {
    expect(find("https://openrouter.ai/api/v1", "openai/gpt-4o")).toEqual({
      provider: "openrouter",
      model: "openai/gpt-4o",
      inputPricePerMTok: 3,
      outputPricePerMTok: 12,
    })
  })
})
