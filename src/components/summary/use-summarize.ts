"use client"

import { useEffect, useState } from "react"
import { z } from "zod"

import { createJob, postJson, retryJob } from "@/components/common/api"
import { useJobList } from "@/components/jobs/job-list-provider"
import { isActiveJob } from "@/components/jobs/job-status"
import { notifyJobsChanged } from "@/components/jobs/jobs-changed"
import { showJob } from "@/components/jobs/shown-jobs"
import type { PublicJob } from "@/lib/jobs/types"

const sourceResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), source: z.object({ id: z.string() }) }),
  z.object({ ok: z.literal(false), error: z.string() }),
])

/** The summarize page's current run: extraction, then the summary job it started. Reads the shared job list. */
export function useSummarize() {
  const { jobs, finished } = useJobList()
  const [extracting, setExtracting] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [tracked, setTracked] = useState<PublicJob | null>(null)
  const [error, setError] = useState<string | null>(null)

  // A job left running by an earlier visit is picked up from the shared list. Adjusted during render, not in an effect.
  const active = jobs.find((job) => isActiveJob(job.status))
  if (tracked === null && active) setTracked(active)

  const seen = tracked?.id ?? null
  const job = seen === null ? null : (finished[seen] ?? jobs.find((item) => item.id === seen) ?? tracked)

  useEffect(() => (seen === null ? undefined : showJob(seen)), [seen])

  const run = async (url: string) => {
    if (extracting) return
    setError(null)
    setTracked(null)
    setExtracting(true)
    try {
      const sourceId = await createSource(url)
      setTracked(await createJob({ sourceId }))
      notifyJobsChanged()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setExtracting(false)
    }
  }

  const retry = async () => {
    if (!job || retrying) return
    setError(null)
    setRetrying(true)
    try {
      setTracked(await retryJob(job.id))
      notifyJobsChanged()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setRetrying(false)
    }
  }

  return { extracting, retrying, job, error, run, retry }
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
