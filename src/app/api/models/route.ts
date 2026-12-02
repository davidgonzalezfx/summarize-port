import { NextResponse } from "next/server"

import { jsonError } from "@/app/api/_lib/http"
import { listModels } from "@/lib/llm"
import { getSettings } from "@/lib/store/settings"

export async function GET() {
  try {
    const models = await listModels(await getSettings())
    return NextResponse.json({ ok: true, models })
  } catch (error) {
    // The settings UI reads `ok: false` from a 200 body, so this failure is deliberately not an HTTP error.
    const message = error instanceof Error ? error.message : "Could not list models"
    return jsonError(200, message)
  }
}
