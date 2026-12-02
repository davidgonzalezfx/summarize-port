"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { cancelJob, retryJob } from "@/components/common/api"
import { useJobList } from "@/components/jobs/job-list-provider"
import { toJobPageState } from "@/components/jobs/job-page-state"
import { notifyJobsChanged } from "@/components/jobs/jobs-changed"
import { showJob } from "@/components/jobs/shown-jobs"
import { visibleStreamText } from "@/components/jobs/stream-text"
import { SummaryStepper } from "@/components/jobs/summary-stepper"
import { useJobText } from "@/components/jobs/use-job-text"
import { MarkdownMessage } from "@/components/summary/markdown-message"
import { Button } from "@/components/ui/button"
import type { PublicJob } from "@/lib/jobs/types"

export function JobView({ job: initialJob, sourceTitle }: { job: PublicJob; sourceTitle: string }) {
  const router = useRouter()
  const list = useJobList()
  const [override, setOverride] = useState<PublicJob | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const job = override ?? list.finished[initialJob.id] ?? list.jobs.find((item) => item.id === initialJob.id) ?? initialJob
  const view = toJobPageState(job)
  const text = visibleStreamText(useJobText(job.id, view.live), sourceTitle)

  useEffect(() => showJob(job.id), [job.id])

  useEffect(() => {
    if (view.chatId) router.replace(`/chats/${view.chatId}`)
  }, [view.chatId, router])

  async function cancel() {
    setBusy(true)
    setActionError(null)
    try {
      setOverride(await cancelJob(job.id))
      notifyJobsChanged()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not cancel the summary.")
    } finally {
      setBusy(false)
    }
  }

  async function retry() {
    setBusy(true)
    setActionError(null)
    try {
      const retried = await retryJob(job.id)
      notifyJobsChanged()
      router.replace(`/jobs/${retried.id}`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not retry the summary.")
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <h1 className="min-w-0 truncate text-lg font-semibold">{sourceTitle}</h1>
        {view.cancellable && (
          <Button variant="outline" size="sm" disabled={busy} onClick={cancel}>
            Cancel
          </Button>
        )}
      </header>

      <div className="flex flex-col gap-4 px-4 pt-4 sm:px-6">
        <SummaryStepper state={view.stepper} chatId={view.chatId} retrying={busy} onRetry={retry} />
        {actionError && (
          <p role="alert" className="text-destructive text-sm">
            {actionError}
          </p>
        )}
      </div>

      {view.live && (
        <section aria-label="Summary text" aria-live="off" className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="text-sm">
            <MarkdownMessage content={text} />
            <span aria-hidden className="bg-foreground ml-0.5 inline-block h-4 w-1.5 align-middle motion-safe:animate-pulse" />
          </div>
        </section>
      )}
    </div>
  )
}
