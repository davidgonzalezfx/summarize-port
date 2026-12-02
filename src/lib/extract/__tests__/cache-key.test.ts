import { describe, expect, it } from "vitest"

import { cacheKeyFor } from "../cache-key"

describe("cacheKeyFor", () => {
  it("maps YouTube short and long forms to the same video key", () => {
    const id = "dQw4w9WgXcQ"
    expect(cacheKeyFor(`https://youtu.be/${id}`)).toBe(`youtube:${id}`)
    expect(cacheKeyFor(`https://www.youtube.com/watch?v=${id}`)).toBe(`youtube:${id}`)
    expect(cacheKeyFor(`https://m.youtube.com/watch?v=${id}&t=42s`)).toBe(`youtube:${id}`)
    expect(cacheKeyFor(`https://www.youtube.com/shorts/${id}`)).toBe(`youtube:${id}`)
    expect(cacheKeyFor(`https://www.youtube.com/embed/${id}`)).toBe(`youtube:${id}`)
  })

  it("maps x.com and twitter.com links to the same tweet key", () => {
    expect(cacheKeyFor("https://x.com/someone/status/1234567890")).toBe("twitter:1234567890")
    expect(cacheKeyFor("https://twitter.com/other/status/1234567890?s=20")).toBe("twitter:1234567890")
  })

  it("strips utm, fbclid and gclid parameters and the fragment from web URLs", () => {
    expect(cacheKeyFor("https://example.com/post?utm_source=x&id=7&fbclid=abc#top")).toBe(
      "web:https://example.com/post?id=7",
    )
    expect(cacheKeyFor("https://example.com/post?gclid=g&UTM_Medium=m")).toBe("web:https://example.com/post")
  })

  it("lowercases the host and sorts query parameters", () => {
    expect(cacheKeyFor("https://EXAMPLE.com/a?b=2&a=1")).toBe("web:https://example.com/a?a=1&b=2")
    expect(cacheKeyFor("https://example.com/a?a=1&b=2")).toBe(cacheKeyFor("https://Example.COM/a?b=2&a=1"))
  })

  it("keeps the path case, which can matter on the server", () => {
    expect(cacheKeyFor("https://example.com/Post")).not.toBe(cacheKeyFor("https://example.com/post"))
  })

  it("returns null for input that is not a URL", () => {
    expect(cacheKeyFor("not a url")).toBeNull()
  })
})
