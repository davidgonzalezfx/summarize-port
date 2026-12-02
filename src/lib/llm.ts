import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { z } from "zod"

import type { Settings } from "./store/types"

type LlmSettings = Pick<Settings, "baseUrl" | "apiKey" | "model">

const MODELS_TIMEOUT_MS = 10_000

/** The API key is a Bearer token, so redirects are refused rather than followed to another host. */
const noRedirectFetch: typeof fetch = (input, init) => fetch(input, { ...init, redirect: "error" })

const ModelsResponseSchema = z.object({
  data: z.array(z.object({ id: z.string() })),
})

/** Chat model for an OpenAI-compatible endpoint, for use with `streamText`. */
export function createLlm(settings: LlmSettings) {
  const provider = createOpenAICompatible({
    name: "llm",
    baseURL: settings.baseUrl.replace(/\/+$/, ""),
    apiKey: settings.apiKey || undefined,
    fetch: noRedirectFetch,
  })
  return provider(settings.model)
}

/** Model ids from `GET {baseUrl}/models`, sorted. Throws a readable Error on failure. */
export async function listModels(settings: Pick<Settings, "baseUrl" | "apiKey">): Promise<string[]> {
  const url = `${settings.baseUrl.replace(/\/+$/, "")}/models`
  const headers: Record<string, string> = settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}

  let response: Response
  try {
    response = await noRedirectFetch(url, { headers, signal: AbortSignal.timeout(MODELS_TIMEOUT_MS) })
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(`Model list timed out after ${MODELS_TIMEOUT_MS / 1000}s`)
    }
    throw new Error("Could not reach the LLM endpoint")
  }

  if (!response.ok) {
    throw new Error(`Model list request failed with HTTP ${response.status}`)
  }

  const parsed = ModelsResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) {
    throw new Error("Unexpected response from the models endpoint")
  }
  return parsed.data.data.map((model) => model.id).sort((a, b) => a.localeCompare(b))
}
