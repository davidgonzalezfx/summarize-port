"use client"

import { ProfileSwitcher } from "@/components/profiles/profile-switcher"
import { UrlForm } from "@/components/summary/url-form"
import { useBatchSummarize } from "@/components/summary/use-batch-summarize"

export function SummarizeWorkspace() {
  const { busy, failures, run } = useBatchSummarize()

  return (
    <section className="flex flex-col gap-6 px-4 pt-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Summarize</h1>
        <ProfileSwitcher />
      </header>

      <UrlForm busy={busy} failures={failures} onSubmit={(urls) => void run(urls)} />
    </section>
  )
}
