import type { PublicJob } from "@/lib/jobs/types"

import { isActiveJob } from "./job-status"
import { toStepperState, type StepperState } from "./stepper-state"

export type JobPageState = {
  /** The job is queued or running, so live text is shown and polled. */
  live: boolean
  cancellable: boolean
  /** Set only for a done job, which links to the saved chat. */
  chatId: string | null
  stepper: StepperState
}

export function toJobPageState(job: PublicJob): JobPageState {
  const live = isActiveJob(job.status)
  return {
    live,
    cancellable: live,
    chatId: job.status === "done" ? job.chatId : null,
    stepper: toStepperState(job, false),
  }
}
