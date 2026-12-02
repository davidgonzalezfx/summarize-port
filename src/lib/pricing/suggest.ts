import { loadPriceCatalog, type PriceCatalog } from "./catalog"
import { providerForBaseUrl } from "./providers"

export type PriceSuggestion = {
  provider: string
  model: string
  inputPricePerMTok: number
  outputPricePerMTok: number
}

/** Looks up a model's price under the provider for the base URL's host. Never matches across providers. */
export function findPriceSuggestion(catalog: PriceCatalog, baseUrl: string, model: string): PriceSuggestion | null {
  const provider = providerForBaseUrl(baseUrl)
  if (!provider) return null
  const prices = catalog.providers[provider]
  if (!prices || !Object.hasOwn(prices, model)) return null
  const price = prices[model]
  if (!price) return null
  return { provider, model, inputPricePerMTok: price.input, outputPricePerMTok: price.output }
}

export async function suggestPrice(baseUrl: string, model: string): Promise<PriceSuggestion | null> {
  return findPriceSuggestion(await loadPriceCatalog(), baseUrl, model)
}
