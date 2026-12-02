"use client"

import Link from "next/link"
import { Circle, CircleCheck, CircleX, LoaderCircle } from "lucide-react"

import { IndeterminateBar } from "@/components/jobs/indeterminate-bar"
import { phaseLabel, type StepperState, type StepState } from "@/components/jobs/stepper-state"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const STATE_TEXT: Record<StepState, string> = {
  pending: "waiting",
  current: "in progress",
  done: "done",
  failed: "failed",
}

export function SummaryStepper({
  state,
  chatId,
  retrying,
  onRetry,
}: {
  state: StepperState
  chatId: string | null
  retrying: boolean
  onRetry: () => void
}) {
  return (
    <section aria-label="Summary progress" className="flex flex-col gap-3 rounded-md border p-4">
      <ol className="flex flex-col gap-2">
        {state.steps.map((step) => (
          <li
            key={step.id}
            aria-current={step.state === "current" ? "step" : undefined}
            className={cn("flex items-center gap-2 text-sm", step.state === "pending" && "text-muted-foreground")}
          >
            <StepIcon state={step.state} />
            <span>{step.label}</span>
            <span className="sr-only">, {STATE_TEXT[step.state]}</span>
          </li>
        ))}
      </ol>

      {state.working && <IndeterminateBar />}
      <p className="text-muted-foreground text-sm">{state.detail ?? ""}</p>
      {/* Announces phase changes only, so the character count does not get read out. */}
      <p role="status" aria-live="polite" className="sr-only">
        {phaseLabel(state)}
      </p>

      {state.problem && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-destructive text-sm">{state.problem}</p>
          {state.canRetry && (
            <Button variant="outline" size="sm" disabled={retrying} onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      )}

      {chatId && (
        <Link href={`/chats/${chatId}`} className="text-primary text-sm underline-offset-4 hover:underline">
          Open summary
        </Link>
      )}
    </section>
  )
}

function StepIcon({ state }: { state: StepState }) {
  const className = "size-4 shrink-0"
  switch (state) {
    case "done":
      return <CircleCheck aria-hidden className={`${className} text-primary`} />
    case "failed":
      return <CircleX aria-hidden className={`${className} text-destructive`} />
    case "current":
      return <LoaderCircle aria-hidden className={`${className} text-primary motion-safe:animate-spin`} />
    case "pending":
      return <Circle aria-hidden className={`${className} text-muted-foreground`} />
  }
}
