import { deleteChat, listChats } from "./chats"
import { deleteSourceFiles } from "./sources"
import { removeCacheEntriesForSource } from "./source-index"

/**
 * Removes a source and every summary built from it. Follow-up chat needs the
 * source text, so a summary without its raw data cannot be continued.
 */
export async function deleteSourceWithChats(sourceId: string): Promise<boolean> {
  const chats = (await listChats()).filter((chat) => chat.sourceId === sourceId)
  await Promise.all(chats.map((chat) => deleteChat(chat.id)))
  await removeCacheEntriesForSource(sourceId)
  return deleteSourceFiles(sourceId)
}
