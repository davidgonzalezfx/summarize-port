import { buildSummaryUserPrompt } from "../prompts"
import type { Settings, SourceMeta } from "../store/types"

/** Title and prompts for one summary. The prompt text is the same one the summarize route used. */
export function buildSummaryRequest({
  source,
  text,
  settings,
}: {
  source: SourceMeta
  text: string
  settings: Settings
}) {
  return {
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
