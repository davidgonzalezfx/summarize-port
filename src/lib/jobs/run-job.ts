import { randomUUID } from "node:crypto"

import type { LanguageModel } from "ai"

import { newMessage, SUMMARY_REQUEST } from "../../app/api/_lib/chat"
import type { Profile, Settings, Usage } from "../store/types"
import { createChat, deleteChat } from "../store/chats"
import { getSource, getSourceText } from "../store/sources"

import { describeError } from "./error-log"
import { appendLiveText, finishLiveText, startLiveText } from "./live-text"
import { applyJobEvent, IllegalJobTransition, type JobEvent } from "./state"
import { updateJob } from "./store"
import { FAILED_MESSAGE, runSummary } from "./summary-run"
import { throttle } from "./throttle"
import { toUsage } from "./usage"
import type { Job } from "./types"

const PROGRESS_INTERVAL_MS = 500
/** A model call that has not finished after this long fails, so a hung upstream frees its slot. */
export const MODEL_TIMEOUT_MS = 10 * 60 * 1000
const SAVE_FAILED_MESSAGE = "Could not save the summary. Try again."

export type RunDeps = {
  createModel: (profile: Profile, model: string) => LanguageModel
  getSettings: () => Promise<Settings>
}

/** A failure with a message that is safe to show the user. Other errors get the generic message. */
class JobError extends Error {}

type Outcome = { title: string; answer: string; usage: Usage }

const now = () => new Date().toISOString()

/** Applies an event, returning false when the store refuses it or fails. Failures are logged by job id only. */
async function tryTransition(id: string, event: JobEvent): Promise<boolean> {
  try {
    return (await updateJob(id, (job) => applyJobEvent(job, event, now()))) !== null
  } catch (error) {
    if (!(error instanceof IllegalJobTransition)) console.error(`Could not update job ${id}`)
    return false
  }
}

async function generate(job: Job, signal: AbortSignal, deps: RunDeps, onProgress: (chars: number) => void): Promise<Outcome> {
  const [source, text, settings] = await Promise.all([
    getSource(job.sourceId),
    getSourceText(job.sourceId),
    deps.getSettings(),
  ])
  if (!source || text === null) throw new JobError("Source not found.")

  const outcome = await runSummary({
    model: deps.createModel(job.snapshot, job.model),
    source,
    text,
    settings,
    signal: AbortSignal.any([signal, AbortSignal.timeout(MODEL_TIMEOUT_MS)]),
    onDelta: (delta) => appendLiveText(job.id, delta),
    onProgress,
  })
  return { title: outcome.title, answer: outcome.answer, usage: toUsage(job.snapshot, job.model, outcome.usage) }
}

/** Writes the chat, then marks the job done. The chat id is recorded on the job before the chat is written. */
async function saveOutcome(job: Job, outcome: Outcome): Promise<void> {
  const chatId = randomUUID()
  try {
    await updateJob(job.id, (current) => ({ ...current, chatId }))
    await createChat({
      id: chatId,
      sourceId: job.sourceId,
      title: outcome.title,
      messages: [
        newMessage("user", SUMMARY_REQUEST),
        { ...newMessage("assistant", outcome.answer), usage: outcome.usage },
      ],
    })
  } catch {
    console.error(`Could not save the summary for job ${job.id}`)
    await tryTransition(job.id, { type: "fail", error: SAVE_FAILED_MESSAGE })
    return
  }
  await recordCompletion(job.id, chatId, outcome.usage)
}

async function recordCompletion(jobId: string, chatId: string, usage: Usage): Promise<void> {
  try {
    await updateJob(jobId, (current) => applyJobEvent(current, { type: "complete", chatId, usage }, now()))
  } catch (error) {
    if (error instanceof IllegalJobTransition) {
      // Cancelled while the chat was being written: the chat must not outlive a cancelled job.
      await deleteChat(chatId)
      return
    }
    console.error(`Could not record the result of job ${jobId}`)
    await tryTransition(jobId, { type: "fail", error: SAVE_FAILED_MESSAGE })
    return
  }
}

/** The whole life of one run after it leaves the queue. Every store write for the job happens here. */
export async function runJob(job: Job, signal: AbortSignal, deps: RunDeps): Promise<void> {
  if (!(await tryTransition(job.id, { type: "start" }))) return
  startLiveText(job.id)
  try {
    await execute(job, signal, deps)
  } finally {
    finishLiveText(job.id)
  }
}

async function execute(job: Job, signal: AbortSignal, deps: RunDeps): Promise<void> {
  const onProgress = throttle(
    (charsReceived: number) => void tryTransition(job.id, { type: "progress", charsReceived }),
    PROGRESS_INTERVAL_MS,
  )

  let outcome: Outcome
  try {
    outcome = await generate(job, signal, deps, onProgress)
  } catch (error) {
    if (!signal.aborted) {
      console.error(`Job ${job.id} did not finish: ${describeError(error)}`)
      await tryTransition(job.id, { type: "fail", error: error instanceof JobError ? error.message : FAILED_MESSAGE })
    }
    return
  }
  if (signal.aborted) return
  await saveOutcome(job, outcome)
}
