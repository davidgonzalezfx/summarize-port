import { streamText } from "ai"
import { z } from "zod"
import { createLlm } from "@/lib/llm"
import { buildChatSystemPrompt } from "@/lib/prompts"
import { appendMessages, getChat } from "@/lib/store/chats"
import { getSettings } from "@/lib/store/settings"
import { getSource, getSourceText } from "@/lib/store/sources"
import { newMessage, toModelHistory } from "@/app/api/_lib/chat"
import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { persistedTextResponse } from "@/app/api/_lib/stream"

const bodySchema = z.object({
  chatId: z.string().min(1).max(200),
  message: z.string().trim().min(1).max(4000),
})

export async function POST(req: Request): Promise<Response> {
  const body = await readJsonBody(req)
  if (!body.ok) return body.response
  const parsed = bodySchema.safeParse(body.data)
  if (!parsed.success) return jsonError(400, "Enter a question.")
  const { chatId, message } = parsed.data

  const chat = await getChat(chatId)
  if (!chat) return jsonError(404, "Chat not found.")

  const [source, text, settings] = await Promise.all([
    getSource(chat.sourceId),
    getSourceText(chat.sourceId),
    getSettings(),
  ])
  if (!source || text === null) return jsonError(404, "Source not found.")

  const userMessage = newMessage("user", message)
  const result = streamText({
    model: createLlm(settings),
    system: buildChatSystemPrompt({ text, title: source.title, url: source.canonicalUrl }),
    messages: toModelHistory([...chat.messages, userMessage]),
    abortSignal: req.signal,
    onError: ({ error }) => console.error("Chat generation failed:", error),
  })

  return persistedTextResponse(result, async (answer) => {
    await appendMessages(chat.id, [userMessage, newMessage("assistant", answer)])
  })
}
