import { useState } from "react"
import { useRouter } from "next/navigation"
import { postJson, readErrorMessage } from "@/components/common/api"
import { readTextStream } from "@/components/summary/read-text-stream"
import type { HistoryMessage } from "@/lib/store/types"

/** Thread state for a chat: messages, the follow-up draft, the streaming answer and the last error. */
export function useChatThread(chatId: string, initialMessages: HistoryMessage[]) {
  const [messages, setMessages] = useState<HistoryMessage[]>(initialMessages)
  const [draft, setDraft] = useState("")
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const send = async () => {
    const message = draft.trim()
    if (!message || pending !== null) return
    setDraft("")
    setError(null)
    setPending("")
    setMessages((previous) => [...previous, { role: "user", content: message }])
    try {
      const response = await postJson("/api/chat", { chatId, message })
      if (!response.ok) throw new Error(await readErrorMessage(response, "The question could not be answered."))
      const answer = await readTextStream(response, setPending)
      setMessages((previous) => [...previous, { role: "assistant", content: answer }])
      router.refresh()
    } catch (caught) {
      setMessages((previous) => previous.slice(0, -1))
      setDraft(message)
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.")
    } finally {
      setPending(null)
    }
  }

  return { messages, draft, setDraft, pending, error, send }
}
