import { jsonError } from "@/app/api/_lib/http"
import { getJobService } from "@/lib/jobs/service"

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params): Promise<Response> {
  const { id } = await params
  const result = await getJobService().get(id)
  if (!result.ok) return jsonError(result.status, result.error)
  return Response.json({ ok: true, job: result.value })
}

export async function DELETE(_request: Request, { params }: Params): Promise<Response> {
  const { id } = await params
  const result = await getJobService().dismiss(id)
  if (!result.ok) return jsonError(result.status, result.error)
  return Response.json({ ok: true })
}
