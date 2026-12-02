import { describe, expect, it } from "vitest"

import type { PublicJob } from "@/lib/jobs/types"

import { toJobPageState } from "../job-page-state"

const job = (overrides: Partial<PublicJob>): PublicJob => ({
  id: "00000000-0000-4000-8000-000000000001",
  sourceId: "s",
  profileId: "p",
  model: "m",
  status: "queued",
  charsReceived: 0,
  chatId: null,
  error: null,
  usage: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  updatedAt: "2026-12-02T09:00:00.000Z",
  ...overrides,
})

describe("toJobPageState", () => {
  it("shows live text and Cancel while queued or running", () => {
    for (const status of ["queued", "running"] as const) {
      const state = toJobPageState(job({ status }))
      expect(state.live).toBe(true)
      expect(state.cancellable).toBe(true)
      expect(state.chatId).toBeNull()
    }
  })

  it("links to the chat only when done", () => {
    const state = toJobPageState(job({ status: "done", chatId: "chat-1" }))
    expect(state.live).toBe(false)
    expect(state.cancellable).toBe(false)
    expect(state.chatId).toBe("chat-1")
    expect(state.stepper.steps.every((step) => step.state === "done")).toBe(true)
  })

  it.each(["failed", "cancelled", "interrupted"] as const)("offers Retry and no live text when %s", (status) => {
    const state = toJobPageState(job({ status, error: "Stopped." }))
    expect(state.live).toBe(false)
    expect(state.cancellable).toBe(false)
    expect(state.chatId).toBeNull()
    expect(state.stepper.canRetry).toBe(true)
    expect(state.stepper.problem).toBe("Stopped.")
  })
})
