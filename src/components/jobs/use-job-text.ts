"use client"

import { useEffect, useState } from "react"

import { fetchJobText } from "@/components/common/api"
import { ACTIVE_LIST_POLL_MS } from "@/components/jobs/poll-interval"

/**
 * The text a job has streamed so far. Polls every second while `active` is true, appending only the new part.
 * Stops polling when `active` becomes false, and keeps the text it already has.
 */
export function useJobText(jobId: string, active: boolean): string {
  const [text, setText] = useState("")

  useEffect(() => {
    if (!active) return
    let offset = 0
    let stopped = false
    let timer: number | undefined

    const poll = async () => {
      try {
        const response = await fetchJobText(jobId, offset)
        if (stopped) return
        if (!response.ok) return
        if (response.text !== "") {
          offset = response.offset + response.text.length
          setText((current) => current + response.text)
        }
      } catch {
        // The next poll tries again.
      }
      if (!stopped) timer = window.setTimeout(poll, ACTIVE_LIST_POLL_MS)
    }

    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [jobId, active])

  return text
}
