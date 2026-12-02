import { z } from "zod"

const errorBodySchema = z.object({ ok: z.literal(false), error: z.string() })

const modelsResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), models: z.array(z.string()) }),
  z.object({ ok: z.literal(false), error: z.string() }),
])

export type ModelListResult = { ok: true; models: string[] } | { ok: false; error: string }

export async function postJson(url: string, body: unknown): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error("Could not reach the server. Check that it is running and try again.")
  }
}

/** Returns the server's `{ ok: false, error }` message, or the fallback when the body is not one. */
export async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => null))
  return parsed.success ? parsed.data.error : fallback
}

/** Loads the endpoint's model ids from /api/models. Never throws. */
export async function fetchModels(): Promise<ModelListResult> {
  try {
    const response = await fetch("/api/models", { cache: "no-store" })
    const parsed = modelsResponseSchema.safeParse(await response.json().catch(() => null))
    if (!parsed.success) return { ok: false, error: "The model list could not be read." }
    if (!parsed.data.ok) return { ok: false, error: parsed.data.error }
    if (parsed.data.models.length === 0) return { ok: false, error: "The endpoint returned no models." }
    return { ok: true, models: parsed.data.models }
  } catch {
    return { ok: false, error: "The model list could not be loaded." }
  }
}
