import { mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const policy = { reuseDays: 7, failureHours: 6 }
const now = new Date("2026-12-02T12:00:00.000Z")
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

let dataDir: string
let index: typeof import("../source-index")

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-index-"))
  process.env.DATA_DIR = dataDir
  index = await import("../source-index")
})

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

describe("decideCache", () => {
  it("fetches when there is no entry", () => {
    expect(index.decideCache(undefined, now, policy)).toEqual({ action: "fetch" })
  })

  it("reuses a source fetched less than reuseDays ago", () => {
    const entry = { sourceId: "s1", fetchedAt: ago(7 * DAY - 1) }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "reuse", sourceId: "s1" })
  })

  it("fetches again exactly at the reuseDays boundary", () => {
    const entry = { sourceId: "s1", fetchedAt: ago(7 * DAY) }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "fetch" })
  })

  it("returns the remembered failure before failureHours pass", () => {
    const entry = { failure: { failedAt: ago(6 * HOUR - 1), message: "Blocked." } }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "fail", message: "Blocked." })
  })

  it("retries a failure exactly at the failureHours boundary", () => {
    const entry = { failure: { failedAt: ago(6 * HOUR), message: "Blocked." } }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "fetch" })
  })

  it("keeps a failure ahead of a fresh source", () => {
    const entry = { sourceId: "s1", fetchedAt: ago(HOUR), failure: { failedAt: ago(HOUR), message: "Blocked." } }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "fail", message: "Blocked." })
  })

  it("fetches again after a failure window even when the old source is fresh", () => {
    const entry = { sourceId: "s1", fetchedAt: ago(DAY), failure: { failedAt: ago(7 * HOUR), message: "Blocked." } }
    expect(index.decideCache(entry, now, policy)).toEqual({ action: "fetch" })
  })

  it("fetches when a timestamp cannot be parsed", () => {
    expect(index.decideCache({ sourceId: "s1", fetchedAt: "garbage" }, now, policy)).toEqual({ action: "fetch" })
    expect(index.decideCache({ failure: { failedAt: "garbage", message: "x" } }, now, policy)).toEqual({ action: "fetch" })
  })
})

describe("source index file", () => {
  it("records sources and failures by key", async () => {
    await index.recordSource("web:https://example.com/a", "s1")
    await index.recordFailure("web:https://example.com/b", "Nope.")

    expect(await index.readCacheEntry("web:https://example.com/a")).toEqual({
      sourceId: "s1",
      fetchedAt: expect.any(String),
    })
    expect(await index.readCacheEntry("web:https://example.com/b")).toEqual({
      failure: { failedAt: expect.any(String), message: "Nope." },
    })
    expect(await index.readCacheEntry("web:https://example.com/missing")).toBeUndefined()
  })

  it("keeps the source id when a later fetch fails, and clears the failure on success", async () => {
    await index.recordSource("web:https://example.com/keep", "kept")
    await index.recordFailure("web:https://example.com/keep", "Timed out.")
    expect(await index.readCacheEntry("web:https://example.com/keep")).toEqual({
      sourceId: "kept",
      fetchedAt: expect.any(String),
      failure: { failedAt: expect.any(String), message: "Timed out." },
    })

    await index.recordSource("web:https://example.com/keep", "kept")
    expect(await index.readCacheEntry("web:https://example.com/keep")).toEqual({
      sourceId: "kept",
      fetchedAt: expect.any(String),
    })
  })

  it("keeps concurrent writes from overwriting each other", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => index.recordSource(`youtube:k${i}`, `s${i}`)))
    for (let i = 0; i < 20; i += 1) {
      expect(await index.readCacheEntry(`youtube:k${i}`)).toEqual({ sourceId: `s${i}`, fetchedAt: expect.any(String) })
    }
  })

  it("removes only the entries for one source", async () => {
    await index.recordSource("twitter:1", "gone")
    await index.recordSource("twitter:2", "kept")
    await index.removeCacheEntriesForSource("gone")

    expect(await index.readCacheEntry("twitter:1")).toBeUndefined()
    expect(await index.readCacheEntry("twitter:2")).toEqual({ sourceId: "kept", fetchedAt: expect.any(String) })
  })

  it("reads an older failure-only entry as a failure", async () => {
    await writeFile(
      path.join(dataDir, "source-index.json"),
      JSON.stringify({ entries: { "web:old": { failedAt: ago(0), message: "Old." } } }),
      "utf8",
    )
    expect(await index.readCacheEntry("web:old")).toEqual({ failure: { failedAt: ago(0), message: "Old." } })
  })

  it("skips an invalid entry and keeps the valid ones on the next write", async () => {
    await writeFile(
      path.join(dataDir, "source-index.json"),
      JSON.stringify({
        entries: {
          "web:valid": { sourceId: "s1", fetchedAt: ago(0) },
          "web:broken": { sourceId: 42 },
        },
      }),
      "utf8",
    )
    expect(await index.readCacheEntry("web:valid")).toEqual({ sourceId: "s1", fetchedAt: ago(0) })
    expect(await index.readCacheEntry("web:broken")).toBeUndefined()

    await index.recordSource("web:new", "s2")
    expect(await index.readCacheEntry("web:valid")).toEqual({ sourceId: "s1", fetchedAt: ago(0) })
  })

  it("treats a malformed index as empty", async () => {
    await writeFile(path.join(dataDir, "source-index.json"), "{ not json", "utf8")
    expect(await index.readCacheEntry("web:https://example.com/a")).toBeUndefined()
  })
})
