import type { ProfileCreateInput } from "@/lib/store/profile-schema"
import type { PublicProfile, PublicSettings } from "@/lib/store/types"

export type SettingsDraft = Pick<PublicSettings, "summaryLength" | "language" | "systemPrompt" | "sourceCache">

export type UpdateDraft = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => void

export function toDraft(settings: PublicSettings): SettingsDraft {
  return {
    summaryLength: settings.summaryLength,
    language: settings.language,
    systemPrompt: settings.systemPrompt,
    sourceCache: settings.sourceCache,
  }
}

/** Prices are kept as typed text so an empty field can mean "unknown". */
export type ProfileDraft = {
  name: string
  baseUrl: string
  apiKey: string
  model: string
  inputPrice: string
  outputPrice: string
}

export type UpdateProfileDraft = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => void

/** A new profile starts empty. An edited one carries the masked key, which the server keeps unchanged. */
export function toProfileDraft(profile: PublicProfile | null): ProfileDraft {
  return {
    name: profile?.name ?? "",
    baseUrl: profile?.baseUrl ?? "",
    apiKey: profile?.apiKey ?? "",
    model: profile?.model ?? "",
    inputPrice: formatPriceField(profile?.inputPricePerMTok ?? null),
    outputPrice: formatPriceField(profile?.outputPricePerMTok ?? null),
  }
}

function formatPriceField(price: number | null): string {
  return price === null ? "" : String(price)
}

type PriceResult = { ok: true; value: number | null } | { ok: false }

function parsePrice(text: string): PriceResult {
  if (text.trim() === "") return { ok: true, value: null }
  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? { ok: true, value } : { ok: false }
}

/** The request body for a profile, or null when a price is not a non-negative number. */
export function toProfilePayload(draft: ProfileDraft): ProfileCreateInput | null {
  const input = parsePrice(draft.inputPrice)
  const output = parsePrice(draft.outputPrice)
  if (!input.ok || !output.ok) return null
  return {
    name: draft.name,
    baseUrl: draft.baseUrl,
    apiKey: draft.apiKey,
    model: draft.model,
    inputPricePerMTok: input.value,
    outputPricePerMTok: output.value,
  }
}
