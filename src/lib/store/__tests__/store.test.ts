import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

type Store = {
  sources: typeof import("../sources")
  settings: typeof import("../settings")
  chats: typeof import("../chats")
}

let dataDir: string
let store: Store

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-store-"))
  process.env.DATA_DIR = dataDir
  store = {
    sources: await import("../sources"),
    settings: await import("../settings"),
    chats: await import("../chats"),
  }
})

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

const sourceInput = (title: string) => ({
  kind: "web" as const,
  url: "https://example.com/a",
  canonicalUrl: "https://example.com/a",
  title,
  author: null,
  text: `Body of ${title}`,
})

describe("id guard", () => {
  it("rejects traversal ids", async () => {
    expect(await store.sources.getSource("../x")).toBeNull()
    expect(await store.sources.getSourceText("../../settings")).toBeNull()
    expect(await store.chats.getChat("../x")).toBeNull()
  })
})

describe("sources", () => {
  it("round-trips create, get, text and list newest first", async () => {
    const first = await store.sources.createSource(sourceInput("First"))
    await new Promise((resolve) => setTimeout(resolve, 5))
    const second = await store.sources.createSource(sourceInput("Second"))

    expect(await store.sources.getSource(first.id)).toEqual(first)
    expect(await store.sources.getSourceText(second.id)).toBe("Body of Second")
    expect(first.charCount).toBe("Body of First".length)

    const listed = await store.sources.listSources()
    expect(listed.map((meta) => meta.id)).toEqual([second.id, first.id])
    expect(store.sources.sourceFilename(second)).toBe("second.txt")
  })
})

describe("chats", () => {
  it("creates a chat for a known source and appends messages", async () => {
    const source = await store.sources.createSource(sourceInput("Chatty"))
    const chat = await store.chats.createChat({ sourceId: source.id, title: "Chatty" })
    const message = { id: "m1", role: "user" as const, content: "Hi", createdAt: new Date().toISOString() }

    const updated = await store.chats.appendMessages(chat.id, [message])
    expect(updated.messages).toEqual([message])
    expect((await store.chats.getChat(chat.id))?.messages).toHaveLength(1)
    expect((await store.chats.listChats()).map((c) => c.id)).toContain(chat.id)
  })

  it("writes a new chat with its messages in one go", async () => {
    const source = await store.sources.createSource(sourceInput("OneWrite"))
    const id = "11111111-2222-4333-8444-555555555555"
    const message = { id: "m1", role: "assistant" as const, content: "Done", createdAt: new Date().toISOString() }
    await store.chats.createChat({ id, sourceId: source.id, title: "OneWrite", messages: [message] })
    expect((await store.chats.getChat(id))?.messages).toEqual([message])
  })

  it("keeps every message when appends run concurrently", async () => {
    const source = await store.sources.createSource(sourceInput("Concurrent"))
    const chat = await store.chats.createChat({ sourceId: source.id, title: "Concurrent" })
    const message = (index: number) => ({
      id: `c${index}`,
      role: "user" as const,
      content: `message ${index}`,
      createdAt: new Date().toISOString(),
    })

    await Promise.all(Array.from({ length: 10 }, (_, index) => store.chats.appendMessages(chat.id, [message(index)])))
    expect((await store.chats.getChat(chat.id))?.messages).toHaveLength(10)
  })

  it("skips a corrupt source instead of failing the whole list", async () => {
    const good = await store.sources.createSource(sourceInput("Healthy"))
    const badId = "22222222-3333-4444-8555-666666666666"
    await mkdir(path.join(dataDir, "sources", badId), { recursive: true })
    await writeFile(path.join(dataDir, "sources", badId, "meta.json"), "{not json")

    expect(await store.sources.getSource(badId)).toBeNull()
    expect((await store.sources.listSources()).map((meta) => meta.id)).toContain(good.id)
    expect((await store.sources.listSources()).map((meta) => meta.id)).not.toContain(badId)
  })

  it("refuses a chat for an unknown source", async () => {
    await expect(store.chats.createChat({ sourceId: "00000000-0000-4000-8000-000000000000", title: "x" })).rejects.toThrow()
  })
})

describe("settings", () => {
  beforeEach(() => {
    process.env.LLM_BASE_URL = "http://env.example/v1"
    process.env.LLM_API_KEY = "sk-env-secret-key-1234"
    process.env.LLM_MODEL = "env-model"
  })

  it("merges stored settings over environment defaults", async () => {
    const before = await store.settings.getSettings()
    expect(before.baseUrl).toBe("http://env.example/v1")
    expect(before.model).toBe("env-model")
    expect(before.summaryLength).toBe("medium")
    expect(before.language).toBe("auto")

    await store.settings.saveSettings({ model: "stored-model", summaryLength: "long" })
    const after = await store.settings.getSettings()
    expect(after.model).toBe("stored-model")
    expect(after.summaryLength).toBe("long")
    expect(after.baseUrl).toBe("http://env.example/v1")
  })

  it("rejects a non-http base URL", async () => {
    await expect(store.settings.saveSettings({ baseUrl: "ftp://example.com" })).rejects.toThrow()
    await expect(store.settings.saveSettings({ baseUrl: "not a url" })).rejects.toThrow()
  })

  it("keeps the stored key for any value that still contains a mask character", async () => {
    await store.settings.saveSettings({ apiKey: "sk-keep-this-key-5555" })
    await store.settings.saveSettings({ apiKey: "sk-old…5555" })
    expect((await store.settings.getSettings()).apiKey).toBe("sk-keep-this-key-5555")

    await store.settings.saveSettings({ apiKey: "••••••••" })
    expect((await store.settings.getSettings()).apiKey).toBe("sk-keep-this-key-5555")

    await store.settings.saveSettings({ apiKey: "sk-another-full-key-7777" })
    expect((await store.settings.getSettings()).apiKey).toBe("sk-another-full-key-7777")
  })

  it("keeps the stored key when the masked value is echoed back", async () => {
    const masked = store.settings.toPublicSettings(await store.settings.getSettings()).apiKey
    expect(masked).not.toContain("env-secret")

    await store.settings.saveSettings({ apiKey: "sk-new-replacement-key-9999" })
    expect((await store.settings.getSettings()).apiKey).toBe("sk-new-replacement-key-9999")

    const echoed = store.settings.maskApiKey("sk-new-replacement-key-9999")
    await store.settings.saveSettings({ apiKey: echoed, model: "m2" })
    const after = await store.settings.getSettings()
    expect(after.apiKey).toBe("sk-new-replacement-key-9999")
    expect(after.model).toBe("m2")
  })
})
