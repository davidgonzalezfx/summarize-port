import { NextResponse } from "next/server"

import { listModels } from "@/lib/llm"
import { resolveProfile } from "@/lib/store/profiles"

import { jsonError } from "./http"

/** Model ids for one profile, or the active one. Errors come back as `ok: false` with HTTP 200, as the settings UI expects. */
export async function modelsResponse(profileId?: string): Promise<Response> {
  try {
    const models = await listModels(await resolveProfile(profileId))
    return NextResponse.json({ ok: true, models })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list models"
    return jsonError(200, message)
  }
}
