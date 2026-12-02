import type { PublicSettings } from "@/lib/store/types"

export type SettingsDraft = Omit<PublicSettings, "hasApiKey" | "defaultSystemPrompt">

export type UpdateDraft = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => void

export function toDraft(settings: PublicSettings): SettingsDraft {
  return {
    baseUrl: settings.baseUrl,
    apiKey: settings.apiKey,
    model: settings.model,
    summaryLength: settings.summaryLength,
    language: settings.language,
    systemPrompt: settings.systemPrompt,
  }
}
