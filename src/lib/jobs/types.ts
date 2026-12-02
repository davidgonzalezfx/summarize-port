import type { Profile, Usage } from "../store/types"

export type JobStatus = "queued" | "running" | "done" | "failed" | "cancelled" | "interrupted"

/**
 * A summary run. Persisted as data/jobs/<id>.json. `snapshot` is the profile as it was at submit time,
 * including the API key, so later edits do not change a queued run. It is never sent to the browser.
 * `chatId` is reserved before the chat is written, so an interruption can remove an orphaned chat.
 */
export type Job = {
  id: string
  sourceId: string
  profileId: string
  model: string
  snapshot: Profile
  status: JobStatus
  charsReceived: number
  chatId: string | null
  /** Set on a failed, cancelled or interrupted job once a retry has been queued for it. */
  supersededBy: string | null
  error: string | null
  usage: Usage | null
  createdAt: string
  updatedAt: string
}

/** A job as the API and the UI see it. Built field by field, so internal fields never leave the server. */
export type PublicJob = Pick<
  Job,
  | "id"
  | "sourceId"
  | "profileId"
  | "model"
  | "status"
  | "charsReceived"
  | "chatId"
  | "error"
  | "usage"
  | "createdAt"
  | "updatedAt"
>

export function toPublicJob(job: Job): PublicJob {
  return {
    id: job.id,
    sourceId: job.sourceId,
    profileId: job.profileId,
    model: job.model,
    status: job.status,
    charsReceived: job.charsReceived,
    chatId: job.status === "done" ? job.chatId : null,
    error: job.error,
    usage: job.usage,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }
}
