import { NextResponse } from "next/server"
import { z } from "zod"

import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { ProfileError, setActiveProfile } from "@/lib/store/profiles"

const ActiveProfileSchema = z.object({ id: z.string() }).strict()

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = ActiveProfileSchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Invalid profile id")
  try {
    await setActiveProfile(parsed.data.id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof ProfileError) return jsonError(404, error.message)
    return jsonError(500, "Could not change the active profile")
  }
}
