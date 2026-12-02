import type { PublicJob } from "@/lib/jobs/types"

import { isActiveJob } from "./job-status"

export const ACTIVE_LIST_POLL_MS = 1000
export const IDLE_LIST_POLL_MS = 10000

/** The job list polls every second while any job is queued or running, so progress stays current. */
export function jobListPollInterval(jobs: Pick<PublicJob, "status">[]): number {
  return jobs.some((job) => isActiveJob(job.status)) ? ACTIVE_LIST_POLL_MS : IDLE_LIST_POLL_MS
}
