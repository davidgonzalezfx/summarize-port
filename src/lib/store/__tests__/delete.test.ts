import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

let dataDir: string
let chats: typeof import("../chats")
let sources: typeof import("../sources")
let cascade: typeof import("../delete")
let sourceIndex: typeof import("../source-index")

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-delete-"))
  process.env.DATA_DIR = dataDir
  chats = await import("../chats")
  sources = await import("../sources")
  cascade = await import("../delete")
  sourceIndex = await import("../source-index")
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

describe("deleteChat", () => {
  it("removes the summary and keeps its source", async () => {
    const source = await sources.createSource(sourceInput("Keep me"))
    const chat = await chats.createChat({ sourceId: source.id, title: "Summary" })

    expect(await chats.deleteChat(chat.id)).toBe(true)
    expect(await chats.getChat(chat.id)).toBeNull()
    expect(await sources.getSource(source.id)).not.toBeNull()
  })

  it("returns false for unknown or invalid ids", async () => {
    expect(await chats.deleteChat("00000000-0000-4000-8000-000000000000")).toBe(false)
    expect(await chats.deleteChat("../escape")).toBe(false)
  })
})

describe("deleteSourceWithChats", () => {
  it("removes the source and every summary built from it, but no others", async () => {
    const doomed = await sources.createSource(sourceInput("Doomed"))
    const other = await sources.createSource(sourceInput("Other"))
    const doomedChat = await chats.createChat({ sourceId: doomed.id, title: "Doomed summary" })
    const otherChat = await chats.createChat({ sourceId: other.id, title: "Other summary" })

    expect(await cascade.deleteSourceWithChats(doomed.id)).toBe(true)

    expect(await sources.getSource(doomed.id)).toBeNull()
    expect(await sources.getSourceText(doomed.id)).toBeNull()
    expect(await chats.getChat(doomedChat.id)).toBeNull()
    expect(await sources.getSource(other.id)).not.toBeNull()
    expect(await chats.getChat(otherChat.id)).not.toBeNull()
  })

  it("returns false when the source does not exist", async () => {
    expect(await cascade.deleteSourceWithChats("00000000-0000-4000-8000-000000000000")).toBe(false)
  })

  it("removes the source's cache entries so the next submit fetches again", async () => {
    const source = await sources.createSource(sourceInput("Cached"))
    await sourceIndex.recordSource("web:https://example.com/a", source.id)

    await cascade.deleteSourceWithChats(source.id)

    expect(await sourceIndex.readCacheEntry("web:https://example.com/a")).toBeUndefined()
  })
})
