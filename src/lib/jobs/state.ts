import type { Usage } from "../store/types"
import type { Job, JobStatus } from "./types"

export type JobEvent =
  | { type: "start" }
  | { type: "progress"; charsReceived: number }
  | { type: "complete"; chatId: string; usage: Usage }
  | { type: "fail"; error: string }
  | { type: "cancel" }
  | { type: "interrupt" }

export class IllegalJobTransition extends Error {
  constructor(status: JobStatus, event: JobEvent["type"]) {
    super(`Cannot ${event} a ${status} job`)
    this.name = "IllegalJobTransition"
  }
}

const NEXT_STATUS: Record<JobStatus, Partial<Record<JobEvent["type"], JobStatus>>> = {
  queued: { start: "running", cancel: "cancelled", interrupt: "interrupted" },
  running: { complete: "done", fail: "failed", cancel: "cancelled", interrupt: "interrupted" },
  done: {},
  failed: {},
  cancelled: {},
  interrupted: {},
}

/** Returns the job after `event`. Throws IllegalJobTransition when the status does not allow it. */
export function applyJobEvent(job: Job, event: JobEvent, now: string): Job {
  if (event.type === "progress") {
    if (job.status !== "running") throw new IllegalJobTransition(job.status, event.type)
    return { ...job, charsReceived: event.charsReceived, updatedAt: now }
  }
  const status = NEXT_STATUS[job.status][event.type]
  if (!status) throw new IllegalJobTransition(job.status, event.type)
  const next = { ...job, status, updatedAt: now }
  switch (event.type) {
    case "complete":
      return { ...next, chatId: event.chatId, usage: event.usage, error: null }
    case "fail":
      return { ...next, error: event.error }
    default:
      return next
  }
}

export const isCancellable = (status: JobStatus): boolean => status === "queued" || status === "running"

export const isRetryable = (status: JobStatus): boolean =>
  status === "failed" || status === "cancelled" || status === "interrupted"

/** Failed, cancelled and interrupted jobs can be dismissed. Done jobs are chats, so they are never dismissed here. */
export const isDismissable = isRetryable

export const isUnfinished = (status: JobStatus): boolean => status === "queued" || status === "running"
