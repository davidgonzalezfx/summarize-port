import { readBytesCapped } from "../../../lib/read-bytes"

export const MAX_JSON_BODY_BYTES = 64 * 1024

export function jsonError(status: number, error: string): Response {
  return Response.json({ ok: false, error }, { status })
}

/** Body-less POSTS have no content type to check, so the browser's Sec-Fetch-Site header is required instead. */
export function rejectCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site")
  return site === "same-origin" || site === "none" ? null : jsonError(403, "Cross-site requests are not allowed.")
}

export type JsonBodyResult = { ok: true; data: unknown } | { ok: false; response: Response }

const isJsonContentType = (value: string | null): boolean =>
  value?.split(";")[0]?.trim().toLowerCase() === "application/json"

/**
 * Reads a JSON request body with a byte cap. Returns 415 for other content types and 413 when the
 * body is larger than `maxBytes`. Malformed JSON yields `data: null` so each route reports its own error.
 */
export async function readJsonBody(request: Request, maxBytes: number = MAX_JSON_BODY_BYTES): Promise<JsonBodyResult> {
  if (!isJsonContentType(request.headers.get("content-type"))) {
    return { ok: false, response: jsonError(415, "Content-Type must be application/json.") }
  }
  const tooLarge = { ok: false as const, response: jsonError(413, "Request body is too large.") }
  const declared = Number(request.headers.get("content-length"))
  if (Number.isFinite(declared) && declared > maxBytes) return tooLarge

  const bytes = await readBytesCapped(request.body, maxBytes)
  if (!bytes) return tooLarge
  try {
    return { ok: true, data: JSON.parse(new TextDecoder().decode(bytes)) }
  } catch {
    return { ok: true, data: null }
  }
}
