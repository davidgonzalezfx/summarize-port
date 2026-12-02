"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

import { fetchJob, fetchJobs, fetchRawFiles } from "@/components/common/api"
import { JOBS_CHANGED_EVENT } from "@/components/jobs/jobs-changed"
import { isActiveJob } from "@/components/jobs/job-status"
import { createLatestRequest } from "@/components/jobs/latest-request"
import { IDLE_LIST_POLL_MS, jobListPollInterval } from "@/components/jobs/poll-interval"
import type { PublicJob } from "@/lib/jobs/types"
import type { RawFileSummary } from "@/lib/store/types"

export type JobList = {
  jobs: PublicJob[]
  /** Source id to a human title. Sources that cannot be found get "Untitled source". */
  labels: Record<string, string>
  /** Jobs that left the list during this page session, with their final state. Keyed by job id. */
  finished: Record<string, PublicJob | undefined>
}

const EMPTY_LIST: JobList = { jobs: [], labels: {}, finished: {} }
const JobListContext = createContext<JobList | null>(null)

/** The one job poll loop for the (app) layout. Every job list and the completion watcher read it. */
export function JobListProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<JobList>(EMPTY_LIST)

  useEffect(() => {
    let mounted = true
    let timer: number | undefined
    let activeIds = new Set<string>()
    let finished: JobList["finished"] = {}
    const labels: Record<string, string> = {}
    const latest = createLatestRequest()

    const schedule = (ms: number) => {
      window.clearTimeout(timer)
      timer = window.setTimeout(load, ms)
    }

    async function load() {
      const request = latest.next()
      try {
        const jobs = await fetchJobs()
        const missing = jobs.filter((job) => !(job.sourceId in labels))
        if (missing.length > 0) Object.assign(labels, await loadLabels(missing))
        const vanished = [...activeIds].filter((id) => !jobs.some((job) => job.id === id))
        const settled = await Promise.all(vanished.map((id) => fetchJob(id).catch(() => null)))
        if (!mounted || !latest.isCurrent(request)) return
        for (const job of settled) if (job) finished = { ...finished, [job.id]: job }
        activeIds = new Set(jobs.filter((job) => isActiveJob(job.status)).map((job) => job.id))
        setList({ jobs, labels: { ...labels }, finished })
        schedule(jobListPollInterval(jobs))
      } catch {
        if (mounted && latest.isCurrent(request)) schedule(IDLE_LIST_POLL_MS)
      }
    }

    void load()
    window.addEventListener(JOBS_CHANGED_EVENT, load)
    return () => {
      mounted = false
      window.clearTimeout(timer)
      window.removeEventListener(JOBS_CHANGED_EVENT, load)
    }
  }, [])

  return <JobListContext value={list}>{children}</JobListContext>
}

export function useJobList(): JobList {
  const list = useContext(JobListContext)
  if (list === null) throw new Error("useJobList must be used inside JobListProvider")
  return list
}

/** Titles come from the raw source list, fetched only when a job's source is not labelled yet. */
async function loadLabels(jobs: PublicJob[]): Promise<Record<string, string>> {
  const raw = await fetchRawFiles().catch((): RawFileSummary[] => [])
  return Object.fromEntries(
    jobs.map((job) => {
      const file = raw.find((item) => item.id === job.sourceId)
      return [job.sourceId, file ? file.title || hostOf(file.url) : "Untitled source"]
    }),
  )
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return "Untitled source"
  }
}
