import { NextResponse } from "next/server"
import { ZodError } from "zod"

import { readJsonBody } from "@/app/api/_lib/http"
import { getSettings, saveSettings, SettingsPatchSchema, toPublicSettings } from "@/lib/store/settings"

export async function GET() {
  return NextResponse.json(toPublicSettings(await getSettings()))
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = SettingsPatchSchema.safeParse(body.data)
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid settings" }, { status: 400 })
  }
  try {
    const saved = await saveSettings(parsed.data)
    return NextResponse.json(toPublicSettings(saved))
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ ok: false, error: "Invalid settings" }, { status: 400 })
    }
    return NextResponse.json({ ok: false, error: "Could not save settings" }, { status: 500 })
  }
}
