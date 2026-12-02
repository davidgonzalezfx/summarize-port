import { NextResponse } from "next/server"

import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { ProfilePatchSchema } from "@/lib/store/profile-schema"
import { ProfileError, deleteProfile, toPublicProfile, updateProfile } from "@/lib/store/profiles"

type Params = { params: Promise<{ id: string }> }

const ERROR_STATUS = { not_found: 404, last_profile: 409, invalid_key: 400 } as const

function profileErrorResponse(error: unknown): Response {
  if (error instanceof ProfileError) {
    return jsonError(ERROR_STATUS[error.code], error.message)
  }
  return jsonError(500, "Could not change the profile")
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params
  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = ProfilePatchSchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid profile")
  try {
    const profile = await updateProfile(id, parsed.data)
    return NextResponse.json({ ok: true, profile: toPublicProfile(profile) })
  } catch (error) {
    return profileErrorResponse(error)
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params
  try {
    await deleteProfile(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return profileErrorResponse(error)
  }
}
