import { describe, expect, it } from "vitest"

import type { JobStatus, PublicJob } from "@/lib/jobs/types"

import { phaseLabel, toStepperState } from "../stepper-state"

function job(status: JobStatus, overrides: Partial<PublicJob> = {}): PublicJob {
  return {
    id: "job-1",
    sourceId: "source-1",
    profileId: "profile-1",
    model: "model-a",
    status,
    charsReceived: 0,
    chatId: null,
    error: null,
    usage: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  }
}

function states(result: ReturnType<typeof toStepperState>): string[] {
  return result.steps.map((step) => `${step.id}:${step.state}`)
}

describe("toStepperState", () => {
  it("shows extraction in progress before a job exists", () => {
    const result = toStepperState(null, true)
    expect(states(result)).toEqual(["extract:current", "summarize:pending", "save:pending"])
    expect(result.working).toBe(false)
  })

  it("marks extraction done once the job exists and says the job is waiting", () => {
    const result = toStepperState(job("queued"), false)
    expect(states(result)).toEqual(["extract:done", "summarize:current", "save:pending"])
    expect(result.detail).toBe("Waiting for a free slot.")
    expect(result.working).toBe(true)
  })

  it("reports the characters received while running, with no percentage", () => {
    const result = toStepperState(job("running", { charsReceived: 1200 }), false)
    expect(states(result)).toEqual(["extract:done", "summarize:current", "save:pending"])
    expect(result.detail).toBe("1200 characters received")
    expect(result.detail).not.toContain("%")
    expect(result.working).toBe(true)
  })

  it("marks every step done when the job is done", () => {
    const result = toStepperState(job("done", { chatId: "chat-1" }), false)
    expect(states(result)).toEqual(["extract:done", "summarize:done", "save:done"])
    expect(result.problem).toBeNull()
    expect(result.canRetry).toBe(false)
  })

  it("shows the job's error and offers a retry when it failed", () => {
    const result = toStepperState(job("failed", { error: "The model timed out." }), false)
    expect(states(result)).toEqual(["extract:done", "summarize:failed", "save:pending"])
    expect(result.problem).toBe("The model timed out.")
    expect(result.canRetry).toBe(true)
    expect(result.working).toBe(false)
  })

  it("uses a fixed message when a failed job has no error text", () => {
    expect(toStepperState(job("failed"), false).problem).toBe("Could not summarize this source. Try again.")
  })

  it("explains a cancelled job and offers a retry", () => {
    const result = toStepperState(job("cancelled"), false)
    expect(result.problem).toBe("This summary was cancelled.")
    expect(result.canRetry).toBe(true)
  })

  it("explains an interrupted job and offers a retry", () => {
    const result = toStepperState(job("interrupted"), false)
    expect(result.problem).toBe("Summary was interrupted. Retry to run it again.")
    expect(result.canRetry).toBe(true)
  })
})

describe("phaseLabel", () => {
  it("names the step that is in progress", () => {
    expect(phaseLabel(toStepperState(job("running", { charsReceived: 900 }), false))).toBe("Summarizing")
    expect(phaseLabel(toStepperState(null, true))).toBe("Extracting")
  })

  it("names the save step once the job is done", () => {
    expect(phaseLabel(toStepperState(job("done", { chatId: "chat-1" }), false))).toBe("Saved")
  })

  it("is empty when nothing runs and nothing finished", () => {
    expect(phaseLabel(toStepperState(null, false))).toBe("")
    expect(phaseLabel(toStepperState(job("failed", { error: "x" }), false))).toBe("")
  })
})
