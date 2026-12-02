"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { isShownJob } from "@/components/jobs/shown-jobs"
import { useJobList } from "@/components/jobs/job-list-provider"

/** Refreshes the page and toasts when a job this page saw running finishes and its summary is not on screen. Renders nothing. */
export function JobCompletionWatcher() {
  const router = useRouter()
  const { finished, labels } = useJobList()
  const announced = useRef(new Set<string>())

  useEffect(() => {
    for (const job of Object.values(finished)) {
      if (!job || announced.current.has(job.id)) continue
      announced.current.add(job.id)
      if (job.status !== "done" || job.chatId === null) continue
      router.refresh()
      if (isShownJob(job.id)) continue
      const chatId = job.chatId
      toast.success(`Summary ready: ${labels[job.sourceId] ?? "Untitled source"}`, {
        action: { label: "Open", onClick: () => router.push(`/chats/${chatId}`) },
      })
    }
  }, [finished, labels, router])

  return null
}
