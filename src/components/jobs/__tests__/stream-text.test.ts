import { describe, expect, it } from "vitest"

import { visibleStreamText } from "../stream-text"

describe("visibleStreamText", () => {
  it("removes a leading title line that repeats the title", () => {
    expect(visibleStreamText("## My Title\n\nBody", "My Title")).toBe("Body")
  })

  it("holds back an incomplete first heading line", () => {
    expect(visibleStreamText("## My Ti", "My Title")).toBe("")
    expect(visibleStreamText("#", "My Title")).toBe("")
  })

  it("keeps a heading that does not repeat the title", () => {
    expect(visibleStreamText("## Other\n\nBody", "My Title")).toBe("## Other\n\nBody")
  })

  it("passes plain text through as it streams", () => {
    expect(visibleStreamText("Plain start", "My Title")).toBe("Plain start")
  })
})
