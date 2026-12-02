import { buildSummaryUserPrompt } from "@/lib/prompts"
import type { Settings, SourceMeta } from "@/lib/store/types"

/** Settings, title and prompts for one summary. `model` overrides the stored model when given. */
export function buildSummaryRequest({
  source,
  text,
  storedSettings,
  model,
}: {
  source: SourceMeta
  text: string
  storedSettings: Settings
  model?: string
}) {
  const settings = model ? { ...storedSettings, model } : storedSettings
  return {
    settings,
    title: source.title ?? new URL(source.canonicalUrl).hostname,
    system: settings.systemPrompt,
    prompt: buildSummaryUserPrompt({
      text,
      title: source.title,
      url: source.canonicalUrl,
      length: settings.summaryLength,
      language: settings.language,
    }),
  }
}
