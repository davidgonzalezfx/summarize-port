import { describe, expect, it } from "vitest"

import { parseTextQuery } from "../text-query"

describe("parseTextQuery", () => {
  it("defaults the offset to 0", () => {
    expect(parseTextQuery(new URLSearchParams(""))).toEqual({ offset: 0 })
  })

  it("reads a whole-number offset", () => {
    expect(parseTextQuery(new URLSearchParams("offset=1200"))).toEqual({ offset: 1200 })
  })

  it.each(["-1", "1.5", "abc", "", "1e3"])("rejects offset %j", (value) => {
    expect(parseTextQuery(new URLSearchParams({ offset: value }))).toBeNull()
  })
})
