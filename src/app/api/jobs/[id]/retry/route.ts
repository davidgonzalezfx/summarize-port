import { jsonError, rejectCrossSite } from "@/app/api/_lib/http"
import { getJobService } from "@/lib/jobs/service"

type Params = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Params): Promise<Response> {
  const blocked = rejectCrossSite(request)
  if (blocked) return blocked
  const { id } = await params
  const result = await getJobService().retry(id)
  if (!result.ok) return jsonError(result.status, result.error)
  return Response.json({ ok: true, job: result.value }, { status: result.status })
}
