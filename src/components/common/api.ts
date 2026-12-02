import { z } from "zod"

import type { SettingsDraft } from "@/components/settings/draft"
import type { PublicSettings, RawFileSummary } from "@/lib/store/types"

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

/** Sends DELETE and throws a user-readable error when the server refuses. */
export async function deleteResource(url: string): Promise<void> {
  const res = await fetch(url, { method: "DELETE" })
  if (!res.ok) throw new Error("Could not delete. Try again.")
}

export async function fetchSettings(): Promise<PublicSettings> {
  const response = await fetch("/api/settings", { cache: "no-store" })
  if (!response.ok) throw new Error("Could not load settings.")
  return (await response.json()) as PublicSettings
}

export async function saveSettingsRequest(draft: SettingsDraft): Promise<PublicSettings> {
  let response: Response
  try {
    response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    })
  } catch {
    throw new Error("Could not save settings. Check that the server is running.")
  }
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not save settings"))
  return (await response.json()) as PublicSettings
}

export async function fetchRawFiles(): Promise<RawFileSummary[]> {
  const res = await fetch("/api/raw", { cache: "no-store" })
  if (!res.ok) throw new Error(String(res.status))
  return (await res.json()) as RawFileSummary[]
}

export async function fetchRawText(id: string): Promise<string> {
  const res = await fetch(`/api/raw/${id}`, { cache: "no-store" })
  if (!res.ok) throw new Error(String(res.status))
  return res.text()
}
