"use client"

import { useRef } from "react"

import { JobRow } from "@/components/jobs/job-row"
import { useJobList } from "@/components/jobs/job-list-provider"

/** Status rows for summaries still running or needing attention. Renders nothing when there are none. */
export function JobRows() {
  const { jobs, labels } = useJobList()
  const listRef = useRef<HTMLUListElement>(null)
  if (jobs.length === 0) return null

  return (
    <ul ref={listRef} tabIndex={-1} aria-label="Summary jobs" className="flex flex-col divide-y rounded-md border">
      {jobs.map((job) => (
        <JobRow
          key={job.id}
          job={job}
          label={labels[job.sourceId] ?? "Untitled source"}
          onAction={() => listRef.current?.focus()}
        />
      ))}
    </ul>
  )
}
