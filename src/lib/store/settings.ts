import path from "node:path"
import { z } from "zod"

import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PROMPT_MAX_LENGTH } from "../prompts"

import { getDataDir, readJsonFile, writeJsonAtomic } from "./fs-utils"
import type { PublicSettings, Settings } from "./types"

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

const BaseUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isAllowedBaseUrl, "Base URL must be https, or http for localhost. No credentials or private IP addresses.")

const SettingsFieldsSchema = z
  .object({
    baseUrl: z.string().trim().max(500),
    apiKey: z.string().max(500),
    model: z.string().trim().max(200),
    summaryLength: z.enum(["short", "medium", "long"]),
    language: z.string().trim().min(1).max(64),
    systemPrompt: z.string().max(SYSTEM_PROMPT_MAX_LENGTH),
  })
  .partial()

/** Validates a settings update coming from the API. Unknown keys are rejected. */
export const SettingsPatchSchema = SettingsFieldsSchema.extend({ baseUrl: BaseUrlSchema.optional() }).strict()

const settingsFile = () => path.join(getDataDir(), "settings.json")

function envDefaults(): Settings {
  return {
    baseUrl: process.env.LLM_BASE_URL || "http://localhost:4000/v1",
    apiKey: process.env.LLM_API_KEY ?? "",
    model: process.env.LLM_MODEL ?? "",
    summaryLength: "medium",
    language: "auto",
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
  }
}

async function readStored(): Promise<Partial<Settings>> {
  const parsed = SettingsFieldsSchema.safeParse((await readJsonFile<unknown>(settingsFile())) ?? {})
  if (!parsed.success) return {}
  const { baseUrl, ...rest } = parsed.data
  // A base URL saved before validation existed is ignored rather than used to send the key.
  return baseUrl !== undefined && isAllowedBaseUrl(baseUrl) ? parsed.data : rest
}

/** Effective settings: data/settings.json over environment defaults. Server-side only. */
export async function getSettings(): Promise<Settings> {
  return { ...envDefaults(), ...(await readStored()) }
}

/**
 * The UI sends the masked key back unchanged, so any value containing a mask character keeps the stored key.
 * A full key without mask characters replaces it.
 */
export async function saveSettings(patch: unknown): Promise<Settings> {
  const parsed = SettingsPatchSchema.parse(patch)
  const changes: Partial<Settings> = { ...parsed }
  if (changes.apiKey !== undefined && MASK_CHARACTERS.some((mask) => changes.apiKey?.includes(mask))) {
    delete changes.apiKey
  }
  await writeJsonAtomic(settingsFile(), { ...(await readStored()), ...changes })
  return getSettings()
}

/** Shows enough of a key to recognise it, never the whole key. */
export function maskApiKey(key: string): string {
  if (key.length === 0) return ""
  if (key.length <= MASK_MIN_KEY_LENGTH) return MASK_FULL
  const prefix = key.startsWith(OPENAI_STYLE_PREFIX) ? OPENAI_STYLE_PREFIX : ""
  return `${prefix}…${key.slice(-MASK_SUFFIX_LENGTH)}`
}

export function toPublicSettings(settings: Settings): PublicSettings {
  return {
    ...settings,
    apiKey: maskApiKey(settings.apiKey),
    hasApiKey: settings.apiKey.length > 0,
    defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
  }
}
