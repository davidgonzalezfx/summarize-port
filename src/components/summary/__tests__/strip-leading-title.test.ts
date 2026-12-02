import { describe, expect, it } from "vitest"
import { stripLeadingTitle } from "../strip-leading-title"

describe("stripLeadingTitle", () => {
  it("removes a leading heading that repeats the title", () => {
    expect(stripLeadingTitle("## My Title\n\nBody text", "My Title")).toBe("Body text")
  })

  it("compares titles ignoring case and surrounding spaces", () => {
    expect(stripLeadingTitle("## my title  \nBody", "  MY TITLE ")).toBe("Body")
  })

  it("keeps the content when the heading differs from the title", () => {
    const content = "## Other heading\n\nBody"
    expect(stripLeadingTitle(content, "My Title")).toBe(content)
  })

  it("keeps the content when there is no leading heading", () => {
    const content = "Intro paragraph\n\n## My Title\n\nBody"
    expect(stripLeadingTitle(content, "My Title")).toBe(content)
  })

  it("accepts leading whitespace and CRLF line endings", () => {
    expect(stripLeadingTitle("  ## Title\r\n\r\nBody", "Title")).toBe("Body")
  })
})
