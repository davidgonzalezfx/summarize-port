import { describe, expect, it } from "vitest"
import { HISTORY_LIMIT, toModelHistory } from "../_lib/chat"
import type { ChatMessage } from "../../../lib/store/chats"

const message = (index: number): ChatMessage => ({
  id: `m${index}`,
  role: index % 2 === 0 ? "user" : "assistant",
  content: `message ${index}`,
  createdAt: "2026-01-01T00:00:00.000Z",
})

describe("toModelHistory", () => {
  it("keeps every message when the chat is short", () => {
    const history = toModelHistory([message(0), message(1)])
    expect(history).toEqual([
      { role: "user", content: "message 0" },
      { role: "assistant", content: "message 1" },
    ])
  })

  it("keeps only the most recent messages when the chat is long", () => {
    const messages = Array.from({ length: HISTORY_LIMIT + 5 }, (_, index) => message(index))
    const history = toModelHistory(messages)
    expect(history).toHaveLength(HISTORY_LIMIT)
    expect(history[0].content).toBe("message 5")
    expect(history.at(-1)?.content).toBe(`message ${HISTORY_LIMIT + 4}`)
  })

  it("strips ids and timestamps", () => {
    expect(Object.keys(toModelHistory([message(0)])[0]).sort()).toEqual(["content", "role"])
  })
})
