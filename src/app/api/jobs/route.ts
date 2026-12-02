import { z } from "zod"

import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { getJobService } from "@/lib/jobs/service"

const bodySchema = z.object({
  sourceId: z.string().min(1).max(200),
  profileId: z.string().min(1).max(200).optional(),
  model: z.string().trim().min(1).max(200).optional(),
})

export async function POST(req: Request): Promise<Response> {
  const body = await readJsonBody(req)
  if (!body.ok) return body.response
  const parsed = bodySchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Invalid request.")

  const result = await getJobService().submit(parsed.data)
  if (!result.ok) return jsonError(result.status, result.error)
  return Response.json({ ok: true, job: result.value }, { status: result.status })
}

export async function GET(): Promise<Response> {
  const jobs = await getJobService().list()
  return Response.json({ ok: true, jobs })
}
