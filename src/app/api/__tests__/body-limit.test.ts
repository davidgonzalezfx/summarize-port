import { describe, expect, it } from "vitest"
import { readJsonBody } from "../_lib/http"

const jsonRequest = (body: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  })

describe("readJsonBody", () => {
  it("parses a JSON body within the cap", async () => {
    const result = await readJsonBody(jsonRequest('{"a":1}'), 100)
    expect(result).toEqual({ ok: true, data: { a: 1 } })
  })

  it("returns null data for malformed JSON so the route reports its own error", async () => {
    expect(await readJsonBody(jsonRequest("{nope"), 100)).toEqual({ ok: true, data: null })
  })

  it("rejects a non-JSON content type with 415", async () => {
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: '{"a":1}',
    })
    const result = await readJsonBody(request, 100)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.response.status).toBe(415)
  })

  it("accepts a JSON content type with parameters", async () => {
    const result = await readJsonBody(jsonRequest("{}", { "Content-Type": "application/json; charset=utf-8" }), 100)
    expect(result.ok).toBe(true)
  })

  it("rejects a declared length over the cap with 413", async () => {
    const result = await readJsonBody(jsonRequest("{}", { "Content-Length": "500" }), 100)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.response.status).toBe(413)
  })

  it("rejects an undeclared body that grows past the cap with 413", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const chunk = new TextEncoder().encode("x".repeat(60))
        controller.enqueue(chunk)
        controller.enqueue(chunk)
        controller.close()
      },
    })
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit)
    const result = await readJsonBody(request, 100)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.response.status).toBe(413)
  })
})
