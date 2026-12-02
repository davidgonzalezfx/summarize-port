"use client"

import { useState } from "react"
import { MarkdownMessage } from "@/components/summary/markdown-message"
import { ModelSelect } from "@/components/summary/model-select"
import { UrlForm } from "@/components/summary/url-form"
import { useSummarize, type SummarizePhase } from "@/components/summary/use-summarize"

const PHASE_LABEL: Record<Exclude<SummarizePhase, "idle">, string> = {
  extracting: "Extracting…",
  summarizing: "Summarizing…",
}

export function SummarizeWorkspace({ defaultModel }: { defaultModel: string }) {
  const [model, setModel] = useState(defaultModel)
  const { phase, error, summary, run } = useSummarize()

  return (
    <section className="flex flex-col gap-6 px-4 pt-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Summarize</h1>
        <ModelSelect value={model} onValueChange={setModel} />
      </header>

      <UrlForm busy={phase !== "idle"} onSubmit={(url) => run(url, model)} />

      <p role="status" aria-live="polite" className="text-muted-foreground text-sm">
        {phase === "idle" ? "" : PHASE_LABEL[phase]}
      </p>

      {error && (
        <p role="alert" className="text-destructive border-destructive/40 rounded-md border px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {summary && <MarkdownMessage content={summary} />}
    </section>
  )
}
