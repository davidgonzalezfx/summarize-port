import { describe, expect, it } from "vitest"
import { readTextStream } from "../read-text-stream"

function responseFrom(chunks: string[]): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body)
}

describe("readTextStream", () => {
  it("returns the full text and reports each accumulated prefix", async () => {
    const seen: string[] = []
    const text = await readTextStream(responseFrom(["## Hel", "lo\n", "- item"]), (value) => seen.push(value))
    expect(text).toBe("## Hello\n- item")
    expect(seen).toEqual(["## Hel", "## Hello\n", "## Hello\n- item"])
  })

  it("decodes multi-byte characters split across chunks", async () => {
    const bytes = new TextEncoder().encode("é€")
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 1))
        controller.enqueue(bytes.slice(1))
        controller.close()
      },
    })
    expect(await readTextStream(new Response(body))).toBe("é€")
  })

  it("returns an empty string for an empty body", async () => {
    expect(await readTextStream(responseFrom([]))).toBe("")
  })

  it("throws when the response has no body", async () => {
    await expect(readTextStream(new Response(null))).rejects.toThrow("empty response")
  })
})
