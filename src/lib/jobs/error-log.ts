/** Name, message and HTTP status only. Provider errors can carry the request URL or key, so nothing else is logged. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error"
  const status = "statusCode" in error && typeof error.statusCode === "number" ? ` (HTTP ${error.statusCode})` : ""
  return `${error.name}: ${error.message}${status}`
}
