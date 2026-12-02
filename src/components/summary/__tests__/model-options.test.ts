import { describe, expect, it } from "vitest"
import { modelOptions } from "../model-options"

describe("modelOptions", () => {
  const models = ["a-model", "b-model"]

  it("returns the endpoint list when no model is chosen", () => {
    expect(modelOptions("", models)).toBe(models)
  })

  it("returns the endpoint list when the chosen model is in it", () => {
    expect(modelOptions("b-model", models)).toBe(models)
  })

  it("puts a chosen model that the endpoint does not list first", () => {
    expect(modelOptions("typed-model", models)).toEqual(["typed-model", "a-model", "b-model"])
  })
})
