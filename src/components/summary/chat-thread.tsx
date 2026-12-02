"use client"

import { useEffect, useRef } from "react"
import { FollowUpForm } from "@/components/summary/follow-up-form"
import { MarkdownMessage } from "@/components/summary/markdown-message"
import { useChatThread } from "@/components/summary/use-chat-thread"
import type { HistoryMessage } from "@/lib/store/types"

export function ChatThread({ chatId, initialMessages }: { chatId: string; initialMessages: HistoryMessage[] }) {
  const { messages, draft, setDraft, pending, error, send } = useChatThread(chatId, initialMessages)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, pending])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div aria-busy={pending !== null} className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6">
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
          <div className="text-sm">
            <p
              role="status"
              aria-live="polite"
              className={pending === "" ? "text-muted-foreground" : "sr-only"}
            >
              {pending === "" ? "Thinking…" : "Answering…"}
            </p>
            {pending !== "" && <MarkdownMessage content={pending} />}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <FollowUpForm
        draft={draft}
        pending={pending}
        error={error}
        onDraftChange={setDraft}
        onSend={() => void send()}
      />
    </div>
  )
}
