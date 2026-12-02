"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { z } from "zod"
import { postJson, readErrorMessage } from "@/components/summary/api"
import { readTextStream } from "@/components/summary/read-text-stream"

export type SummarizePhase = "idle" | "extracting" | "summarizing"

const sourceResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), source: z.object({ id: z.string() }) }),
  z.object({ ok: z.literal(false), error: z.string() }),
])

export function useSummarize() {
  const router = useRouter()
  const [phase, setPhase] = useState<SummarizePhase>("idle")
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState("")

  const run = async (url: string, model: string) => {
    setError(null)
    setSummary("")
    try {
      setPhase("extracting")
      const sourceId = await createSource(url)

      setPhase("summarizing")
      const response = await postJson("/api/summarize", { sourceId, model })
      if (!response.ok) throw new Error(await readErrorMessage(response, "Could not summarize this source."))
      const chatId = response.headers.get("x-chat-id")
      const text = await readTextStream(response, setSummary)
      if (!chatId) throw new Error("The server did not return a chat.")
      if (text.trim() === "") throw new Error("The model returned no summary. Check the model and settings.")
      router.push(`/chats/${chatId}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.")
    } finally {
      setPhase("idle")
    }
  }

  return { phase, error, summary, run }
}

async function createSource(url: string): Promise<string> {
  const response = await postJson("/api/sources", { url })
  const parsed = sourceResponseSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new Error("Could not save this source. Try again.")
  if (!parsed.data.ok) throw new Error(parsed.data.error)
  return parsed.data.source.id
}
