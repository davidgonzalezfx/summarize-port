import { describe, expect, it } from "vitest"

import { createLatestRequest } from "../latest-request"

describe("createLatestRequest", () => {
  it("treats only the most recent request as current", () => {
    const latest = createLatestRequest()
    const first = latest.next()
    const second = latest.next()
    expect(latest.isCurrent(first)).toBe(false)
    expect(latest.isCurrent(second)).toBe(true)
  })

  it("keeps the newest request current even when an older one finishes last", () => {
    const latest = createLatestRequest()
    const older = latest.next()
    const newer = latest.next()
    expect(latest.isCurrent(newer)).toBe(true)
    expect(latest.isCurrent(older)).toBe(false)
  })
})
