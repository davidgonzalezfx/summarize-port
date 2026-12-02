import type { JobStatus } from "@/lib/jobs/types"

const LABELS: Record<JobStatus, string> = {
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
  interrupted: "Interrupted",
}

export function isActiveJob(status: JobStatus): boolean {
  return status === "queued" || status === "running"
}

export function canRetryJob(status: JobStatus): boolean {
  return status === "failed" || status === "cancelled" || status === "interrupted"
}

export function jobStatusLabel(status: JobStatus): string {
  return LABELS[status]
}
