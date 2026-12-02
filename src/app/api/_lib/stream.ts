import { createTextStreamResponse, type TextStreamPart, type ToolSet } from "ai"
import { jsonError } from "./http"

type TextSource = { fullStream: AsyncIterable<TextStreamPart<ToolSet>> }

const FAILED_MESSAGE = "The model did not return an answer. Try again."

/**
 * Yields text deltas from the full stream. `textStream` cannot be used here: in AI SDK 7 it drops
 * error and abort parts, so a failure would look like a clean end. Throws on error, abort, or a
 * stream that ends without a finish part.
 */
async function* completedText(parts: AsyncIterable<TextStreamPart<ToolSet>>): AsyncGenerator<string> {
  let finished = false
  for await (const part of parts) {
    if (part.type === "text-delta") yield part.text
    else if (part.type === "error") throw new Error("Generation failed", { cause: part.error })
    else if (part.type === "abort") throw new Error("Generation was aborted")
    else if (part.type === "finish") finished = true
  }
  if (!finished) throw new Error("Generation ended before it finished")
}

/** Reads until some visible text arrives. Returns null when the answer is empty. */
async function firstVisibleText(deltas: AsyncGenerator<string>): Promise<string | null> {
  let text = ""
  for (;;) {
    const next = await deltas.next()
    if (next.done) return null
    text += next.value
    if (text.trim() !== "") return text
  }
}

/**
 * Streams model text to the client and persists the full answer only after the stream finished cleanly.
 *
 * - Failure before any visible text: responds with a 502 JSON error and persists nothing.
 * - Failure after streaming started: the body is errored, so the client's reader rejects and the
 *   partial answer is not persisted.
 * - Client disconnect: the stream is cancelled and nothing is persisted.
 */
export async function persistedTextResponse(
  result: TextSource,
  persist: (fullText: string) => Promise<void>,
  headers?: HeadersInit,
): Promise<Response> {
  const deltas = completedText(result.fullStream)
  let head: string | null
  try {
    head = await firstVisibleText(deltas)
  } catch (error) {
    console.error("Generation failed before any text:", error)
    return jsonError(502, FAILED_MESSAGE)
  }
  if (head === null) return jsonError(502, FAILED_MESSAGE)

  let fullText = ""
  const stream = new ReadableStream<string>({
    async pull(controller) {
      try {
        let chunk: string | null = head
        head = null
        if (chunk === null) {
          const next = await deltas.next()
          chunk = next.done ? null : next.value
        }
        if (chunk === null) {
          await persist(fullText)
          controller.close()
          return
        }
        fullText += chunk
        controller.enqueue(chunk)
      } catch (error) {
        console.error("Streamed generation failed:", error)
        controller.error(error)
      }
    },
    async cancel() {
      await deltas.return(undefined)
    },
  })
  return createTextStreamResponse({ stream, headers })
}
