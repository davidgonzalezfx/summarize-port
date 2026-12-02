import { randomUUID } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { MockLanguageModelV3 } from "ai/test"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import type { ResolvedProfile } from "../../store/types"

type Modules = {
  service: typeof import("../service")
  store: typeof import("../store")
  state: typeof import("../state")
  chats: typeof import("../../store/chats")
  sources: typeof import("../../store/sources")
}

let dataDir: string
let modules: Modules

const profile: ResolvedProfile = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Test",
  baseUrl: "http://localhost:4000/v1",
  apiKey: "",
  model: "fake-model",
  inputPricePerMTok: 2,
  outputPricePerMTok: 4,
}

const usage = {
  inputTokens: { total: 12, noCache: 12, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 7, text: 7, reasoning: undefined },
}

type Part = Record<string, unknown>

const streamOf = (parts: Part[]) =>
  new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(part)
      controller.close()
    },
  })

const answerParts = (text: string): Part[] => [
  { type: "stream-start", warnings: [] },
  { type: "text-start", id: "t" },
  { type: "text-delta", id: "t", delta: text },
  { type: "text-end", id: "t" },
  { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage },
]

/** A model whose answer is produced by `parts` (or an error when `parts` is null). */
const modelAnswering = (parts: Part[]) =>
  new MockLanguageModelV3({ doStream: async () => ({ stream: streamOf(parts) }) })

async function waitFor(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 3000
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for the condition")
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

async function addSource(title: string) {
  return modules.sources.createSource({
    kind: "web",
    url: "https://example.com/a",
    canonicalUrl: "https://example.com/a",
    title,
    author: null,
    text: `Body of ${title}`,
  })
}

function makeService(overrides: Parameters<typeof modules.service.createJobService>[0]) {
  return modules.service.createJobService({
    concurrency: 2,
    resolveProfile: async () => profile,
    getSettings: async () => ({
      summaryLength: "medium",
      language: "auto",
      systemPrompt: "Be brief.",
      sourceCache: { enabled: true, reuseDays: 7, failureHours: 6 },
    }),
    ...overrides,
  })
}

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-jobs-"))
  process.env.DATA_DIR = dataDir
  modules = {
    service: await import("../service"),
    store: await import("../store"),
    state: await import("../state"),
    chats: await import("../../store/chats"),
    sources: await import("../../store/sources"),
  }
})

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

describe("job service", () => {
  it("turns a finished summary into a chat with usage and marks the job done", async () => {
    const service = makeService({ createModel: () => modelAnswering(answerParts("A short summary.")) })
    const source = await addSource("First")

    const submitted = await service.submit({ sourceId: source.id })
    expect(submitted.ok).toBe(true)
    if (!submitted.ok) return
    expect(submitted.value.model).toBe("fake-model")

    await waitFor(() => isDone(service, submitted.value.id))
    expect(await statusOf(service, submitted.value.id)).toBe("done")

    const [chat] = await modules.chats.listChats()
    expect(chat?.messages.map((message) => message.role)).toEqual(["user", "assistant"])
    expect(chat?.messages[1]).toMatchObject({
      content: "A short summary.",
      usage: { profileId: profile.id, model: "fake-model", inputTokens: 12, outputTokens: 7, costUsd: 0.000052 },
    })
    expect(await service.list()).toEqual([])
  })

  it("fails with the model message and saves nothing when the answer is empty", async () => {
    const service = makeService({ createModel: () => modelAnswering(answerParts("   ")) })
    const source = await addSource("Empty")
    const submitted = await service.submit({ sourceId: source.id })
    if (!submitted.ok) throw new Error("submit failed")

    await waitFor(() => isStatus(service, submitted.value.id, "failed"))
    const failed = await service.get(submitted.value.id)
    expect(failed).toMatchObject({ ok: true, value: { error: "The model did not return an answer. Try again.", chatId: null } })
    expect(await modules.chats.listChats()).toEqual([])
  })

  it("never persists partial text when the stream fails midway", async () => {
    const parts = [...answerParts("Half a sent").slice(0, 3), { type: "error", error: new Error("socket closed") }]
    const service = makeService({ createModel: () => modelAnswering(parts) })
    const source = await addSource("Broken")
    const submitted = await service.submit({ sourceId: source.id })
    if (!submitted.ok) throw new Error("submit failed")

    await waitFor(() => isStatus(service, submitted.value.id, "failed"))
    expect(await modules.chats.listChats()).toEqual([])
  })

  it("runs no more than JOB_CONCURRENCY jobs at once and starts queued jobs as slots free up", async () => {
    let active = 0
    let maxActive = 0
    const releases: Array<() => void> = []
    const model = new MockLanguageModelV3({
      doStream: async () => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise<void>((resolve) => releases.push(resolve))
        active -= 1
        return { stream: streamOf(answerParts("ok")) }
      },
    })
    const service = makeService({ concurrency: 2, createModel: () => model })
    const ids: string[] = []
    for (let index = 0; index < 4; index += 1) {
      const source = await addSource(`Many ${index}`)
      const result = await service.submit({ sourceId: source.id })
      if (!result.ok) throw new Error("submit failed")
      ids.push(result.value.id)
    }

    await waitFor(async () => releases.length === 2)
    expect(maxActive).toBe(2)
    expect(await statusOf(service, ids[2])).toBe("queued")

    releases.splice(0).forEach((release) => release())
    await waitFor(async () => releases.length === 2)
    releases.splice(0).forEach((release) => release())
    await waitFor(() => isDone(service, ids[3]))
    expect(maxActive).toBe(2)
  })

  it("cancels a running job, aborts its model call, and lets the next queued job run", async () => {
    let calls = 0
    const createModel = () => {
      calls += 1
      if (calls > 1) return modelAnswering(answerParts("second"))
      return new MockLanguageModelV3({
        doStream: async ({ abortSignal }) => ({
          stream: new ReadableStream({
            start(controller) {
              controller.enqueue({ type: "stream-start", warnings: [] })
              abortSignal?.addEventListener("abort", () => controller.error(new Error("aborted")))
            },
          }),
        }),
      })
    }
    const service = makeService({ concurrency: 1, createModel })
    const source = await addSource("Cancel")
    const first = await service.submit({ sourceId: source.id })
    if (!first.ok) throw new Error("submit failed")
    await waitFor(() => isStatus(service, first.value.id, "running"))

    const second = await service.submit({ sourceId: (await addSource("Cancel next")).id })
    if (!second.ok) throw new Error("submit failed")
    expect(await service.cancel(first.value.id)).toMatchObject({ ok: true, value: { status: "cancelled" } })

    await waitFor(() => isDone(service, second.value.id))
    expect(await statusOf(service, first.value.id)).toBe("cancelled")
    expect(await modules.chats.listChats()).toHaveLength(1)
  })

  it("cancels a queued job without running it", async () => {
    let calls = 0
    const model = new MockLanguageModelV3({
      doStream: async () => {
        calls += 1
        return { stream: streamOf(answerParts("only once")) }
      },
    })
    const service = makeService({ concurrency: 1, createModel: () => model })
    const first = await service.submit({ sourceId: (await addSource("Queued")).id })
    const second = await service.submit({ sourceId: (await addSource("Queued next")).id })
    if (!first.ok || !second.ok) throw new Error("submit failed")

    const cancelled = await service.cancel(second.value.id)
    expect(cancelled).toMatchObject({ ok: true, value: { status: "cancelled" } })
    await waitFor(() => isDone(service, first.value.id))
    expect(calls).toBe(1)
  })

  it("refuses to cancel a finished job", async () => {
    const service = makeService({ createModel: () => modelAnswering(answerParts("done")) })
    const source = await addSource("Finished")
    const submitted = await service.submit({ sourceId: source.id })
    if (!submitted.ok) throw new Error("submit failed")
    await waitFor(() => isDone(service, submitted.value.id))

    expect(await service.cancel(submitted.value.id)).toMatchObject({ ok: false, status: 409 })
  })

  it("retry creates a new job from the same source and profile and keeps the old one", async () => {
    let calls = 0
    const service = makeService({
      createModel: () => {
        calls += 1
        return calls === 1
          ? modelAnswering([{ type: "stream-start", warnings: [] }, { type: "error", error: new Error("down") }])
          : modelAnswering(answerParts("second try"))
      },
    })
    const source = await addSource("Retry")
    const first = await service.submit({ sourceId: source.id })
    if (!first.ok) throw new Error("submit failed")
    await waitFor(() => isStatus(service, first.value.id, "failed"))

    const retried = await service.retry(first.value.id)
    if (!retried.ok) throw new Error("retry failed")
    expect(retried.value.id).not.toBe(first.value.id)
    expect(retried.value).toMatchObject({ sourceId: source.id, profileId: profile.id, model: "fake-model" })

    await waitFor(() => isDone(service, retried.value.id))
    expect(await statusOf(service, first.value.id)).toBe("failed")
  })

  it("marks jobs left running or queued by an earlier process as interrupted on startup", async () => {
    const source = await addSource("Earlier")
    const earlier = await modules.store.createJob({ sourceId: source.id, profileId: profile.id, model: "m", snapshot: profile })
    await modules.store.updateJob(earlier.id, (job) =>
      modules.state.applyJobEvent(job, { type: "start" }, new Date().toISOString()),
    )
    const queued = await modules.store.createJob({ sourceId: source.id, profileId: profile.id, model: "m", snapshot: profile })

    const service = makeService({ createModel: () => modelAnswering(answerParts("fresh")) })
    const listed = await service.list()
    expect(listed.map((job) => [job.id, job.status]).sort()).toEqual(
      [
        [earlier.id, "interrupted"],
        [queued.id, "interrupted"],
      ].sort(),
    )

    const retried = await service.retry(earlier.id)
    expect(retried).toMatchObject({ ok: true, value: { sourceId: source.id, status: "queued" } })
    if (!retried.ok) throw new Error("retry failed")
    await waitFor(() => isDone(service, retried.value.id))
    expect(await service.dismiss(earlier.id)).toMatchObject({ ok: true, value: null })
    expect(await service.get(earlier.id)).toMatchObject({ ok: false, status: 404 })
  })

  it("refuses a second job for a source that already has a queued or running one", async () => {
    const gate = gateModel()
    const service = makeService({ concurrency: 1, createModel: () => gate.model })
    const source = await addSource("Twice")
    const first = await service.submit({ sourceId: source.id })
    if (!first.ok) throw new Error("submit failed")

    expect(await service.submit({ sourceId: source.id })).toMatchObject({ ok: false, status: 409 })
    gate.open()
    await waitFor(() => isDone(service, first.value.id))
    const again = await service.submit({ sourceId: source.id })
    expect(again).toMatchObject({ ok: true, status: 202 })
    if (again.ok) await waitFor(() => isDone(service, again.value.id))
  })

  it("returns the same retry job when a failed job is retried again", async () => {
    const gate = gateModel()
    let calls = 0
    const service = makeService({
      createModel: () => {
        calls += 1
        return calls === 1 ? modelAnswering([{ type: "stream-start", warnings: [] }, { type: "error", error: new Error("down") }]) : gate.model
      },
    })
    const source = await addSource("Again")
    const failed = await service.submit({ sourceId: source.id })
    if (!failed.ok) throw new Error("submit failed")
    await waitFor(() => isStatus(service, failed.value.id, "failed"))

    const firstRetry = await service.retry(failed.value.id)
    const secondRetry = await service.retry(failed.value.id)
    if (!firstRetry.ok) throw new Error("retry failed")
    expect(firstRetry).toMatchObject({ ok: true, status: 202 })
    expect(secondRetry).toMatchObject({ ok: true, status: 200, value: { id: firstRetry.value.id } })
    gate.open()
    await waitFor(() => isDone(service, firstRetry.value.id))
  })

  it("runs a queued job with the endpoint it was submitted with", async () => {
    const gate = gateModel()
    const original = { ...profile, baseUrl: "https://old.example.com/v1", apiKey: "sk-old-key-1234567890" }
    let current = original
    const seen: Array<{ baseUrl: string; apiKey: string }> = []
    const service = makeService({
      concurrency: 1,
      resolveProfile: async () => current,
      createModel: (endpoint) => {
        seen.push({ baseUrl: endpoint.baseUrl, apiKey: endpoint.apiKey })
        return gate.model
      },
    })
    const running = await service.submit({ sourceId: (await addSource("Running")).id })
    const queued = await service.submit({ sourceId: (await addSource("Queued")).id })
    if (!running.ok || !queued.ok) throw new Error("submit failed")

    current = { ...original, baseUrl: "https://new.example.com/v1", apiKey: "sk-new-key-1234567890" }
    gate.open()
    await waitFor(() => isDone(service, queued.value.id))
    expect(seen).toEqual([
      { baseUrl: original.baseUrl, apiKey: original.apiKey },
      { baseUrl: original.baseUrl, apiKey: original.apiKey },
    ])
    expect(JSON.stringify(await service.list())).not.toContain("sk-old-key")
  })

  it("keeps token counts and cost null when the provider does not report them", async () => {
    const unreported = {
      inputTokens: { total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
      outputTokens: { total: 7, text: 7, reasoning: undefined },
    }
    const parts = answerParts("Short.").map((part) => (part.type === "finish" ? { ...part, usage: unreported } : part))
    const service = makeService({ createModel: () => modelAnswering(parts) })
    const submitted = await service.submit({ sourceId: (await addSource("Unreported")).id })
    if (!submitted.ok) throw new Error("submit failed")

    await waitFor(() => isDone(service, submitted.value.id))
    const [chat] = await modules.chats.listChats()
    expect(chat?.messages[1]?.usage).toMatchObject({ inputTokens: null, outputTokens: 7, costUsd: null })
  })

  it("removes the chat a running job reserved when the job is interrupted on startup", async () => {
    const source = await addSource("Orphan")
    const chatId = randomUUID()
    await modules.chats.createChat({ id: chatId, sourceId: source.id, title: "Orphan" })
    const job = await modules.store.createJob({ sourceId: source.id, profileId: profile.id, model: "m", snapshot: profile })
    await modules.store.updateJob(job.id, (current) => ({
      ...modules.state.applyJobEvent(current, { type: "start" }, new Date().toISOString()),
      chatId,
    }))

    const service = makeService({ createModel: () => modelAnswering(answerParts("fresh")) })
    expect(await service.get(job.id)).toMatchObject({ ok: true, value: { status: "interrupted", chatId: null } })
    expect(await modules.chats.getChat(chatId)).toBeNull()
    const retried = await service.retry(job.id)
    expect(retried).toMatchObject({ ok: true, status: 202 })
    if (retried.ok) await waitFor(() => isDone(service, retried.value.id))
  })

  it("refuses to dismiss an unfinished job and reports unknown ids as not found", async () => {
    const service = makeService({ createModel: () => modelAnswering(answerParts("ok")) })
    expect(await service.get("not-a-uuid")).toMatchObject({ ok: false, status: 404 })
    expect(await service.dismiss("00000000-0000-4000-8000-000000000009")).toMatchObject({ ok: false, status: 404 })
    expect(await service.submit({ sourceId: "00000000-0000-4000-8000-000000000009" })).toMatchObject({
      ok: false,
      status: 404,
    })
  })
})

/** A model whose answer waits until `open` is called. */
function gateModel() {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const model = new MockLanguageModelV3({
    doStream: async () => {
      await gate
      return { stream: streamOf(answerParts("ok")) }
    },
  })
  return { model, open: () => release() }
}

async function statusOf(service: ReturnType<typeof makeService>, id: string): Promise<string | null> {
  const result = await service.get(id)
  return result.ok ? result.value.status : null
}

/** A finished job is removed, so a job that cannot be found has finished. */
async function isDone(service: ReturnType<typeof makeService>, id: string): Promise<boolean> {
  return (await statusOf(service, id)) === "done"
}

async function isStatus(service: ReturnType<typeof makeService>, id: string, status: string): Promise<boolean> {
  return (await statusOf(service, id)) === status
}
