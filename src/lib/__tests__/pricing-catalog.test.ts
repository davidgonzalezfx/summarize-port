import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { loadPriceCatalog, type PriceCatalog } from "../pricing/catalog"
import snapshotJson from "../pricing/snapshot.json"

const snapshot = snapshotJson as PriceCatalog
const NOW = Date.parse("2026-06-01T12:00:00.000Z")

const upstream = {
  openai: {
    id: "openai",
    models: {
      "gpt-4o": { id: "gpt-4o", cost: { input: 2.5, output: 10, cache_read: 1.25 } },
      "gpt-free": { id: "gpt-free" },
    },
  },
  "not-mapped": { id: "not-mapped", models: { x: { id: "x", cost: { input: 1, output: 1 } } } },
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

describe("loadPriceCatalog", () => {
  let dir: string
  let cachePath: string

  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "pricing-test-"))
    cachePath = path.join(dir, "pricing-cache.json")
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it("fetches, keeps only mapped providers with input and output prices, and caches the result", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(upstream))
    const catalog = await loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })

    expect(catalog.providers).toEqual({ openai: { "gpt-4o": { input: 2.5, output: 10 } } })
    expect(catalog.providers).not.toHaveProperty("not-mapped")
    expect(JSON.parse(await readFile(cachePath, "utf8")).providers.openai).toEqual({ "gpt-4o": { input: 2.5, output: 10 } })
  })

  it("uses a fresh disk cache without fetching", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(upstream))
    await writeFile(cachePath, JSON.stringify({ ...snapshot, fetchedAt: new Date(NOW - 1000).toISOString() }))
    const catalog = await loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(catalog.providers).toEqual(snapshot.providers)
  })

  it("falls back to the bundled snapshot when the fetch throws", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline")
    })
    await expect(loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })).resolves.toEqual(snapshot)
  })

  it("falls back to the snapshot when the response is an error or not JSON", async () => {
    const failing = vi.fn(async () => new Response("nope", { status: 503 }))
    await expect(loadPriceCatalog({ fetchImpl: failing, cachePath, now: () => NOW })).resolves.toEqual(snapshot)

    const notJson = vi.fn(async () => new Response("<html>", { status: 200 }))
    await expect(loadPriceCatalog({ fetchImpl: notJson, cachePath, now: () => NOW })).resolves.toEqual(snapshot)
  })

  it("uses a stale disk cache before the snapshot when the fetch fails", async () => {
    const stale: PriceCatalog = {
      fetchedAt: new Date(NOW - 3 * 24 * 60 * 60 * 1000).toISOString(),
      providers: { openai: { "gpt-old": { input: 1, output: 2 } } },
    }
    await writeFile(cachePath, JSON.stringify(stale))
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline")
    })
    await expect(loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })).resolves.toEqual(stale)
  })

  it("never throws when the cache file is malformed", async () => {
    await writeFile(cachePath, "{not json")
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline")
    })
    await expect(loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })).resolves.toEqual(snapshot)
  })

  it("does not refetch for 10 minutes after a failed fetch", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline")
    })
    await loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW })
    await loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW + 9 * 60 * 1000 })
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    await loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW + 10 * 60 * 1000 })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it("shares one in-flight fetch between concurrent calls", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(upstream))
    const [first, second] = await Promise.all([
      loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW }),
      loadPriceCatalog({ fetchImpl, cachePath, now: () => NOW }),
    ])
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)
  })
})
