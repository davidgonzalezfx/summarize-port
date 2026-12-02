import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

type SettingsModule = typeof import("../settings")

let dataDir: string
let settings: SettingsModule

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-cache-settings-"))
  process.env.DATA_DIR = dataDir
  settings = await import("../settings")
})

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

describe("source cache defaults", () => {
  it("are enabled, 7 days and 6 hours when every stored field is invalid", async () => {
    await mkdir(dataDir, { recursive: true })
    await writeFile(
      path.join(dataDir, "settings.json"),
      JSON.stringify({ general: { sourceCache: { enabled: "yes", reuseDays: 0, failureHours: 2.5 } }, profiles: [] }),
    )
    expect((await settings.getSettings()).sourceCache).toEqual({ enabled: true, reuseDays: 7, failureHours: 6 })
  })

  it("fall back per field, keeping the other saved values", async () => {
    await writeFile(
      path.join(dataDir, "settings.json"),
      JSON.stringify({ general: { sourceCache: { enabled: false, reuseDays: 0, failureHours: 24 } }, profiles: [] }),
    )
    expect((await settings.getSettings()).sourceCache).toEqual({ enabled: false, reuseDays: 7, failureHours: 24 })
  })
})

describe("source cache patch validation", () => {
  it.each([1, 7, 90])("accepts reuseDays %i", (reuseDays) => {
    expect(() => settings.SettingsPatchSchema.parse({ sourceCache: { reuseDays } })).not.toThrow()
  })

  it.each([0, 91, 1.5, "7", null])("rejects reuseDays %j", (reuseDays) => {
    expect(() => settings.SettingsPatchSchema.parse({ sourceCache: { reuseDays } })).toThrow()
  })

  it.each([1, 6, 168])("accepts failureHours %i", (failureHours) => {
    expect(() => settings.SettingsPatchSchema.parse({ sourceCache: { failureHours } })).not.toThrow()
  })

  it.each([0, 169, 6.5, "6"])("rejects failureHours %j", (failureHours) => {
    expect(() => settings.SettingsPatchSchema.parse({ sourceCache: { failureHours } })).toThrow()
  })

  it("rejects unknown keys inside sourceCache", () => {
    expect(() => settings.SettingsPatchSchema.parse({ sourceCache: { enabled: true, extra: 1 } })).toThrow()
  })
})

describe("source cache in settings.json", () => {
  it("loads the defaults when an existing file has no sourceCache", async () => {
    await mkdir(dataDir, { recursive: true })
    await writeFile(
      path.join(dataDir, "settings.json"),
      JSON.stringify({ general: { summaryLength: "short", language: "en", systemPrompt: "Be brief." }, profiles: [] }),
    )

    const loaded = await settings.getSettings()
    expect(loaded.sourceCache).toEqual({ enabled: true, reuseDays: 7, failureHours: 6 })
    expect(loaded.summaryLength).toBe("short")
  })

  it("merges a partial sourceCache patch with the stored values", async () => {
    const saved = await settings.saveSettings({ sourceCache: { reuseDays: 30 } })
    expect(saved.sourceCache).toEqual({ enabled: true, reuseDays: 30, failureHours: 6 })

    const written = JSON.parse(await readFile(path.join(dataDir, "settings.json"), "utf8"))
    expect(written.general.sourceCache).toEqual({ enabled: true, reuseDays: 30, failureHours: 6 })
  })
})
