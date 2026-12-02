import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

type Modules = {
  profiles: typeof import("../profiles")
  schema: typeof import("../profile-schema")
  settings: typeof import("../settings")
}

let dataDir: string
let modules: Modules
const settingsFile = () => path.join(dataDir, "settings.json")

const KEY = "sk-stored-key-1234567890"

const newProfile = {
  name: "Work",
  baseUrl: "https://llm.example.com/v1",
  apiKey: KEY,
  model: "model-a",
  inputPricePerMTok: 3,
  outputPricePerMTok: 15,
}

beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), "summarizer-profiles-"))
  process.env.DATA_DIR = dataDir
  modules = {
    profiles: await import("../profiles"),
    schema: await import("../profile-schema"),
    settings: await import("../settings"),
  }
})

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true })
})

beforeEach(async () => {
  await rm(settingsFile(), { force: true })
})

async function seedFlatFile(content: Record<string, unknown>) {
  await writeFile(settingsFile(), JSON.stringify(content), "utf8")
}

async function firstProfileId(): Promise<string> {
  const [first] = await modules.profiles.listProfiles()
  if (!first) throw new Error("expected a profile")
  return first.id
}

describe("migration from the flat settings file", () => {
  it("turns the old connection into a profile named Default and keeps general fields", async () => {
    await seedFlatFile({
      baseUrl: "https://old.example.com/v1",
      apiKey: "sk-old-key-abcdef123456",
      model: "old-model",
      summaryLength: "long",
      language: "fr",
      systemPrompt: "Be brief.",
    })

    const profiles = await modules.profiles.listProfiles()
    expect(profiles).toHaveLength(1)
    expect(profiles[0]).toMatchObject({
      name: "Default",
      baseUrl: "https://old.example.com/v1",
      apiKey: "sk-old-key-abcdef123456",
      model: "old-model",
      inputPricePerMTok: null,
      outputPricePerMTok: null,
    })

    expect(await modules.settings.getSettings()).toEqual({
      summaryLength: "long",
      language: "fr",
      systemPrompt: "Be brief.",
      sourceCache: { enabled: true, reuseDays: 7, failureHours: 6 },
    })

    const written = JSON.parse(await readFile(settingsFile(), "utf8"))
    expect(written).not.toHaveProperty("baseUrl")
    expect(written.profiles).toHaveLength(1)
    expect(written.activeProfileId).toBe(profiles[0]?.id)
  })

  it("replaces an invalid stored base URL with the default rather than sending the key there", async () => {
    await seedFlatFile({ baseUrl: "http://api.example.com/v1", apiKey: "sk-x" })
    const [profile] = await modules.profiles.listProfiles()
    expect(profile?.baseUrl).toBe("http://localhost:4000/v1")
  })

  it("creates the Default profile exactly once when many first reads run at once", async () => {
    const reads = await Promise.all(Array.from({ length: 10 }, () => modules.profiles.listProfiles()))
    const ids = new Set(reads.map((profiles) => profiles[0]?.id))
    expect(ids.size).toBe(1)
    const written = JSON.parse(await readFile(settingsFile(), "utf8"))
    expect(written.profiles).toHaveLength(1)
  })

  it("keeps an unreadable stored profile in the file, skips it in listings and backs up a corrupt file", async () => {
    await writeFile(settingsFile(), "{ not json", "utf8")
    const [profile] = await modules.profiles.listProfiles()
    expect(profile?.name).toBe("Default")
    expect(await readFile(path.join(dataDir, "settings.json.bak"), "utf8")).toBe("{ not json")

    await seedFlatFile({ profiles: [{ id: "bad", name: "" }, { ...newProfile, id: "11111111-1111-4111-8111-111111111111" }] })
    const listed = await modules.profiles.listProfiles()
    expect(listed.map((item) => item.name)).toEqual(["Work"])
    const written = JSON.parse(await readFile(settingsFile(), "utf8"))
    expect(written.profiles).toHaveLength(2)
    expect(written.profiles[1]).toMatchObject({ id: "bad" })
  })

  it("seeds a Default profile when no file exists", async () => {
    const profiles = await modules.profiles.listProfiles()
    expect(profiles.map((profile) => profile.name)).toEqual(["Default"])
    expect(await modules.profiles.getActiveProfileId()).toBe(profiles[0]?.id)
  })
})

describe("profile CRUD", () => {
  it("creates a profile with a generated id and keeps the active one", async () => {
    const seeded = await firstProfileId()
    const created = await modules.profiles.saveProfile(newProfile)
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(created.apiKey).toBe(KEY)
    expect(await modules.profiles.getActiveProfileId()).toBe(seeded)
    expect((await modules.profiles.listProfiles()).map((profile) => profile.id)).toContain(created.id)
  })

  it("keeps the stored key when the masked echo is sent back", async () => {
    const created = await modules.profiles.saveProfile(newProfile)
    const masked = modules.profiles.toPublicProfile(created).apiKey

    await modules.profiles.updateProfile(created.id, { name: "Renamed", apiKey: masked })
    const updated = (await modules.profiles.listProfiles()).find((profile) => profile.id === created.id)
    expect(updated).toMatchObject({ name: "Renamed", apiKey: KEY })
  })

  it("replaces the key when a full key without mask characters is sent", async () => {
    const created = await modules.profiles.saveProfile(newProfile)
    await modules.profiles.updateProfile(created.id, { apiKey: "sk-another-full-key-7777" })
    const updated = (await modules.profiles.listProfiles()).find((profile) => profile.id === created.id)
    expect(updated?.apiKey).toBe("sk-another-full-key-7777")
  })

  it("refuses a masked-looking key that is not the stored mask", async () => {
    const created = await modules.profiles.saveProfile(newProfile)
    await expect(modules.profiles.updateProfile(created.id, { apiKey: "sk-x…wxyz" })).rejects.toMatchObject({
      code: "invalid_key",
      message: "Key was not changed. Enter the full key.",
    })
    const unchanged = (await modules.profiles.listProfiles()).find((profile) => profile.id === created.id)
    expect(unchanged?.apiKey).toBe(KEY)
  })

  it("refuses to update or activate an unknown id", async () => {
    await expect(modules.profiles.updateProfile("missing", { name: "x" })).rejects.toMatchObject({
      code: "not_found",
    })
    await expect(modules.profiles.setActiveProfile("missing")).rejects.toMatchObject({ code: "not_found" })
  })

  it("refuses to delete the last profile", async () => {
    const onlyId = await firstProfileId()
    await expect(modules.profiles.deleteProfile(onlyId)).rejects.toMatchObject({ code: "last_profile" })
    expect(await modules.profiles.listProfiles()).toHaveLength(1)
  })

  it("moves the active profile to the first remaining one when the active one is deleted", async () => {
    const first = await firstProfileId()
    const second = await modules.profiles.saveProfile({ ...newProfile, name: "Second" })
    await modules.profiles.setActiveProfile(second.id)

    await modules.profiles.deleteProfile(second.id)
    expect(await modules.profiles.getActiveProfileId()).toBe(first)
  })

  it("keeps the active profile when a different one is deleted", async () => {
    const first = await firstProfileId()
    const second = await modules.profiles.saveProfile({ ...newProfile, name: "Second" })
    await modules.profiles.setActiveProfile(second.id)

    await modules.profiles.deleteProfile(first)
    expect(await modules.profiles.getActiveProfileId()).toBe(second.id)
    expect((await modules.profiles.listProfiles()).map((profile) => profile.id)).toEqual([second.id])
  })
})

describe("resolveProfile", () => {
  it("resolves the active profile when no id is given", async () => {
    const created = await modules.profiles.saveProfile(newProfile)
    await modules.profiles.setActiveProfile(created.id)
    expect((await modules.profiles.resolveProfile()).id).toBe(created.id)
    expect((await modules.profiles.resolveProfile(created.id)).apiKey).toBe(KEY)
  })

  it("throws a clear error for an unknown id", async () => {
    await expect(modules.profiles.resolveProfile("not-a-profile")).rejects.toThrow("Profile not found")
  })
})

describe("toPublicProfile", () => {
  it("masks the key and reports whether one is stored", () => {
    const masked = modules.profiles.toPublicProfile({ ...newProfile, id: "a", apiKey: KEY })
    expect(masked.apiKey).toBe("sk-…7890")
    expect(masked.hasApiKey).toBe(true)
    expect(JSON.stringify(masked)).not.toContain("stored-key")

    const none = modules.profiles.toPublicProfile({ ...newProfile, id: "b", apiKey: "" })
    expect(none).toMatchObject({ apiKey: "", hasApiKey: false })
  })
})

describe("profile input rules", () => {
  it("refuses a new profile whose key is a masked echo", () => {
    expect(modules.schema.ProfileCreateSchema.safeParse({ ...newProfile, apiKey: "sk-…7890" }).success).toBe(false)
  })

  it("applies the base URL rules to new profiles", () => {
    expect(modules.schema.ProfileCreateSchema.safeParse({ ...newProfile, baseUrl: "http://api.example.com" }).success).toBe(
      false,
    )
    expect(modules.schema.ProfileCreateSchema.safeParse({ ...newProfile, baseUrl: "http://localhost:4000/v1" }).success).toBe(
      true,
    )
  })

  it("requires a name of 1 to 60 characters", () => {
    expect(modules.schema.ProfileCreateSchema.safeParse({ ...newProfile, name: "   " }).success).toBe(false)
    expect(modules.schema.ProfileCreateSchema.safeParse({ ...newProfile, name: "x".repeat(61) }).success).toBe(false)
  })
})

describe("computeCostUsd", () => {
  it("returns null unless both prices are set", () => {
    const tokens = { inputTokens: 1000, outputTokens: 500 }
    expect(modules.profiles.computeCostUsd(tokens, { inputPricePerMTok: null, outputPricePerMTok: 15 })).toBeNull()
    expect(modules.profiles.computeCostUsd(tokens, { inputPricePerMTok: 3, outputPricePerMTok: null })).toBeNull()
    expect(modules.profiles.computeCostUsd(tokens, { inputPricePerMTok: null, outputPricePerMTok: null })).toBeNull()
  })

  it("matches a hand calculation: (in * inPrice + out * outPrice) / 1,000,000", () => {
    // (1000 * 3 + 500 * 15) / 1_000_000 = 0.0105
    const cost = modules.profiles.computeCostUsd(
      { inputTokens: 1000, outputTokens: 500 },
      { inputPricePerMTok: 3, outputPricePerMTok: 15 },
    )
    expect(cost).toBeCloseTo(0.0105, 10)
  })

  it("is zero for zero tokens when both prices are set", () => {
    expect(
      modules.profiles.computeCostUsd(
        { inputTokens: 0, outputTokens: 0 },
        { inputPricePerMTok: 3, outputPricePerMTok: 15 },
      ),
    ).toBe(0)
  })
})

describe("computeCostUsd with unreported token counts", () => {
  it("is null when either count is missing, even with both prices", async () => {
    const { computeCostUsd } = await import("../profiles")
    const priced = { inputPricePerMTok: 1, outputPricePerMTok: 2 }
    expect(computeCostUsd({ inputTokens: null, outputTokens: 10 }, priced)).toBeNull()
    expect(computeCostUsd({ inputTokens: 10, outputTokens: null }, priced)).toBeNull()
  })
})
