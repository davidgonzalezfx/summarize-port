import { describe, expect, it } from "vitest"

import { settleWithLimit } from "../settle-with-limit"

describe("settleWithLimit", () => {
  it("never runs more than the limit at once", async () => {
    let active = 0
    let peak = 0
    const results = await settleWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      active++
      peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active--
      return n * 2
    })
    expect(peak).toBe(3)
    expect(results.map((result) => (result.status === "fulfilled" ? result.value : null))).toEqual([2, 4, 6, 8, 10, 12, 14])
  })

  it("reports failures per item and keeps going", async () => {
    const results = await settleWithLimit(["a", "bad", "c"], 2, async (item) => {
      if (item === "bad") throw new Error("nope")
      return item.toUpperCase()
    })
    expect(results).toEqual([
      { status: "fulfilled", value: "A" },
      { status: "rejected", reason: new Error("nope") },
      { status: "fulfilled", value: "C" },
    ])
  })

  it("returns an empty list for no items", async () => {
    expect(await settleWithLimit([], 3, async () => 1)).toEqual([])
  })
})
