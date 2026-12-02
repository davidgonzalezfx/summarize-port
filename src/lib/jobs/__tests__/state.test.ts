import { describe, expect, it } from "vitest"

import { applyJobEvent, IllegalJobTransition, isCancellable, isDismissable, isRetryable } from "../state"
import type { Job, JobStatus } from "../types"

const NOW = "2026-12-02T10:00:00.000Z"
const usage = { profileId: "p1", model: "m", inputTokens: 10, outputTokens: 5, costUsd: null }

const jobWith = (status: JobStatus): Job => ({
  id: "00000000-0000-4000-8000-000000000001",
  sourceId: "00000000-0000-4000-8000-000000000002",
  profileId: "p1",
  model: "m",
  snapshot: { id: "p1", name: "P", baseUrl: "https://x.example/v1", apiKey: "", model: "m", inputPricePerMTok: null, outputPricePerMTok: null },
  status,
  charsReceived: 0,
  chatId: null,
  supersededBy: null,
  error: null,
  usage: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  updatedAt: "2026-12-02T09:00:00.000Z",
})

describe("applyJobEvent", () => {
  it("walks queued, running, done and records the chat and usage", () => {
    const running = applyJobEvent(jobWith("queued"), { type: "start" }, NOW)
    expect(running.status).toBe("running")

    const done = applyJobEvent(running, { type: "complete", chatId: "chat-1", usage }, NOW)
    expect(done).toMatchObject({ status: "done", chatId: "chat-1", usage, updatedAt: NOW })
  })

  it("records progress only while running", () => {
    const progressed = applyJobEvent(jobWith("running"), { type: "progress", charsReceived: 42 }, NOW)
    expect(progressed).toMatchObject({ status: "running", charsReceived: 42 })
    expect(() => applyJobEvent(jobWith("queued"), { type: "progress", charsReceived: 1 }, NOW)).toThrow(
      IllegalJobTransition,
    )
  })

  it("stores the error on failure", () => {
    const failed = applyJobEvent(jobWith("running"), { type: "fail", error: "Try again." }, NOW)
    expect(failed).toMatchObject({ status: "failed", error: "Try again." })
  })

  it("rejects illegal transitions", () => {
    expect(() => applyJobEvent(jobWith("done"), { type: "start" }, NOW)).toThrow(IllegalJobTransition)
    expect(() => applyJobEvent(jobWith("cancelled"), { type: "complete", chatId: "c", usage }, NOW)).toThrow(
      IllegalJobTransition,
    )
    expect(() => applyJobEvent(jobWith("queued"), { type: "complete", chatId: "c", usage }, NOW)).toThrow(
      IllegalJobTransition,
    )
    expect(() => applyJobEvent(jobWith("failed"), { type: "cancel" }, NOW)).toThrow(IllegalJobTransition)
    expect(() => applyJobEvent(jobWith("interrupted"), { type: "fail", error: "x" }, NOW)).toThrow(
      IllegalJobTransition,
    )
  })

  it("cancels queued and running jobs, and interrupts unfinished ones", () => {
    expect(applyJobEvent(jobWith("queued"), { type: "cancel" }, NOW).status).toBe("cancelled")
    expect(applyJobEvent(jobWith("running"), { type: "cancel" }, NOW).status).toBe("cancelled")
    expect(applyJobEvent(jobWith("running"), { type: "interrupt" }, NOW).status).toBe("interrupted")
    expect(() => applyJobEvent(jobWith("done"), { type: "interrupt" }, NOW)).toThrow(IllegalJobTransition)
  })

  it("does not change the input job", () => {
    const before = jobWith("queued")
    applyJobEvent(before, { type: "start" }, NOW)
    expect(before.status).toBe("queued")
  })
})

describe("status predicates", () => {
  it("allows cancel only for queued and running", () => {
    expect(isCancellable("queued")).toBe(true)
    expect(isCancellable("running")).toBe(true)
    expect(isCancellable("failed")).toBe(false)
    expect(isCancellable("done")).toBe(false)
  })

  it("allows retry and dismiss only for failed, cancelled and interrupted", () => {
    for (const status of ["failed", "cancelled", "interrupted"] as const) {
      expect(isRetryable(status)).toBe(true)
      expect(isDismissable(status)).toBe(true)
    }
    for (const status of ["queued", "running", "done"] as const) {
      expect(isRetryable(status)).toBe(false)
      expect(isDismissable(status)).toBe(false)
    }
  })
})
