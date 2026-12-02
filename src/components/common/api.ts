import { z } from "zod"

import type { SettingsDraft } from "@/components/settings/draft"
import type { ProfileCreateInput, ProfilePatchInput } from "@/lib/store/profile-schema"
import type { PublicJob } from "@/lib/jobs/types"
import type { PriceSuggestion } from "@/lib/pricing/suggest"
import type { PublicProfile, PublicSettings, RawFileSummary } from "@/lib/store/types"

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

/** Loads one saved profile's model ids. Never throws. */
export async function fetchProfileModels(profileId: string): Promise<ModelListResult> {
  return fetchModelList(`/api/profiles/${encodeURIComponent(profileId)}/models`)
}

async function fetchModelList(url: string): Promise<ModelListResult> {
  try {
    const response = await fetch(url, { cache: "no-store" })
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

export type ProfileList = { profiles: PublicProfile[]; activeProfileId: string }

export async function fetchProfiles(): Promise<ProfileList> {
  const response = await fetch("/api/profiles", { cache: "no-store" })
  if (!response.ok) throw new Error("Could not load profiles.")
  const body = (await response.json()) as ProfileList
  return { profiles: body.profiles, activeProfileId: body.activeProfileId }
}

/** Makes a profile the one used for new summaries and chats. */
export async function activateProfile(id: string): Promise<void> {
  let response: Response
  try {
    response = await fetch("/api/profiles/active", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
  } catch {
    throw new Error("Could not change the profile. Check that the server is running.")
  }
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not change the profile."))
}

/** Creates a profile when `id` is absent, otherwise patches it. Throws the server's message on refusal. */
export async function saveProfileRequest(
  input: ProfileCreateInput | ProfilePatchInput,
  id?: string,
): Promise<PublicProfile> {
  let response: Response
  try {
    response = await fetch(id ? `/api/profiles/${encodeURIComponent(id)}` : "/api/profiles", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
  } catch {
    throw new Error("Could not save the profile. Check that the server is running.")
  }
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not save the profile."))
  return ((await response.json()) as { profile: PublicProfile }).profile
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

const usageSchema = z.object({
  profileId: z.string(),
  model: z.string(),
  inputTokens: z.number().nullable(),
  outputTokens: z.number().nullable(),
  costUsd: z.number().nullable(),
})

const publicJobSchema: z.ZodType<PublicJob> = z.object({
  id: z.string(),
  sourceId: z.string(),
  profileId: z.string(),
  model: z.string(),
  status: z.enum(["queued", "running", "done", "failed", "cancelled", "interrupted"]),
  charsReceived: z.number(),
  chatId: z.string().nullable(),
  error: z.string().nullable(),
  usage: usageSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

const jobResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), job: publicJobSchema }),
  errorBodySchema,
])

const jobsResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), jobs: z.array(publicJobSchema) }),
  errorBodySchema,
])

/** Reads a job from a response body, using the fallback when the body is not a job. */
async function readJob(response: Response, fallback: string): Promise<PublicJob> {
  const parsed = jobResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new Error(fallback)
  if (!parsed.data.ok) throw new Error(parsed.data.error)
  return parsed.data.job
}

/** Jobs that are queued or running, plus failed, cancelled or interrupted ones not yet dismissed. Newest first. */
export async function fetchJobs(): Promise<PublicJob[]> {
  const response = await fetch("/api/jobs", { cache: "no-store" })
  const parsed = jobsResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new Error("Could not load summaries.")
  if (!parsed.data.ok) throw new Error(parsed.data.error)
  return parsed.data.jobs
}

export async function fetchJob(id: string): Promise<PublicJob> {
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, { cache: "no-store" })
  return readJob(response, "Could not load this summary.")
}

/** Starts a summary job for a saved source. Without a model, the profile's model is used. */
export async function createJob(input: { sourceId: string; model?: string }): Promise<PublicJob> {
  const response = await postJson("/api/jobs", input)
  return readJob(response, "Could not start the summary. Try again.")
}

export async function cancelJob(id: string): Promise<PublicJob> {
  const response = await postJson(`/api/jobs/${encodeURIComponent(id)}/cancel`, {})
  return readJob(response, "Could not cancel the summary.")
}

export async function retryJob(id: string): Promise<PublicJob> {
  const response = await postJson(`/api/jobs/${encodeURIComponent(id)}/retry`, {})
  return readJob(response, "Could not retry the summary.")
}

export async function dismissJob(id: string): Promise<void> {
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, { method: "DELETE" })
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not dismiss the summary."))
}

const priceSuggestionSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    suggestion: z
      .object({
        provider: z.string(),
        model: z.string(),
        inputPricePerMTok: z.number(),
        outputPricePerMTok: z.number(),
      })
      .nullable(),
  }),
  errorBodySchema,
])

export type PriceSuggestionResult = { ok: true; suggestion: PriceSuggestion | null } | { ok: false; error: string }

/** Looks up a known price for a base URL and model. Never throws. */
export async function fetchPriceSuggestion(baseUrl: string, model: string): Promise<PriceSuggestionResult> {
  try {
    const query = new URLSearchParams({ baseUrl, model })
    const response = await fetch(`/api/pricing/suggest?${query.toString()}`, { cache: "no-store" })
    const parsed = priceSuggestionSchema.safeParse(await response.json().catch(() => null))
    if (!parsed.success) return { ok: false, error: "The price lookup could not be read." }
    return parsed.data.ok ? { ok: true, suggestion: parsed.data.suggestion } : { ok: false, error: parsed.data.error }
  } catch {
    return { ok: false, error: "The price lookup could not be loaded." }
  }
}

/** The text a running job has produced after `offset` characters. Empty once the job is no longer running. */
export async function fetchJobText(id: string, offset: number): Promise<JobText | { ok: false; error: string }> {
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}/text?offset=${offset}`, { cache: "no-store" })
  const parsed = jobTextResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new Error("Could not load the summary text.")
  return parsed.data
}

export type JobText = { ok: true; text: string; offset: number; status: PublicJob["status"] }

const jobTextResponseSchema: z.ZodType<JobText | { ok: false; error: string }> = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    text: z.string(),
    offset: z.number(),
    status: z.enum(["queued", "running", "done", "failed", "cancelled", "interrupted"]),
  }),
  errorBodySchema,
])
