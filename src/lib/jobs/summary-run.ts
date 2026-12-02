import { streamText, type LanguageModel, type LanguageModelUsage } from "ai"

import type { Settings, SourceMeta } from "../store/types"
import { describeError } from "./error-log"
import { buildSummaryRequest } from "./summary-request"

export const FAILED_MESSAGE = "The model did not return an answer. Try again."

export type SummaryOutcome = { title: string; answer: string; usage: LanguageModelUsage }

/**
 * Streams one summary and returns the full answer. Reads the full stream because `textStream` drops
 * error parts. Throws on error, abort, a stream that never finished, or an empty answer.
 */
export async function runSummary({
  model,
  source,
  text,
  settings,
  signal,
  onDelta,
  onProgress,
}: {
  model: LanguageModel
  source: SourceMeta
  text: string
  settings: Settings
  signal: AbortSignal
  onDelta: (delta: string) => void
  onProgress: (charsReceived: number) => void
}): Promise<SummaryOutcome> {
  const request = buildSummaryRequest({ source, text, settings })
  const result = streamText({
    model,
    system: request.system,
    prompt: request.prompt,
    abortSignal: signal,
    onError: ({ error }) => console.error("Summary generation failed:", describeError(error)),
  })

  let answer = ""
  let usage: LanguageModelUsage | null = null
  for await (const part of result.fullStream) {
    if (part.type === "text-delta") {
      answer += part.text
      onDelta(part.text)
      onProgress(answer.length)
    } else if (part.type === "error") {
      throw new Error("Generation failed", { cause: part.error })
    } else if (part.type === "abort") {
      throw new Error("Generation was aborted")
    } else if (part.type === "finish") {
      usage = part.totalUsage
    }
  }
  if (usage === null || answer.trim() === "") throw new Error(FAILED_MESSAGE)
  return { title: request.title, answer, usage }
}
