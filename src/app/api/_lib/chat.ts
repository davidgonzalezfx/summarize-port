import { randomUUID } from "node:crypto"
import type { ChatMessage, HistoryMessage } from "@/lib/store/types"

export const HISTORY_LIMIT = 20
export const SUMMARY_REQUEST = "Summarize this source"

export function newMessage(role: ChatMessage["role"], content: string): ChatMessage {
  return { id: randomUUID(), role, content, createdAt: new Date().toISOString() }
}

/** Keeps only the most recent messages so long chats stay within the context window. */
export function toModelHistory(messages: ChatMessage[], limit: number = HISTORY_LIMIT): HistoryMessage[] {
  return messages.slice(-limit).map(({ role, content }) => ({ role, content }))
}
