export const MAX_JSON_BODY_BYTES = 64 * 1024

export function jsonError(status: number, error: string): Response {
  return Response.json({ ok: false, error }, { status })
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

  const chunks: Uint8Array[] = []
  let total = 0
  const reader = request.body?.getReader()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return tooLarge
    }
    chunks.push(value)
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder().decode(bytes)) }
  } catch {
    return { ok: true, data: null }
  }
}
