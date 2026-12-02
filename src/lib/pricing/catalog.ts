import path from "node:path"
import { z } from "zod"

import { getDataDir, readJsonFile, writeJsonAtomic } from "../store/fs-utils"

import { MAPPED_PROVIDERS } from "./providers"
import snapshotJson from "./snapshot.json"

export const CATALOG_URL = "https://models.dev/api.json"
const FETCH_TIMEOUT_MS = 10_000
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const FAILURE_BACKOFF_MS = 10 * 60 * 1000

const priceSchema = z.object({ input: z.number(), output: z.number() })

/** Prices in USD per million tokens, keyed by provider id then exact model id. */
const catalogSchema = z.object({
  fetchedAt: z.string(),
  providers: z.record(z.string(), z.record(z.string(), priceSchema)),
})

export type PriceCatalog = z.infer<typeof catalogSchema>

const modelEntrySchema = z.object({ cost: priceSchema })
const providerEntrySchema = z.object({ models: z.record(z.string(), z.unknown()) })

const snapshot: PriceCatalog = catalogSchema.parse(snapshotJson)

export type CatalogOptions = {
  fetchImpl?: typeof fetch
  cachePath?: string
  now?: () => number
}

export function defaultCachePath(): string {
  return path.join(getDataDir(), "pricing-cache.json")
}

/** Keeps only the mapped providers and their input/output prices. Entries without both prices are skipped. */
function pickMappedPrices(raw: unknown, fetchedAt: string): PriceCatalog {
  const providers: PriceCatalog["providers"] = {}
  if (typeof raw !== "object" || raw === null) return { fetchedAt, providers }
  const byId = raw as Record<string, unknown>
  for (const provider of MAPPED_PROVIDERS) {
    const entry = providerEntrySchema.safeParse(byId[provider])
    if (!entry.success) continue
    const prices: Record<string, z.infer<typeof priceSchema>> = {}
    for (const [modelId, model] of Object.entries(entry.data.models)) {
      const parsed = modelEntrySchema.safeParse(model)
      if (parsed.success) prices[modelId] = { input: parsed.data.cost.input, output: parsed.data.cost.output }
    }
    providers[provider] = prices
  }
  return { fetchedAt, providers }
}

async function readCache(cachePath: string): Promise<PriceCatalog | null> {
  try {
    const parsed = catalogSchema.safeParse(await readJsonFile<unknown>(cachePath))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

async function fetchCatalog(fetchImpl: typeof fetch, now: number): Promise<PriceCatalog | null> {
  try {
    const response = await fetchImpl(CATALOG_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    if (!response.ok) return null
    return pickMappedPrices(await response.json(), new Date(now).toISOString())
  } catch {
    return null
  }
}

/** Per cache file: when the last fetch failed. Calls skip the fetch for FAILURE_BACKOFF_MS after a failure. */
const failedAt = new Map<string, number>()

function fetchWithBackoff(cachePath: string, fetchImpl: typeof fetch, now: number): Promise<PriceCatalog | null> {
  const last = failedAt.get(cachePath)
  if (last !== undefined && now - last < FAILURE_BACKOFF_MS) return Promise.resolve(null)
  return fetchCatalog(fetchImpl, now).then((fresh) => {
    if (fresh) failedAt.delete(cachePath)
    else failedAt.set(cachePath, now)
    return fresh
  })
}

const inflight = new Map<string, Promise<PriceCatalog>>()

/**
 * Prices from the 24 h disk cache, else a fresh fetch from models.dev, else the stale cache,
 * else the bundled snapshot. Never throws.
 */
export function loadPriceCatalog(options: CatalogOptions = {}): Promise<PriceCatalog> {
  const cachePath = options.cachePath ?? defaultCachePath()
  const pending = inflight.get(cachePath)
  if (pending) return pending
  const load = resolveCatalog({ ...options, cachePath }).finally(() => inflight.delete(cachePath))
  inflight.set(cachePath, load)
  return load
}

async function resolveCatalog(options: CatalogOptions & { cachePath: string }): Promise<PriceCatalog> {
  const { fetchImpl = fetch, cachePath, now = Date.now } = options
  try {
    const cached = await readCache(cachePath)
    if (cached && now() - Date.parse(cached.fetchedAt) < CACHE_TTL_MS) return cached

    const fresh = await fetchWithBackoff(cachePath, fetchImpl, now())
    if (fresh) {
      await writeJsonAtomic(cachePath, fresh).catch(() => undefined)
      return fresh
    }
    return cached ?? snapshot
  } catch {
    return snapshot
  }
}
