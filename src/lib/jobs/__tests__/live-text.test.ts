import { describe, expect, it } from "vitest"

import { appendLiveText, finishLiveText, LIVE_TEXT_CAP, readLiveText, startLiveText } from "../live-text"

describe("live text", () => {
  it("returns the text after an offset", () => {
    startLiveText("a")
    appendLiveText("a", "Hello ")
    appendLiveText("a", "world")
    expect(readLiveText("a", 0)).toBe("Hello world")
    expect(readLiveText("a", 6)).toBe("world")
    expect(readLiveText("a", 11)).toBe("")
    expect(readLiveText("a", 50)).toBe("")
    finishLiveText("a")
  })

  it("returns null for a job without live text", () => {
    expect(readLiveText("missing", 0)).toBeNull()
  })

  it("ignores appends before start and after finish", () => {
    appendLiveText("b", "early")
    expect(readLiveText("b", 0)).toBeNull()
    startLiveText("b")
    appendLiveText("b", "kept")
    finishLiveText("b")
    appendLiveText("b", "late")
    expect(readLiveText("b", 0)).toBeNull()
  })

  it("keeps the first characters once the cap is reached", () => {
    startLiveText("c")
    appendLiveText("c", "x".repeat(LIVE_TEXT_CAP - 3))
    appendLiveText("c", "abcdef")
    appendLiveText("c", "more")
    const text = readLiveText("c", 0) ?? ""
    expect(text.length).toBe(LIVE_TEXT_CAP)
    expect(text.endsWith("abc")).toBe(true)
    finishLiveText("c")
  })

  it("does not leave a lone high surrogate at the cap", () => {
    startLiveText("e")
    appendLiveText("e", "x".repeat(LIVE_TEXT_CAP - 1))
    appendLiveText("e", "\u{1F600}")
    const text = readLiveText("e", 0) ?? ""
    expect(text.length).toBe(LIVE_TEXT_CAP - 1)
    expect(text.endsWith("x")).toBe(true)
    finishLiveText("e")
  })

  it("keeps a full surrogate pair that fits under the cap", () => {
    startLiveText("f")
    appendLiveText("f", "x".repeat(LIVE_TEXT_CAP - 2))
    appendLiveText("f", "\u{1F600}")
    expect(readLiveText("f", 0)?.endsWith("\u{1F600}")).toBe(true)
    finishLiveText("f")
  })

  it("starts empty again when a job is started twice", () => {
    startLiveText("d")
    appendLiveText("d", "old")
    startLiveText("d")
    expect(readLiveText("d", 0)).toBe("")
    finishLiveText("d")
  })
})
