import { NextResponse } from "next/server"

import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { getActiveProfileId, listProfiles, saveProfile, toPublicProfile } from "@/lib/store/profiles"
import { ProfileCreateSchema } from "@/lib/store/profile-schema"

export async function GET() {
  const [profiles, activeProfileId] = await Promise.all([listProfiles(), getActiveProfileId()])
  return NextResponse.json({ ok: true, profiles: profiles.map(toPublicProfile), activeProfileId })
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = ProfileCreateSchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid profile")
  try {
    const profile = await saveProfile(parsed.data)
    return NextResponse.json({ ok: true, profile: toPublicProfile(profile) }, { status: 201 })
  } catch {
    return jsonError(500, "Could not save the profile")
  }
}
