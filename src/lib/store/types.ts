import type { SummaryLength } from "../prompts"

export type SourceKind = "web" | "youtube" | "twitter"

export type SourceMeta = {
  id: string
  kind: SourceKind
  url: string
  canonicalUrl: string
  title: string | null
  author: string | null
  createdAt: string
  charCount: number
}

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: string
  /** Set on assistant messages from a model run. */
  usage?: Usage
}

/** A chat turn as the model and the thread UI see it. */
export type HistoryMessage = Pick<ChatMessage, "role" | "content">

/** One item of GET /api/raw. */
export type RawFileSummary = Pick<SourceMeta, "id" | "title" | "kind" | "url" | "createdAt" | "charCount"> & {
  filename: string
}

export type Chat = {
  id: string
  sourceId: string
  title: string
  createdAt: string
  updatedAt: string
  messages: ChatMessage[]
}

/** Reuse of extracted source text. `reuseDays` and `failureHours` are integers. */
export type SourceCacheSettings = {
  enabled: boolean
  reuseDays: number
  failureHours: number
}

/** Settings that apply to every profile. */
export type Settings = {
  summaryLength: SummaryLength
  language: string
  systemPrompt: string
  sourceCache: SourceCacheSettings
}

/** A saved OpenAI-compatible endpoint. `apiKey` is server-only; prices are per million tokens, null when unknown. */
export type Profile = {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  model: string
  inputPricePerMTok: number | null
  outputPricePerMTok: number | null
}

/** A profile as sent to the browser: the API key is masked and never returned in full. */
export type PublicProfile = Omit<Profile, "apiKey"> & {
  apiKey: string
  hasApiKey: boolean
}

/** A profile that passed resolution and may be used to call its endpoint. Server-only. */
export type ResolvedProfile = Profile

/**
 * Tokens and cost of one model run. A token count is null when the provider did not report it.
 * `costUsd` is null unless both counts and both prices are known.
 */
export type Usage = {
  profileId: string
  model: string
  inputTokens: number | null
  outputTokens: number | null
  costUsd: number | null
}

/** Settings as sent to the browser. */
export type PublicSettings = Settings & {
  defaultSystemPrompt: string
}
