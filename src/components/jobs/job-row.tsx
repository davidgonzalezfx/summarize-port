"use client"

import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { cancelJob, dismissJob, retryJob } from "@/components/common/api"
import { Button } from "@/components/ui/button"
import { canRetryJob, isActiveJob, jobStatusLabel } from "@/components/jobs/job-status"
import { notifyJobsChanged } from "@/components/jobs/jobs-changed"
import { cn } from "@/lib/utils"
import type { JobStatus, PublicJob } from "@/lib/jobs/types"

/** `onAction` runs after a successful action, so focus can move off a button that is about to unmount. */
export function JobRow({ job, label, onAction }: { job: PublicJob; label: string; onAction: () => void }) {
  const [busy, setBusy] = useState(false)
  const active = isActiveJob(job.status)
  const linkable = active || job.status === "failed" || job.status === "interrupted"

  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true)
    try {
      await action()
      notifyJobsChanged()
      onAction()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : fallback)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2 text-sm">
      {active ? (
        <span
          aria-hidden
          className="border-primary size-3 shrink-0 rounded-full border-2 border-t-transparent motion-safe:animate-spin"
        />
      ) : (
        <span className={cn("size-2 shrink-0 rounded-full", indicatorClass(job.status))} aria-hidden />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {linkable ? (
          <Link href={`/jobs/${job.id}`} className="truncate hover:underline">
            {label}
          </Link>
        ) : (
          <span className="truncate">{label}</span>
        )}
        <span aria-live="polite" className="text-muted-foreground text-xs">
          {jobStatusLabel(job.status)}
          {!active && job.error ? `: ${job.error}` : ""}
        </span>
      </div>
      {active ? (
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          aria-label={`Cancel summary: ${label}`}
          onClick={() => void run(() => cancelJob(job.id), "Could not cancel the summary.")}
        >
          Cancel
        </Button>
      ) : (
        <div className="flex shrink-0 gap-1">
          {canRetryJob(job.status) && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              aria-label={`Retry summary: ${label}`}
              onClick={() => void run(() => retryJob(job.id), "Could not retry the summary.")}
            >
              Retry
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            aria-label={`Dismiss summary: ${label}`}
            onClick={() => void run(() => dismissJob(job.id), "Could not dismiss the summary.")}
          >
            Dismiss
          </Button>
        </div>
      )}
    </li>
  )
}

function indicatorClass(status: JobStatus): string {
  if (status === "failed") return "bg-destructive"
  return "bg-muted-foreground"
}
