"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { z } from "zod"

import { createJob, postJson } from "@/components/common/api"
import { notifyJobsChanged } from "@/components/jobs/jobs-changed"
import type { PublicJob } from "@/lib/jobs/types"

import { settleWithLimit } from "./settle-with-limit"

const START_CONCURRENCY = 3

const sourceResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), source: z.object({ id: z.string() }) }),
  z.object({ ok: z.literal(false), error: z.string() }),
])

export type UrlFailure = { value: string; reason: string }

/** Starts one summary per URL. One URL opens its job page; several stay here and report per-URL failures. */
export function useBatchSummarize() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [failures, setFailures] = useState<UrlFailure[]>([])

  const run = async (urls: string[]) => {
    if (busy) return
    setBusy(true)
    setFailures([])
    const results = await settleWithLimit(urls, START_CONCURRENCY, startSummary)
    const started: PublicJob[] = []
    const failed: UrlFailure[] = []
    results.forEach((result, index) => {
      if (result.status === "fulfilled") started.push(result.value)
      else failed.push({ value: urls[index], reason: errorText(result.reason) })
    })
    setFailures(failed)
    if (started.length > 0) notifyJobsChanged()
    if (urls.length === 1 && started.length === 1) router.push(`/jobs/${started[0].id}`)
    else if (started.length > 0) toast.success(`${started.length} summaries started`)
    setBusy(false)
  }

  return { busy, failures, run }
}

async function startSummary(url: string): Promise<PublicJob> {
  const sourceId = await createSource(url)
  return createJob({ sourceId })
}

async function createSource(url: string): Promise<string> {
  const response = await postJson("/api/sources", { url })
  const parsed = sourceResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new Error("Could not save this source. Try again.")
  if (!parsed.data.ok) throw new Error(parsed.data.error)
  return parsed.data.source.id
}

function errorText(caught: unknown): string {
  return caught instanceof Error ? caught.message : "Something went wrong. Try again."
}
