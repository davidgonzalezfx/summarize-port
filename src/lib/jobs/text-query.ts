import { z } from "zod"

export const textQuerySchema = z.object({
  offset: z
    .string()
    .regex(/^\d{1,15}$/)
    .default("0")
    .transform(Number),
})

/** Parses `?offset=N`. A missing offset means 0. Returns null for anything that is not a whole number. */
export function parseTextQuery(searchParams: URLSearchParams): { offset: number } | null {
  const raw = searchParams.get("offset")
  const parsed = textQuerySchema.safeParse({ offset: raw ?? undefined })
  return parsed.success ? parsed.data : null
}
