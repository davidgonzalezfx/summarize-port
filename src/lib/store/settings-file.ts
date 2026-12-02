import { randomUUID } from "node:crypto"
import path from "node:path"
import { z } from "zod"

import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PROMPT_MAX_LENGTH } from "../prompts"

import { getDataDir, isValidId, readTextFile, writeFileAtomic } from "./fs-utils"
import { StoredProfileSchema, isAllowedBaseUrl } from "./profile-schema"
import { createSerialQueue } from "./serial-queue"
import type { Profile, Settings, SourceCacheSettings } from "./types"

export type SettingsFile = {
  general: Settings
  profiles: Profile[]
  activeProfileId: string
  /** Stored entries that fail the schema. They stay in the file, and listings skip them. */
  unreadableProfiles: unknown[]
}

type Connection = Pick<Profile, "baseUrl" | "apiKey" | "model">

const settingsPath = () => path.join(getDataDir(), "settings.json")
const backupPath = () => path.join(getDataDir(), "settings.json.bak")

// Every read, write and migration of settings.json goes through this queue, so two first reads cannot both create "Default".
const settingsQueue = createSerialQueue()

const DEFAULT_SOURCE_CACHE: SourceCacheSettings = { enabled: true, reuseDays: 7, failureHours: 6 }

const reuseDaysSchema = z.number().int().min(1).max(90)
const failureHoursSchema = z.number().int().min(1).max(168)

export const SourceCacheInputSchema = z.object({
  enabled: z.boolean(),
  reuseDays: reuseDaysSchema,
  failureHours: failureHoursSchema,
})

/** Each field falls back on its own, so one bad value keeps the other saved values. */
const StoredSourceCacheSchema = z.object({
  enabled: z.boolean().catch(DEFAULT_SOURCE_CACHE.enabled),
  reuseDays: reuseDaysSchema.catch(DEFAULT_SOURCE_CACHE.reuseDays),
  failureHours: failureHoursSchema.catch(DEFAULT_SOURCE_CACHE.failureHours),
})

const GeneralSchema = z.object({
  summaryLength: z.enum(["short", "medium", "long"]).catch("medium"),
  language: z.string().trim().min(1).max(64).catch("auto"),
  systemPrompt: z.string().max(SYSTEM_PROMPT_MAX_LENGTH).catch(DEFAULT_SYSTEM_PROMPT),
  sourceCache: StoredSourceCacheSchema.catch(DEFAULT_SOURCE_CACHE),
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Environment defaults for a connection. */
function envConnection(): Connection {
  return {
    baseUrl: process.env.LLM_BASE_URL || "http://localhost:4000/v1",
    apiKey: process.env.LLM_API_KEY ?? "",
    model: process.env.LLM_MODEL ?? "",
  }
}

/** Connection fields from a flat settings.json. Missing or invalid fields fall back to the environment. */
function connectionFrom(stored: Record<string, unknown>): Connection {
  const env = envConnection()
  const baseUrl = typeof stored.baseUrl === "string" ? stored.baseUrl.trim() : ""
  return {
    baseUrl: isAllowedBaseUrl(baseUrl) ? baseUrl : env.baseUrl,
    apiKey: typeof stored.apiKey === "string" ? stored.apiKey : env.apiKey,
    model: typeof stored.model === "string" ? stored.model : env.model,
  }
}

function readStoredProfiles(value: unknown): Pick<SettingsFile, "profiles" | "unreadableProfiles"> {
  const profiles: Profile[] = []
  const unreadableProfiles: unknown[] = []
  for (const entry of Array.isArray(value) ? value : []) {
    const parsed = StoredProfileSchema.safeParse(entry)
    if (parsed.success && isValidId(parsed.data.id)) profiles.push(parsed.data)
    else unreadableProfiles.push(entry)
  }
  return { profiles, unreadableProfiles }
}

/** `raw` is null only when the file is missing. `value` is null when the file is missing or not a JSON object. */
async function readStoredText(): Promise<{ raw: string | null; value: Record<string, unknown> | null }> {
  const raw = await readTextFile(settingsPath())
  if (raw === null) return { raw, value: null }
  try {
    const parsed: unknown = JSON.parse(raw)
    return { raw, value: isRecord(parsed) ? parsed : null }
  } catch {
    return { raw, value: null }
  }
}

function formatSettings(file: SettingsFile): string {
  const stored = {
    general: file.general,
    profiles: [...file.profiles, ...file.unreadableProfiles],
    activeProfileId: file.activeProfileId,
  }
  return `${JSON.stringify(stored, null, 2)}\n`
}

/**
 * Reads the file, creating or migrating it when needed, and writes it back when the content changed.
 * A file that is not JSON is copied to settings.json.bak before it is replaced.
 */
async function loadAndMigrate(): Promise<SettingsFile> {
  const { raw, value } = await readStoredText()
  const stored = value ?? {}
  const isLegacy = !isRecord(stored.general) && !Array.isArray(stored.profiles)
  const generalSource: unknown = isLegacy ? stored : stored.general
  const general = GeneralSchema.parse(isRecord(generalSource) ? generalSource : {})

  const { profiles, unreadableProfiles } = readStoredProfiles(stored.profiles)
  if (profiles.length === 0) {
    profiles.push({
      id: randomUUID(),
      name: "Default",
      ...connectionFrom(stored),
      inputPricePerMTok: null,
      outputPricePerMTok: null,
    })
  }
  const storedActive = typeof stored.activeProfileId === "string" ? stored.activeProfileId : undefined
  const activeProfileId = profiles.find((profile) => profile.id === storedActive)?.id ?? profiles[0].id
  const file: SettingsFile = { general, profiles, activeProfileId, unreadableProfiles }

  const formatted = formatSettings(file)
  if (formatted !== raw) {
    if (raw !== null && (value === null || unreadableProfiles.length > 0)) await writeFileAtomic(backupPath(), raw)
    await writeFileAtomic(settingsPath(), formatted)
  }
  return file
}

/** Reads settings.json, creating or migrating it when needed. Queued with every other access to the file. */
export function readSettingsFile(): Promise<SettingsFile> {
  return settingsQueue(loadAndMigrate)
}

/** Applies `change` to the current file and writes the result. Queued, so concurrent updates cannot overwrite each other. */
export function updateSettingsFile<T>(change: (file: SettingsFile) => T): Promise<T> {
  return settingsQueue(async () => {
    const file = await loadAndMigrate()
    const result = change(file)
    await writeFileAtomic(settingsPath(), formatSettings(file))
    return result
  })
}
