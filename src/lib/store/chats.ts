import { randomUUID } from "node:crypto"
import { readdir, unlink } from "node:fs/promises"
import path from "node:path"

import { getSource } from "./sources"
import { getDataDir, isNotFound, isValidId, readJsonFile, writeJsonAtomic } from "./fs-utils"
import type { Chat, ChatMessage } from "./types"

const chatsDir = () => path.join(getDataDir(), "chats")
const chatFile = (id: string) => path.join(chatsDir(), `${id}.json`)

// Single process, single user: one promise chain per chat id is enough to stop concurrent appends from losing messages.
const writeQueues = new Map<string, Promise<unknown>>()

function serializeWrites<T>(chatId: string, task: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(chatId) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(task)
  const tail = run.catch(() => undefined)
  writeQueues.set(chatId, tail)
  void tail.then(() => {
    if (writeQueues.get(chatId) === tail) writeQueues.delete(chatId)
  })
  return run
}

/** Creates a chat with its messages in one write. Pass `id` to know the chat id before the write happens. */
export async function createChat({
  id = randomUUID(),
  sourceId,
  title,
  messages = [],
}: {
  id?: string
  sourceId: string
  title: string
  messages?: ChatMessage[]
}): Promise<Chat> {
  if (!isValidId(id)) throw new Error("Invalid chat id")
  if (!(await getSource(sourceId))) throw new Error("Source not found")
  const now = new Date().toISOString()
  const chat: Chat = { id, sourceId, title, createdAt: now, updatedAt: now, messages }
  await writeJsonAtomic(chatFile(chat.id), chat)
  return chat
}

/** Returns null for a missing or unreadable chat. Unreadable files are logged by id only. */
export async function getChat(id: string): Promise<Chat | null> {
  if (!isValidId(id)) return null
  try {
    return await readJsonFile<Chat>(chatFile(id))
  } catch {
    console.error(`Skipping unreadable chat ${id}`)
    return null
  }
}

export async function listChats(): Promise<Chat[]> {
  let entries: string[]
  try {
    entries = await readdir(chatsDir())
  } catch {
    return []
  }
  const ids = entries.filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -".json".length))
  const chats = await Promise.all(ids.filter(isValidId).map((id) => getChat(id)))
  return chats
    .filter((chat): chat is Chat => chat !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function appendMessages(chatId: string, messages: ChatMessage[]): Promise<Chat> {
  return serializeWrites(chatId, async () => {
    const chat = await getChat(chatId)
    if (!chat) throw new Error("Chat not found")
    const updated: Chat = {
      ...chat,
      messages: [...chat.messages, ...messages],
      updatedAt: new Date().toISOString(),
    }
    await writeJsonAtomic(chatFile(chatId), updated)
    return updated
  })
}

/** Returns false when the chat does not exist. Serialized with appends so a delete cannot race a write. */
export function deleteChat(chatId: string): Promise<boolean> {
  if (!isValidId(chatId)) return Promise.resolve(false)
  return serializeWrites(chatId, async () => {
    try {
      await unlink(chatFile(chatId))
      return true
    } catch (error) {
      if (isNotFound(error)) return false
      throw error
    }
  })
}

export type { Chat, ChatMessage } from "./types"
