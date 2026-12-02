import { streamText } from "ai"
import { z } from "zod"
import { createLlm } from "@/lib/llm"
import { buildChatSystemPrompt } from "@/lib/prompts"
import { appendMessages, getChat } from "@/lib/store/chats"
import { ProfileError, resolveProfile } from "@/lib/store/profiles"
import { getSource, getSourceText } from "@/lib/store/sources"
import { newMessage, toModelHistory } from "@/app/api/_lib/chat"
import { jsonError, readJsonBody } from "@/app/api/_lib/http"
import { persistedTextResponse } from "@/app/api/_lib/stream"
import { describeError } from "@/lib/jobs/error-log"
import { toUsage } from "@/lib/jobs/usage"

/** The active profile, or null when none can be read. */
async function resolveActiveProfile() {
  try {
    return await resolveProfile()
  } catch (error) {
    if (error instanceof ProfileError) return null
    throw error
  }
}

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

  const [source, text, profile] = await Promise.all([
    getSource(chat.sourceId),
    getSourceText(chat.sourceId),
    resolveActiveProfile(),
  ])
  if (!source || text === null) return jsonError(404, "Source not found.")
  if (!profile) return jsonError(404, "Profile not found.")

  const userMessage = newMessage("user", message)
  const result = streamText({
    model: createLlm(profile),
    system: buildChatSystemPrompt({ text, title: source.title, url: source.canonicalUrl }),
    messages: toModelHistory([...chat.messages, userMessage]),
    abortSignal: req.signal,
    onError: ({ error }) => console.error("Chat generation failed:", describeError(error)),
  })

  return persistedTextResponse(result, async (answer) => {
    const usage = toUsage(profile, profile.model, await result.usage)
    await appendMessages(chat.id, [userMessage, { ...newMessage("assistant", answer), usage }])
  })
}
