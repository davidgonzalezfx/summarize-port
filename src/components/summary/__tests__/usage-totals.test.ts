import { describe, expect, it } from "vitest"
import type { Usage } from "@/lib/store/types"
import { formatCost, formatCount, summarizeUsage, type UsageMessage } from "../usage-totals"

const priced: Usage = {
  profileId: "p1",
  model: "model-a",
  inputTokens: 1000,
  outputTokens: 200,
  costUsd: 0.0042,
}

function assistant(usage?: Usage): UsageMessage {
  return { role: "assistant", usage }
}

describe("summarizeUsage", () => {
  it("sums input and output tokens over assistant messages only", () => {
    const totals = summarizeUsage([
      { role: "user", usage: undefined },
      assistant(priced),
      { role: "user", usage: undefined },
      assistant({ ...priced, inputTokens: 500, outputTokens: 50, costUsd: 0.0031 }),
    ])
    expect(totals.inputTokens).toBe(1500)
    expect(totals.outputTokens).toBe(250)
    expect(totals.totalTokens).toBe(1750)
  })

  it("sums the cost when every run has one", () => {
    const totals = summarizeUsage([assistant(priced), assistant({ ...priced, costUsd: 0.0031 })])
    expect(totals.costUsd).toBeCloseTo(0.0073, 10)
  })

  it("makes the total cost null when any run has no cost", () => {
    const totals = summarizeUsage([assistant(priced), assistant({ ...priced, costUsd: null })])
    expect(totals.costUsd).toBeNull()
    expect(totals.totalTokens).toBe(2400)
  })

  it("counts assistant messages without usage as zero and reports them", () => {
    const totals = summarizeUsage([assistant(), { role: "user" }, assistant(priced)])
    expect(totals.totalTokens).toBe(1200)
    expect(totals.costUsd).toBe(0.0042)
    expect(totals.runsWithoutUsage).toBe(1)
  })

  it("returns zero tokens and an unknown cost for a chat with no usage at all", () => {
    const totals = summarizeUsage([{ role: "user" }, assistant()])
    expect(totals).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      costUsd: null,
      runsWithoutUsage: 1,
      profiles: [],
    })
  })

  it("groups runs by profile, keeping the models in order and nulling a profile cost with any unknown run", () => {
    const totals = summarizeUsage([
      assistant(priced),
      assistant({ ...priced, model: "model-b", costUsd: null }),
      assistant({ ...priced, profileId: "p2", model: "model-c", costUsd: 0.5 }),
    ])
    expect(totals.profiles).toEqual([
      { profileId: "p1", models: ["model-a", "model-b"], inputTokens: 2000, outputTokens: 400, costUsd: null },
      { profileId: "p2", models: ["model-c"], inputTokens: 1000, outputTokens: 200, costUsd: 0.5 },
    ])
  })
})

describe("formatCost", () => {
  it("shows four decimals", () => {
    expect(formatCost(0.0073)).toBe("$0.0073")
    expect(formatCost(1.5)).toBe("$1.5000")
  })

  it("reads cost unknown for null", () => {
    expect(formatCost(null)).toBe("cost unknown")
  })
})

describe("formatCount", () => {
  it("groups thousands for en-US", () => {
    expect(formatCount(1850)).toBe("1,850")
    expect(formatCount(0)).toBe("0")
  })
})
