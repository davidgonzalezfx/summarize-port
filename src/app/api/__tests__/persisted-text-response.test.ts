import type { TextStreamPart, ToolSet } from "ai"
import { describe, expect, it, vi } from "vitest"
import { persistedTextResponse } from "../_lib/stream"

type Source = Parameters<typeof persistedTextResponse>[0]

async function* partsOf(parts: object[]): AsyncGenerator<TextStreamPart<ToolSet>> {
  for (const part of parts) yield part as TextStreamPart<ToolSet>
}

const delta = (text: string) => ({ type: "text-delta", id: "1", text })
const finish = { type: "finish", finishReason: "stop", rawFinishReason: "stop", totalUsage: {} }

/** A fake model result whose full stream yields the given parts, in order. */
const modelWith = (...parts: object[]): Source => ({ fullStream: partsOf(parts) }) as unknown as Source

describe("persistedTextResponse", () => {
  it("streams the text and persists the full answer before the body closes", async () => {
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(modelWith(delta("Hello"), delta(", world"), finish), persist)

    expect(await response.text()).toBe("Hello, world")
    expect(persist).toHaveBeenCalledWith("Hello, world")
  })

  it("passes through custom headers", async () => {
    const response = await persistedTextResponse(modelWith(delta("x"), finish), async () => {}, { "x-chat-id": "abc" })
    expect(response.headers.get("x-chat-id")).toBe("abc")
  })

  it("responds 502 and persists nothing when the model fails before any text", async () => {
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(
      modelWith({ type: "error", error: new Error("upstream 500") }),
      persist,
    )

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ ok: false, error: "The model did not return an answer. Try again." })
    expect(persist).not.toHaveBeenCalled()
  })

  it("responds 502 for an empty answer that finished", async () => {
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(modelWith(delta("  \n"), finish), persist)
    expect(response.status).toBe(502)
    expect(persist).not.toHaveBeenCalled()
  })

  it("errors the body and persists nothing when the stream stops before a finish part", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(modelWith(delta("Partial")), persist)
    await expect(response.text()).rejects.toThrow()
    expect(persist).not.toHaveBeenCalled()
  })

  it("errors the body and persists nothing when the model fails mid-answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(
      modelWith(delta("Partial "), { type: "error", error: new Error("connection reset") }),
      persist,
    )

    expect(response.status).toBe(200)
    await expect(response.text()).rejects.toThrow()
    expect(persist).not.toHaveBeenCalled()
  })

  it("errors the body and persists nothing when generation is aborted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(modelWith(delta("Partial"), { type: "abort" }), persist)

    await expect(response.text()).rejects.toThrow()
    expect(persist).not.toHaveBeenCalled()
  })

  it("does not persist when the client cancels the body", async () => {
    const persist = vi.fn(async () => {})
    const response = await persistedTextResponse(modelWith(delta("one"), delta("two"), finish), persist)
    const reader = response.body!.getReader()
    await reader.read()
    await reader.cancel()
    expect(persist).not.toHaveBeenCalled()
  })
})
