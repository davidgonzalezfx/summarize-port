import { z } from "zod"
import { extractSource } from "@/lib/extract"
import { ExtractionError } from "@/lib/extract/errors"
import { createSource } from "@/lib/store/sources"
import { jsonError, readJsonBody } from "@/app/api/_lib/http"

const bodySchema = z.object({
  url: z.string().trim().min(1).max(2000),
})

export async function POST(req: Request): Promise<Response> {
  const body = await readJsonBody(req)
  if (!body.ok) return body.response
  const parsed = bodySchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Enter a valid URL.")

  try {
    const extracted = await extractSource(parsed.data.url)
    const source = await createSource(extracted)
    return Response.json({ ok: true, source })
  } catch (error) {
    if (error instanceof ExtractionError) return jsonError(422, error.message)
    console.error("POST /api/sources failed:", error)
    return jsonError(500, "Could not save this source. Try again.")
  }
}
