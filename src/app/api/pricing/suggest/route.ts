import { z } from "zod"

import { jsonError } from "@/app/api/_lib/http"
import { suggestPrice } from "@/lib/pricing/suggest"

const QuerySchema = z.object({
  baseUrl: z.url().max(2048),
  model: z.string().trim().min(1).max(200),
})

/** Looks up a known price for the base URL's provider and model. Never calls the endpoint itself. */
export async function GET(request: Request) {
  const parsed = QuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!parsed.success) return jsonError(400, "Enter a valid base URL and model.")
  const suggestion = await suggestPrice(parsed.data.baseUrl, parsed.data.model)
  return Response.json({ ok: true, suggestion })
}
