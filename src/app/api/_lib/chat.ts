import { randomUUID } from "node:crypto"
import type { ChatMessage } from "@/lib/store/chats"

export const HISTORY_LIMIT = 20
export const SUMMARY_REQUEST = "Summarize this source"

export type HistoryMessage = { role: "user" | "assistant"; content: string }

export function newMessage(role: ChatMessage["role"], content: string): ChatMessage {
  return { id: randomUUID(), role, content, createdAt: new Date().toISOString() }
}

/** Keeps only the most recent messages so long chats stay within the context window. */
export function toModelHistory(messages: ChatMessage[], limit: number = HISTORY_LIMIT): HistoryMessage[] {
  return messages.slice(-limit).map(({ role, content }) => ({ role, content }))
}
