import { describe, expect, it } from "vitest"

import { createInProcessRunner, parseConcurrency } from "../runner"
import { throttle } from "../throttle"
import type { Job } from "../types"

const snapshot = { id: "p", name: "P", baseUrl: "https://x.example/v1", apiKey: "", model: "m", inputPricePerMTok: null, outputPricePerMTok: null }

const fakeJob = (id: string): Job => ({
  id,
  sourceId: "s",
  profileId: "p",
  model: "m",
  snapshot: snapshot,
  status: "queued",
  charsReceived: 0,
  chatId: null,
  supersededBy: null,
  error: null,
  usage: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  updatedAt: "2026-12-02T09:00:00.000Z",
})

/** Work that finishes only when the test calls release(id), or when its signal aborts. */
function controlledWork() {
  const releases = new Map<string, () => void>()
  const started: string[] = []
  let active = 0
  let maxActive = 0
  const run = (job: Job, signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      started.push(job.id)
      active += 1
      maxActive = Math.max(maxActive, active)
      const finish = () => {
        active -= 1
        resolve()
      }
      releases.set(job.id, finish)
      signal.addEventListener("abort", finish)
    })
  return {
    run,
    started,
    release: (id: string) => releases.get(id)?.(),
    get maxActive() {
      return maxActive
    },
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe("in-process runner", () => {
  it("never runs more jobs at once than the concurrency limit", async () => {
    const work = controlledWork()
    const runner = createInProcessRunner({ concurrency: 2, run: work.run })
    for (const id of ["a", "b", "c", "d"]) runner.start(fakeJob(id))
    await tick()

    expect(work.started).toEqual(["a", "b"])
    work.release("a")
    await tick()
    expect(work.started).toEqual(["a", "b", "c"])
    work.release("b")
    work.release("c")
    await tick()
    expect(work.started).toEqual(["a", "b", "c", "d"])
    work.release("d")
    expect(work.maxActive).toBe(2)
  })

  it("removes a queued job on cancel so it never runs", async () => {
    const work = controlledWork()
    const runner = createInProcessRunner({ concurrency: 1, run: work.run })
    runner.start(fakeJob("a"))
    runner.start(fakeJob("b"))
    runner.cancel("b")
    work.release("a")
    await tick()
    expect(work.started).toEqual(["a"])
  })

  it("aborts a running job and frees its slot for the next one", async () => {
    const work = controlledWork()
    const runner = createInProcessRunner({ concurrency: 1, run: work.run })
    runner.start(fakeJob("a"))
    runner.start(fakeJob("b"))
    await tick()
    runner.cancel("a")
    await tick()
    expect(work.started).toEqual(["a", "b"])
  })
})

describe("parseConcurrency", () => {
  it("defaults to 2 and accepts whole numbers from 1 to 16", () => {
    expect(parseConcurrency(undefined)).toBe(2)
    expect(parseConcurrency("")).toBe(2)
    expect(parseConcurrency("0")).toBe(2)
    expect(parseConcurrency("2.5")).toBe(2)
    expect(parseConcurrency("many")).toBe(2)
    expect(parseConcurrency("5")).toBe(5)
    expect(parseConcurrency("99")).toBe(2)
  })
})

describe("throttle", () => {
  it("passes the first value of each window and drops the rest", () => {
    let clock = 0
    const seen: number[] = []
    const write = throttle((value: number) => seen.push(value), 500, () => clock)
    write(1)
    clock = 200
    write(2)
    clock = 500
    write(3)
    clock = 900
    write(4)
    expect(seen).toEqual([1, 3])
  })
})
