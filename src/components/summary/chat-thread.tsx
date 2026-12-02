"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { postJson, readErrorMessage } from "@/components/summary/api"
import { MarkdownMessage } from "@/components/summary/markdown-message"
import { readTextStream } from "@/components/summary/read-text-stream"

export type ThreadMessage = { role: "user" | "assistant"; content: string }

export function ChatThread({ chatId, initialMessages }: { chatId: string; initialMessages: ThreadMessage[] }) {
  const [messages, setMessages] = useState<ThreadMessage[]>(initialMessages)
  const [draft, setDraft] = useState("")
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, pending])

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
    } catch (caught) {
      setMessages((previous) => previous.slice(0, -1))
      setDraft(message)
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.")
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.map((message, index) =>
          message.role === "user" ? (
            <p key={index} className="bg-muted ml-auto max-w-[85%] rounded-lg px-4 py-2 text-sm whitespace-pre-wrap">
              {message.content}
            </p>
          ) : (
            <MarkdownMessage key={index} content={message.content} />
          ),
        )}
        {pending !== null && (
          <div aria-live="polite" className="text-sm">
            {pending === "" ? (
              <span className="text-muted-foreground">Thinking…</span>
            ) : (
              <MarkdownMessage content={pending} />
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="bg-background flex flex-col gap-2 border-t p-4"
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <label htmlFor="follow-up" className="sr-only">
            Ask a follow-up question
          </label>
          <Textarea
            id="follow-up"
            rows={2}
            placeholder="Ask a follow-up question about this source"
            value={draft}
            disabled={pending !== null}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                void send()
              }
            }}
          />
          <Button type="submit" disabled={pending !== null || draft.trim() === ""} className="self-end">
            Send
          </Button>
        </div>
      </form>
    </div>
  )
}
