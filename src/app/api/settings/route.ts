import { NextResponse } from "next/server"
import { ZodError } from "zod"

import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { getSettings, saveSettings, toPublicSettings } from "@/lib/store/settings"

export async function GET() {
  return NextResponse.json(toPublicSettings(await getSettings()))
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  try {
    const saved = await saveSettings(body.data)
    return NextResponse.json(toPublicSettings(saved))
  } catch (error) {
    if (error instanceof ZodError) return jsonError(400, "Invalid settings")
    return jsonError(500, "Could not save settings")
  }
}
