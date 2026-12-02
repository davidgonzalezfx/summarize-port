import { describe, expect, it } from "vitest"

import type { JobStatus } from "@/lib/jobs/types"

import { IDLE_LIST_POLL_MS, jobListPollInterval } from "../poll-interval"

const jobsWith = (...statuses: JobStatus[]) => statuses.map((status) => ({ status }))

describe("jobListPollInterval", () => {
  it("polls every 10 seconds when there are no jobs", () => {
    expect(jobListPollInterval([])).toBe(10000)
  })

  it("polls every second while a job is queued", () => {
    expect(jobListPollInterval(jobsWith("queued"))).toBe(1000)
  })

  it("polls every second while a job is running, even next to failed ones", () => {
    expect(jobListPollInterval(jobsWith("failed", "running"))).toBe(1000)
  })

  it("polls every 10 seconds when no job is active", () => {
    expect(jobListPollInterval(jobsWith("failed", "cancelled", "interrupted"))).toBe(IDLE_LIST_POLL_MS)
  })
})
