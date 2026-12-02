import type { ChatMessage, Usage } from "@/lib/store/types"

export type UsageMessage = Pick<ChatMessage, "role" | "usage">

export type ProfileUsage = {
  profileId: string
  models: string[]
  inputTokens: number
  outputTokens: number
  /** Null when any run of this profile has no cost. */
  costUsd: number | null
}

export type UsageTotals = {
  inputTokens: number
  outputTokens: number
  totalTokens: number
  /** Null when any run has no cost. */
  costUsd: number | null
  /** Assistant messages saved before usage was recorded. They count as zero. */
  runsWithoutUsage: number
  profiles: ProfileUsage[]
}

export const USD_FORMAT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
})

const COUNT_FORMAT = new Intl.NumberFormat("en-US")

/** Totals over the assistant messages of one chat. User messages carry no usage. */
export function summarizeUsage(messages: UsageMessage[]): UsageTotals {
  const assistant = messages.filter((message) => message.role === "assistant")
  const usages = assistant.flatMap((message) => (message.usage ? [message.usage] : []))
  const inputTokens = sum(usages.map((usage) => usage.inputTokens))
  const outputTokens = sum(usages.map((usage) => usage.outputTokens))

  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    costUsd: sumCosts(usages.map((usage) => usage.costUsd)),
    runsWithoutUsage: assistant.length - usages.length,
    profiles: groupByProfile(usages),
  }
}

export function formatCount(value: number): string {
  return COUNT_FORMAT.format(value)
}

/** "$0.0073", or "cost unknown" when the cost is null. */
export function formatCost(costUsd: number | null): string {
  return costUsd === null ? "cost unknown" : USD_FORMAT.format(costUsd)
}

/** Token counts the provider did not report (null) add nothing. */
function sum(values: (number | null)[]): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

/** Null when there are no runs to price, or when any run has no cost. */
function sumCosts(costs: (number | null)[]): number | null {
  if (costs.length === 0 || costs.some((cost) => cost === null)) return null
  return sum(costs.filter((cost): cost is number => cost !== null))
}

function groupByProfile(usages: Usage[]): ProfileUsage[] {
  const groups = new Map<string, Usage[]>()
  for (const usage of usages) {
    groups.set(usage.profileId, [...(groups.get(usage.profileId) ?? []), usage])
  }
  return [...groups].map(([profileId, runs]) => ({
    profileId,
    models: [...new Set(runs.map((run) => run.model))],
    inputTokens: sum(runs.map((run) => run.inputTokens)),
    outputTokens: sum(runs.map((run) => run.outputTokens)),
    costUsd: sumCosts(runs.map((run) => run.costUsd)),
  }))
}
