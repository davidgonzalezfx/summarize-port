import { createLlm } from "../llm"
import { deleteChat, getChat } from "../store/chats"
import { ProfileError, resolveProfile } from "../store/profiles"
import { createSerialQueue } from "../store/serial-queue"
import { getSettings } from "../store/settings"
import { getSource } from "../store/sources"
import type { Profile } from "../store/types"

import { describeError } from "./error-log"
import { createInProcessRunner, parseConcurrency, type JobRunner } from "./runner"
import { runJob, type RunDeps } from "./run-job"
import { applyJobEvent, IllegalJobTransition, isDismissable, isRetryable, isUnfinished, type JobEvent } from "./state"
import { createJob, deleteJob, getJob, listJobs, updateJob } from "./store"
import { toPublicJob, type Job, type PublicJob } from "./types"

export type ServiceResult<T> = { ok: true; status: number; value: T } | { ok: false; status: number; error: string }

export type CreateJobInput = { sourceId: string; profileId?: string; model?: string }

export type JobService = {
  list(): Promise<PublicJob[]>
  get(id: string): Promise<ServiceResult<PublicJob>>
  submit(input: CreateJobInput): Promise<ServiceResult<PublicJob>>
  cancel(id: string): Promise<ServiceResult<PublicJob>>
  retry(id: string): Promise<ServiceResult<PublicJob>>
  dismiss(id: string): Promise<ServiceResult<null>>
}

/** Everything the service touches outside its own folder. Tests replace these. */
export type JobServiceDeps = RunDeps & {
  concurrency: number
  resolveProfile: (profileId?: string) => Promise<Profile | null>
}

type Context = { deps: JobServiceDeps; runner: JobRunner }

const ok = <T>(value: T, status = 200): ServiceResult<T> => ({ ok: true, status, value })
const fail = (status: number, error: string): ServiceResult<never> => ({ ok: false, status, error })
const notFound = (): ServiceResult<never> => fail(404, "Job not found.")
const now = () => new Date().toISOString()

/** Null for an unknown profile id. Other failures still throw. */
async function findProfile(profileId?: string): Promise<Profile | null> {
  try {
    return await resolveProfile(profileId)
  } catch (error) {
    if (error instanceof ProfileError) return null
    throw error
  }
}

function defaultDeps(): JobServiceDeps {
  return {
    concurrency: parseConcurrency(process.env.JOB_CONCURRENCY),
    createModel: (profile, model) => createLlm({ baseUrl: profile.baseUrl, apiKey: profile.apiKey, model }),
    resolveProfile: findProfile,
    getSettings,
  }
}

async function transition(id: string, event: JobEvent, conflict: string): Promise<ServiceResult<PublicJob>> {
  try {
    const job = await updateJob(id, (current) => applyJobEvent(current, event, now()))
    return job ? ok(toPublicJob(job)) : notFound()
  } catch (error) {
    if (error instanceof IllegalJobTransition) return fail(409, conflict)
    throw error
  }
}

/** Removes the chat a running job reserved, then marks the job interrupted. A chat that cannot be removed is logged by job id. */
async function interruptJob(job: Job): Promise<void> {
  if (job.chatId) {
    await deleteChat(job.chatId).catch(() => console.error(`Could not remove the chat of job ${job.id}`))
  }
  await updateJob(job.id, (current) => applyJobEvent(current, { type: "interrupt" }, now()))
}

const DONE_JOB_KEEP_MS = 24 * 60 * 60 * 1000

function isOlderThan(timestamp: string, ms: number): boolean {
  return Date.now() - Date.parse(timestamp) > ms
}

/** Runs once per server start. Old done jobs are removed, and queued or running jobs become interrupted. Never throws. */
async function cleanUpEarlierJobs(): Promise<void> {
  try {
    for (const job of await listJobs()) {
      try {
        if (job.status === "done" && isOlderThan(job.updatedAt, DONE_JOB_KEEP_MS)) await deleteJob(job.id)
        else if (isUnfinished(job.status)) await interruptJob(job)
      } catch {
        console.error(`Could not clean up job ${job.id}`)
      }
    }
  } catch (error) {
    console.error("Could not clean up jobs from an earlier run:", describeError(error))
  }
}

/** Refuses a second queued or running job for one source. Only called inside the submit queue. */
async function hasUnfinishedJob(sourceId: string): Promise<boolean> {
  return (await listJobs()).some((job) => job.sourceId === sourceId && isUnfinished(job.status))
}

/** Only called inside the submit queue, so the duplicate check and the write cannot interleave with another submit. */
async function submitLocked({ deps, runner }: Context, input: CreateJobInput): Promise<ServiceResult<PublicJob>> {
  const source = await getSource(input.sourceId)
  if (!source) return fail(404, "Source not found.")
  const profile = await deps.resolveProfile(input.profileId)
  if (!profile) return fail(404, "Profile not found.")
  const model = input.model ?? profile.model
  if (model === "") return fail(400, "Choose a model for this profile first.")
  if (await hasUnfinishedJob(source.id)) return fail(409, "This source already has a summary in progress.")

  const job = await createJob({ sourceId: source.id, profileId: profile.id, model, snapshot: profile })
  runner.start(job)
  return ok(toPublicJob(job), 202)
}

/** Only called inside the submit queue. A failed job is superseded once; a second retry gets the same new job. */
async function retryLocked(context: Context, id: string): Promise<ServiceResult<PublicJob>> {
  const job = await getJob(id)
  if (!job) return notFound()
  if (!isRetryable(job.status)) return fail(409, "Only failed, cancelled or interrupted jobs can be retried.")
  if (job.supersededBy) {
    const retried = await getJob(job.supersededBy)
    return retried ? ok(toPublicJob(retried)) : fail(409, "This job was already retried.")
  }
  if (job.chatId && (await getChat(job.chatId))) {
    return fail(409, "This summary was already saved. Open it from the recent list.")
  }

  const submitted = await submitLocked(context, { sourceId: job.sourceId, profileId: job.profileId, model: job.model })
  if (!submitted.ok) return submitted
  await updateJob(id, (current) => ({ ...current, supersededBy: submitted.value.id }))
  return submitted
}

/** The job service. Built once per server process by getJobService; tests build their own with fakes. */
export function createJobService(overrides: Partial<JobServiceDeps> = {}): JobService {
  const deps: JobServiceDeps = { ...defaultDeps(), ...overrides }
  const runner = createInProcessRunner({
    concurrency: deps.concurrency,
    run: (job, signal) => runJob(job, signal, deps),
  })
  const context: Context = { deps, runner }
  // Requests await this, so no request sees a stale "running" job.
  const ready = cleanUpEarlierJobs()
  const submitQueue = createSerialQueue()

  return {
    async list() {
      await ready
      return (await listJobs()).filter((job) => job.status !== "done").map(toPublicJob)
    },
    async get(id) {
      await ready
      const job = await getJob(id)
      return job ? ok(toPublicJob(job)) : notFound()
    },
    async submit(input) {
      await ready
      return submitQueue(() => submitLocked(context, input))
    },
    async cancel(id) {
      await ready
      const result = await transition(id, { type: "cancel" }, "Only queued or running jobs can be cancelled.")
      if (result.ok) runner.cancel(id)
      return result
    },
    async retry(id) {
      await ready
      return submitQueue(() => retryLocked(context, id))
    },
    async dismiss(id) {
      await ready
      const job = await getJob(id)
      if (!job) return notFound()
      if (!isDismissable(job.status)) return fail(409, "Only failed, cancelled or interrupted jobs can be dismissed.")
      await deleteJob(id)
      return ok(null)
    },
  }
}

const SERVICE_KEY = "summarizerJobService"

/**
 * One service per server process, kept on globalThis so dev hot reloads do not start a second runner.
 * Assumes one long-running Node process: the queue, duplicate checks and runner live in memory.
 * On Vercel, startup cleanup runs per instance, and runs stop when the function freezes.
 */
export function getJobService(): JobService {
  const holder = globalThis as unknown as { [SERVICE_KEY]?: JobService }
  holder[SERVICE_KEY] ??= createJobService()
  return holder[SERVICE_KEY]
}
