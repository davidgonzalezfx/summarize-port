import path from "node:path"
import { z } from "zod"

import { getDataDir, readTextFile, writeJsonAtomic } from "./fs-utils"
import { createSerialQueue } from "./serial-queue"

const FailureSchema = z.object({ failedAt: z.string(), message: z.string() })
const EntrySchema = z.union([
  z.object({ sourceId: z.string(), fetchedAt: z.string(), failure: FailureSchema.optional() }),
  z.object({ failure: FailureSchema }),
  // Entries written before a failure could sit next to a source.
  FailureSchema.transform((failure) => ({ failure })),
])
const IndexFileSchema = z.object({ entries: z.record(z.string(), z.unknown()) })

export type CacheFailure = z.infer<typeof FailureSchema>
export type CacheEntry = z.infer<typeof EntrySchema>
export type CachePolicy = { reuseDays: number; failureHours: number }
export type CacheDecision =
  | { action: "reuse"; sourceId: string }
  | { action: "fail"; message: string }
  | { action: "fetch" }

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

const indexPath = () => path.join(getDataDir(), "source-index.json")
const indexQueue = createSerialQueue()

/**
 * Pure. A remembered failure wins until it ages past failureHours, and after that the link is fetched again.
 * Otherwise a source is reused until it ages past reuseDays. Ages at or beyond a window are stale.
 */
export function decideCache(entry: CacheEntry | undefined, now: Date, policy: CachePolicy): CacheDecision {
  if (!entry) return { action: "fetch" }
  if (entry.failure) {
    const failureAgeMs = now.getTime() - Date.parse(entry.failure.failedAt)
    return failureAgeMs < policy.failureHours * HOUR_MS
      ? { action: "fail", message: entry.failure.message }
      : { action: "fetch" }
  }
  if (!("sourceId" in entry)) return { action: "fetch" }
  const ageMs = now.getTime() - Date.parse(entry.fetchedAt)
  return ageMs < policy.reuseDays * DAY_MS ? { action: "reuse", sourceId: entry.sourceId } : { action: "fetch" }
}

/** A missing, unreadable or malformed index is treated as empty. Invalid entries are skipped one by one. It is only a cache. */
async function loadEntries(): Promise<Record<string, CacheEntry>> {
  const raw = await readTextFile(indexPath())
  if (raw === null) return {}
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return {}
  }
  const file = IndexFileSchema.safeParse(json)
  if (!file.success) return {}
  const entries: Record<string, CacheEntry> = {}
  for (const [key, value] of Object.entries(file.data.entries)) {
    const entry = EntrySchema.safeParse(value)
    if (entry.success) entries[key] = entry.data
  }
  return entries
}

export async function readCacheEntry(key: string): Promise<CacheEntry | undefined> {
  return (await loadEntries())[key]
}

/** Points the key at a source fetched now. Clears any remembered failure. */
export function recordSource(key: string, sourceId: string): Promise<void> {
  return updateEntries((entries) => {
    entries[key] = { sourceId, fetchedAt: new Date().toISOString() }
    return true
  })
}

/** Remembers a failed fetch. A source already linked to the key keeps its id and fetchedAt. */
export function recordFailure(key: string, message: string): Promise<void> {
  return updateEntries((entries) => {
    const failure = { failedAt: new Date().toISOString(), message }
    const previous = entries[key]
    entries[key] = previous && "sourceId" in previous ? { ...previous, failure } : { failure }
    return true
  })
}

/** Drops every entry that points at the source, so the next submit fetches again. */
export function removeCacheEntriesForSource(sourceId: string): Promise<void> {
  return updateEntries((entries) => {
    let changed = false
    for (const [key, entry] of Object.entries(entries)) {
      if ("sourceId" in entry && entry.sourceId === sourceId) {
        delete entries[key]
        changed = true
      }
    }
    return changed
  })
}

function updateEntries(mutate: (entries: Record<string, CacheEntry>) => boolean): Promise<void> {
  return indexQueue(async () => {
    const entries = await loadEntries()
    if (!mutate(entries)) return
    await writeJsonAtomic(indexPath(), { entries })
  })
}
