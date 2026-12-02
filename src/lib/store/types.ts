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
}

export type Chat = {
  id: string
  sourceId: string
  title: string
  createdAt: string
  updatedAt: string
  messages: ChatMessage[]
}

export type Settings = {
  baseUrl: string
  apiKey: string
  model: string
  summaryLength: SummaryLength
  language: string
  systemPrompt: string
}

/** Settings as sent to the browser: the API key is masked and never returned in full. */
export type PublicSettings = Omit<Settings, "apiKey"> & {
  apiKey: string
  hasApiKey: boolean
  defaultSystemPrompt: string
}
