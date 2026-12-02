"use client"

import { ProfileSwitcher } from "@/components/profiles/profile-switcher"
import { SummaryStepper } from "@/components/jobs/summary-stepper"
import { toStepperState } from "@/components/jobs/stepper-state"
import { UrlForm } from "@/components/summary/url-form"
import { useSummarize } from "@/components/summary/use-summarize"

export function SummarizeWorkspace() {
  const { extracting, retrying, job, error, run, retry } = useSummarize()

  return (
    <section className="flex flex-col gap-6 px-4 pt-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Summarize</h1>
        <ProfileSwitcher />
      </header>

      <UrlForm busy={extracting || retrying} onSubmit={(url) => run(url)} />

      {error && (
        <p role="alert" className="text-destructive border-destructive/40 rounded-md border px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {(extracting || job) && (
        <SummaryStepper
          state={toStepperState(job, extracting)}
          chatId={job?.chatId ?? null}
          retrying={retrying}
          onRetry={() => void retry()}
        />
      )}
    </section>
  )
}
