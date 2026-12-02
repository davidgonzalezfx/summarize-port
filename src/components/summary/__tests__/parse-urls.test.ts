import { describe, expect, it } from "vitest"
import { parseUrls } from "../parse-urls"

describe("parseUrls", () => {
  it("splits on commas and whitespace", () => {
    expect(parseUrls("https://a.example/x, https://b.example/y\nhttps://c.example/z")).toEqual({
      valid: ["https://a.example/x", "https://b.example/y", "https://c.example/z"],
      invalid: [],
    })
  })

  it("accepts a single link with surrounding spaces", () => {
    expect(parseUrls("   http://a.example/  ")).toEqual({
      valid: ["http://a.example/"],
      invalid: [],
    })
  })

  it("ignores empty items from repeated or trailing separators", () => {
    expect(parseUrls(",, https://a.example ,,  ,")).toEqual({
      valid: ["https://a.example"],
      invalid: [],
    })
  })

  it("returns nothing for blank input", () => {
    expect(parseUrls(" , \n ")).toEqual({ valid: [], invalid: [] })
  })

  it("dedupes links that normalise to the same address", () => {
    expect(parseUrls("https://a.example, https://A.example/, https://a.example")).toEqual({
      valid: ["https://a.example"],
      invalid: [],
    })
  })

  it("keeps different paths and queries as separate links", () => {
    expect(parseUrls("https://a.example/1 https://a.example/2").valid).toEqual([
      "https://a.example/1",
      "https://a.example/2",
    ])
  })

  it("rejects other schemes with a scheme reason", () => {
    expect(parseUrls("ftp://files.example/a, javascript:alert(1), mailto:a@b.example")).toEqual({
      valid: [],
      invalid: [
        {
          value: "ftp://files.example/a",
          reason: "only http and https links are supported",
        },
        {
          value: "javascript:alert(1)",
          reason: "only http and https links are supported",
        },
        {
          value: "mailto:a@b.example",
          reason: "only http and https links are supported",
        },
      ],
    })
  })

  it("rejects malformed values", () => {
    expect(parseUrls("not-a-url, example.com, ftp:, https://, http://[bad")).toEqual({
      valid: [],
      invalid: [
        { value: "not-a-url", reason: "not a valid link" },
        { value: "example.com", reason: "not a valid link" },
        { value: "ftp:", reason: "not a valid link" },
        { value: "https://", reason: "not a valid link" },
        { value: "http://[bad", reason: "not a valid link" },
      ],
    })
  })

  it("keeps valid links and reports invalid ones in one pass", () => {
    const result = parseUrls("https://ok.example, not-a-url, https://ok.example, ftp://x.example")
    expect(result.valid).toEqual(["https://ok.example"])
    expect(result.invalid.map((item) => item.value)).toEqual(["not-a-url", "ftp://x.example"])
  })

  it("lists a repeated invalid value once", () => {
    expect(parseUrls("nope, nope").invalid).toEqual([{ value: "nope", reason: "not a valid link" }])
  })
})
