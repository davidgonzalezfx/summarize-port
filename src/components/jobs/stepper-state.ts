import type { JobStatus, PublicJob } from "@/lib/jobs/types"

export type StepId = "extract" | "summarize" | "save"
export type StepState = "pending" | "current" | "done" | "failed"

export type StepperState = {
  steps: { id: StepId; label: string; state: StepState }[]
  /** The queue position or the characters received so far. Null when there is nothing to say. */
  detail: string | null
  /** Why the job stopped. Shown with a Retry button when `canRetry` is true. */
  problem: string | null
  canRetry: boolean
  /** Shows an indeterminate bar. The answer length is unknown, so there is no percentage. */
  working: boolean
}

type StoppedStatus = Extract<JobStatus, "failed" | "cancelled" | "interrupted">

const STOPPED_MESSAGE: Record<StoppedStatus, string> = {
  failed: "Could not summarize this source. Try again.",
  cancelled: "This summary was cancelled.",
  interrupted: "Summary was interrupted. Retry to run it again.",
}

/** Maps the current job (or the extraction that has no job yet) to what the summarize stepper shows. */
export function toStepperState(job: PublicJob | null, extracting: boolean): StepperState {
  if (job === null) {
    return idle(extracting ? "current" : "pending")
  }
  switch (job.status) {
    case "queued":
      return working("done", "Waiting for a free slot.")
    case "running":
      return working("done", `${job.charsReceived} characters received`)
    case "done":
      return { steps: steps("done", "done", "done"), detail: null, problem: null, canRetry: false, working: false }
    case "failed":
    case "cancelled":
    case "interrupted":
      return {
        steps: steps("done", "failed", "pending"),
        detail: null,
        problem: job.error ?? STOPPED_MESSAGE[job.status],
        canRetry: true,
        working: false,
      }
  }
}

/** The phase a screen reader announces when it changes. Empty while nothing is running or finished. */
export function phaseLabel(state: StepperState): string {
  const current = state.steps.find((step) => step.state === "current")
  if (current) return current.label
  const last = state.steps[state.steps.length - 1]
  return last.state === "done" ? last.label : ""
}

function idle(extract: StepState): StepperState {
  return { steps: steps(extract, "pending", "pending"), detail: null, problem: null, canRetry: false, working: false }
}

function working(extract: StepState, detail: string): StepperState {
  return { steps: steps(extract, "current", "pending"), detail, problem: null, canRetry: false, working: true }
}

function steps(extract: StepState, summarize: StepState, save: StepState): StepperState["steps"] {
  return [
    { id: "extract", label: "Extracting", state: extract },
    { id: "summarize", label: "Summarizing", state: summarize },
    { id: "save", label: "Saved", state: save },
  ]
}
