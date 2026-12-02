import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

let dataDir: string
let sources: typeof import("../sources")

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-save-"))
  process.env.DATA_DIR = dataDir
  sources = await import("../sources")
})

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

const extracted = (text: string) => ({
  kind: "web" as const,
  url: "https://example.com/a",
  canonicalUrl: "https://example.com/a",
  title: "A",
  author: null,
  text,
})

describe("saveExtractedSource", () => {
  it("creates a new source when there is no id", async () => {
    const source = await sources.saveExtractedSource(null, extracted("first"))
    expect(await sources.getSource(source.id)).toEqual(source)
  })

  it("refreshes the text in place when the source still exists", async () => {
    const original = await sources.createSource(extracted("old text"))
    const saved = await sources.saveExtractedSource(original.id, extracted("new text"))

    expect(saved.id).toBe(original.id)
    expect(await sources.getSourceText(original.id)).toBe("new text")
  })

  it("creates a new source instead of recreating a deleted one", async () => {
    const original = await sources.createSource(extracted("gone soon"))
    await sources.deleteSourceFiles(original.id)

    const saved = await sources.saveExtractedSource(original.id, extracted("fetched during delete"))

    expect(saved.id).not.toBe(original.id)
    expect(await sources.getSource(original.id)).toBeNull()
    expect(await sources.getSourceText(saved.id)).toBe("fetched during delete")
  })
})
