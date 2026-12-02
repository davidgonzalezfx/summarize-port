import { z } from "zod"

import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PROMPT_MAX_LENGTH } from "../prompts"
import { SourceCacheInputSchema, readSettingsFile, updateSettingsFile } from "./settings-file"
import type { Settings, PublicSettings } from "./types"

/** General output fields only. Connection fields live in profiles. */
export const SettingsPatchSchema = z
  .object({
    summaryLength: z.enum(["short", "medium", "long"]),
    language: z.string().trim().min(1).max(64),
    systemPrompt: z.string().max(SYSTEM_PROMPT_MAX_LENGTH),
    sourceCache: SourceCacheInputSchema.partial().strict(),
  })
  .partial()
  .strict()

export async function getSettings(): Promise<Settings> {
  return (await readSettingsFile()).general
}

export async function saveSettings(patch: unknown): Promise<Settings> {
  const parsed = SettingsPatchSchema.parse(patch)
  return updateSettingsFile((file) => {
    const { sourceCache, ...rest } = parsed
    file.general = { ...file.general, ...rest, sourceCache: { ...file.general.sourceCache, ...sourceCache } }
    return file.general
  })
}

export function toPublicSettings(settings: Settings): PublicSettings {
  return { ...settings, defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT }
}
