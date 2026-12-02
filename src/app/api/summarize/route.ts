import { randomUUID } from "node:crypto"
import { streamText } from "ai"
import { z } from "zod"
import { createLlm } from "@/lib/llm"
import { buildSummaryUserPrompt } from "@/lib/prompts"
import { createChat } from "@/lib/store/chats"
import { getSettings } from "@/lib/store/settings"
import { getSource, getSourceText } from "@/lib/store/sources"
import { SUMMARY_REQUEST, newMessage } from "@/app/api/_lib/chat"
import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { persistedTextResponse } from "@/app/api/_lib/stream"

const bodySchema = z.object({
  sourceId: z.string().min(1).max(200),
  model: z.string().trim().min(1).max(200).optional(),
})

export async function POST(req: Request): Promise<Response> {
  const body = await readJsonBody(req)
  if (!body.ok) return body.response
  const parsed = bodySchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Invalid request.")
  const { sourceId, model } = parsed.data

  const [source, text, storedSettings] = await Promise.all([
    getSource(sourceId),
    getSourceText(sourceId),
    getSettings(),
  ])
  if (!source || text === null) return jsonError(404, "Source not found.")

  const settings = model ? { ...storedSettings, model } : storedSettings
  const title = source.title ?? new URL(source.canonicalUrl).hostname
  // The chat is written only when the summary completes; the id is known now so the header can carry it.
  const chatId = randomUUID()

  const result = streamText({
    model: createLlm(settings),
    system: settings.systemPrompt,
    prompt: buildSummaryUserPrompt({
      text,
      title: source.title,
      url: source.canonicalUrl,
      length: settings.summaryLength,
      language: settings.language,
    }),
    abortSignal: req.signal,
    onError: ({ error }) => console.error("Summary generation failed:", error),
  })

  return persistedTextResponse(
    result,
    async (answer) => {
      await createChat({
        id: chatId,
        sourceId,
        title,
        messages: [newMessage("user", SUMMARY_REQUEST), newMessage("assistant", answer)],
      })
    },
    { "x-chat-id": chatId },
  )
}
