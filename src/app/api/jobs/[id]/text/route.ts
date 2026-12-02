import { jsonError } from "@/app/api/_lib/http"
import { readLiveText } from "@/lib/jobs/live-text"
import { getJobService } from "@/lib/jobs/service"
import { parseTextQuery } from "@/lib/jobs/text-query"

type Params = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Params): Promise<Response> {
  const { id } = await params
  const query = parseTextQuery(new URL(request.url).searchParams)
  if (!query) return jsonError(400, "offset must be a whole number.")

  const result = await getJobService().get(id)
  if (!result.ok) return jsonError(result.status, result.error)
  return Response.json({
    ok: true,
    text: readLiveText(id, query.offset) ?? "",
    offset: query.offset,
    status: result.value.status,
  })
}
