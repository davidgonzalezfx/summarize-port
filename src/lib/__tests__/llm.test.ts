import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { listModels } from "../llm"

const fetchMock = vi.fn<(input: string | URL, init?: RequestInit) => Promise<Response>>()
const settings = { baseUrl: "https://llm.example.com/v1/", apiKey: "" }

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

describe("listModels", () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("returns sorted model ids from the endpoint without a trailing slash", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [{ id: "zeta" }, { id: "alpha" }] }))
    await expect(listModels(settings)).resolves.toEqual(["alpha", "zeta"])
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://llm.example.com/v1/models")
  })

  it("sends the API key as a bearer token when one is set", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [] }))
    await listModels({ ...settings, apiKey: "sk-test" })
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ Authorization: "Bearer sk-test" })
  })

  it("reports the HTTP status when the endpoint refuses the request", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 401))
    await expect(listModels(settings)).rejects.toThrow("Model list request failed with HTTP 401")
  })

  it("reports a timeout in seconds", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" })
    fetchMock.mockRejectedValue(timeout)
    await expect(listModels(settings)).rejects.toThrow("Model list timed out after 10s")
  })

  it("reports other network failures as unreachable", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))
    await expect(listModels(settings)).rejects.toThrow("Could not reach the LLM endpoint")
  })

  it("reports a body that is not a model list", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ models: [] }))
    await expect(listModels(settings)).rejects.toThrow("Unexpected response from the models endpoint")
  })

  it("reports a body that is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }))
    await expect(listModels(settings)).rejects.toThrow("Unexpected response from the models endpoint")
  })
})
