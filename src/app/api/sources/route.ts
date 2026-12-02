import { z } from "zod"
import { cacheKeyFor } from "@/lib/extract/cache-key"
import { ExtractionError } from "@/lib/extract/errors"
import { extractSource } from "@/lib/extract"
import type { ExtractedSource } from "@/lib/extract/types"
import { getSettings } from "@/lib/store/settings"
import { decideCache, readCacheEntry, recordFailure, recordSource, type CachePolicy } from "@/lib/store/source-index"
import { createSource, getSource, saveExtractedSource } from "@/lib/store/sources"
import type { SourceMeta } from "@/lib/store/types"
import { jsonError, readJsonBody } from "@/app/api/_lib/http"

const bodySchema = z.object({
  url: z.string().trim().min(1).max(2000),
})

export async function POST(req: Request): Promise<Response> {
  const body = await readJsonBody(req)
  if (!body.ok) return body.response
  const parsed = bodySchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Enter a valid URL.")

  try {
    const { sourceCache } = await getSettings()
    const key = sourceCache.enabled ? cacheKeyFor(parsed.data.url) : null
    const source = key
      ? await resolveCached(key, parsed.data.url, sourceCache)
      : await createSource(await extractSource(parsed.data.url))
    return Response.json({ ok: true, source })
  } catch (error) {
    if (error instanceof ExtractionError) return jsonError(422, error.message)
    console.error("POST /api/sources failed:", error)
    return jsonError(500, "Could not save this source. Try again.")
  }
}

async function resolveCached(key: string, url: string, policy: CachePolicy): Promise<SourceMeta> {
  const entry = await readCacheEntry(key)
  const decision = decideCache(entry, new Date(), policy)
  if (decision.action === "fail") throw new ExtractionError(decision.message)
  if (decision.action === "reuse") {
    const existing = await getSource(decision.sourceId)
    if (existing) return existing
  }
  return fetchInto(key, url, entry && "sourceId" in entry ? entry.sourceId : null)
}

async function fetchInto(key: string, url: string, existingId: string | null): Promise<SourceMeta> {
  let extracted: ExtractedSource
  try {
    extracted = await extractSource(url)
  } catch (error) {
    if (error instanceof ExtractionError) await recordFailure(key, error.message)
    throw error
  }
  const source = await saveExtractedSource(existingId, extracted)
  await recordSource(key, source.id)
  return source
}
