import { describe, expect, it } from "vitest"
import { collapseWhitespace, decodeEntities } from "../text"

describe("decodeEntities", () => {
  it("decodes the named entities, ignoring case", () => {
    expect(decodeEntities("&amp; &lt;b&gt; &quot;q&quot; &apos;a&apos; &AMP;")).toBe("& <b> \"q\" 'a' &")
  })

  it("turns a non-breaking space into a plain space", () => {
    expect(decodeEntities("a&nbsp;b")).toBe("a b")
  })

  it("decodes decimal and hex numeric references", () => {
    expect(decodeEntities("&#65;&#x42;&#X43;")).toBe("ABC")
  })

  it("keeps unknown names and out-of-range code points as written", () => {
    expect(decodeEntities("&unknown; &#0; &#x110000;")).toBe("&unknown; &#0; &#x110000;")
  })

  it("leaves text without entities unchanged", () => {
    expect(decodeEntities("plain & simple")).toBe("plain & simple")
  })
})

describe("collapseWhitespace", () => {
  it("collapses runs of whitespace and trims the ends", () => {
    expect(collapseWhitespace("  a \n\t b  ")).toBe("a b")
  })

  it("returns an empty string for whitespace only", () => {
    expect(collapseWhitespace(" \n\t ")).toBe("")
  })
})
