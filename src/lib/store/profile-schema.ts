import { z } from "zod"

const MASK_CHARACTERS = ["…", "•"]
const MASK_FULL = "••••••••"
const MASK_MIN_KEY_LENGTH = 12
const MASK_SUFFIX_LENGTH = 4
const OPENAI_STYLE_PREFIX = "sk-"

const isLoopbackHost = (host: string): boolean =>
  host === "localhost" || host === "[::1]" || /^127\.\d+\.\d+\.\d+$/.test(host)

/** Private, link-local and unspecified IP literals. Loopback is handled separately. */
function isPrivateIpLiteral(host: string): boolean {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host)
  if (ipv4) {
    const first = Number(ipv4[1])
    const second = Number(ipv4[2])
    return (
      first === 0 ||
      first === 10 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168)
    )
  }
  if (host.startsWith("[")) {
    const address = host.slice(1, -1).toLowerCase()
    return address === "::" || /^f[cd]/.test(address) || /^fe[89ab]/.test(address) || address.startsWith("::ffff:")
  }
  return false
}

/**
 * Accepts an https URL, or an http URL only for loopback (a local OpenAI-compatible server).
 * Rejects embedded credentials and private IP literals. The API key is sent to this URL.
 */
export function isAllowedBaseUrl(value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.username !== "" || url.password !== "") return false
  const host = url.hostname
  if (isPrivateIpLiteral(host)) return false
  if (url.protocol === "https:") return true
  return url.protocol === "http:" && isLoopbackHost(host)
}

/** The UI sends a masked key back unchanged, so a value containing a mask character means "keep the stored key". */
export const hasMaskCharacter = (value: string): boolean => MASK_CHARACTERS.some((mask) => value.includes(mask))

/** Shows enough of a key to recognise it, never the whole key. */
export function maskApiKey(key: string): string {
  if (key.length === 0) return ""
  if (key.length <= MASK_MIN_KEY_LENGTH) return MASK_FULL
  const prefix = key.startsWith(OPENAI_STYLE_PREFIX) ? OPENAI_STYLE_PREFIX : ""
  return `${prefix}…${key.slice(-MASK_SUFFIX_LENGTH)}`
}

const BaseUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isAllowedBaseUrl, "Base URL must be https, or http for localhost. No credentials or private IP addresses.")

const PriceSchema = z.number().finite().min(0).max(1_000_000).nullable()

const profileFields = {
  name: z.string().trim().min(1).max(60),
  baseUrl: BaseUrlSchema,
  model: z.string().trim().max(200),
  inputPricePerMTok: PriceSchema,
  outputPricePerMTok: PriceSchema,
}

/** A new profile must carry a real key, not a masked echo. */
export const ProfileCreateSchema = z
  .object({
    ...profileFields,
    apiKey: z
      .string()
      .max(500)
      .refine((value) => !hasMaskCharacter(value), "API key cannot contain mask characters"),
  })
  .strict()

export const ProfilePatchSchema = z
  .object({ ...profileFields, apiKey: z.string().max(500) })
  .partial()
  .strict()

/** Lenient read of a stored profile: bad prices become null. The base URL gets the same rule as new profiles. */
export const StoredProfileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(60),
  baseUrl: z.string().max(500).refine(isAllowedBaseUrl, "Stored base URL is not allowed"),
  apiKey: z.string().max(500),
  model: z.string().max(200),
  inputPricePerMTok: PriceSchema.catch(null),
  outputPricePerMTok: PriceSchema.catch(null),
})

export type ProfileCreateInput = z.infer<typeof ProfileCreateSchema>
export type ProfilePatchInput = z.infer<typeof ProfilePatchSchema>
