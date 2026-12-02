import { randomUUID } from "node:crypto"

import { hasMaskCharacter, maskApiKey, type ProfileCreateInput, type ProfilePatchInput } from "./profile-schema"
import { readSettingsFile, updateSettingsFile, type SettingsFile } from "./settings-file"
import type { Profile, PublicProfile, ResolvedProfile, Usage } from "./types"

export type { Profile, PublicProfile, ResolvedProfile, Usage } from "./types"

export class ProfileError extends Error {
  constructor(
    readonly code: "not_found" | "last_profile" | "invalid_key",
    message: string,
  ) {
    super(message)
    this.name = "ProfileError"
  }
}

const NOT_FOUND_MESSAGE = "Profile not found. Choose another profile in Settings."
const KEY_NOT_CHANGED_MESSAGE = "Key was not changed. Enter the full key."

export function toPublicProfile(profile: Profile): PublicProfile {
  const { apiKey, ...rest } = profile
  return { ...rest, apiKey: maskApiKey(apiKey), hasApiKey: apiKey.length > 0 }
}

export async function listProfiles(): Promise<Profile[]> {
  return (await readSettingsFile()).profiles
}

export async function getActiveProfileId(): Promise<string> {
  return (await readSettingsFile()).activeProfileId
}

/** The profile with this id, or the active one when `profileId` is undefined. Throws when not found. */
export async function resolveProfile(profileId?: string): Promise<ResolvedProfile> {
  const file = await readSettingsFile()
  const id = profileId ?? file.activeProfileId
  const profile = file.profiles.find((candidate) => candidate.id === id)
  if (!profile) throw new ProfileError("not_found", NOT_FOUND_MESSAGE)
  return profile
}

export function saveProfile(input: ProfileCreateInput): Promise<Profile> {
  return updateSettingsFile((file) => {
    const profile: Profile = { ...input, id: randomUUID() }
    file.profiles.push(profile)
    return profile
  })
}

function indexOfProfile(file: SettingsFile, id: string): number {
  const index = file.profiles.findIndex((profile) => profile.id === id)
  if (index === -1) throw new ProfileError("not_found", NOT_FOUND_MESSAGE)
  return index
}

/**
 * A masked key in the patch keeps the stored key. Any other masked-looking value is refused,
 * because it cannot be the stored key and must not be saved as one.
 */
function withoutMaskedKey(storedKey: string, patch: ProfilePatchInput): ProfilePatchInput {
  if (patch.apiKey === undefined || !hasMaskCharacter(patch.apiKey)) return patch
  if (patch.apiKey !== maskApiKey(storedKey)) throw new ProfileError("invalid_key", KEY_NOT_CHANGED_MESSAGE)
  const changes = { ...patch }
  delete changes.apiKey
  return changes
}

/** Other fields are replaced when present. */
export function updateProfile(id: string, patch: ProfilePatchInput): Promise<Profile> {
  return updateSettingsFile((file) => {
    const index = indexOfProfile(file, id)
    const current = file.profiles[index]
    const updated: Profile = { ...current, ...withoutMaskedKey(current.apiKey, patch) }
    file.profiles[index] = updated
    return updated
  })
}

/** Refuses the last remaining profile. If the deleted one was active, the first remaining one becomes active. */
export function deleteProfile(id: string): Promise<void> {
  return updateSettingsFile((file) => {
    const index = indexOfProfile(file, id)
    if (file.profiles.length === 1) {
      throw new ProfileError("last_profile", "The last profile cannot be deleted. Add another profile first.")
    }
    file.profiles.splice(index, 1)
    if (file.activeProfileId === id) file.activeProfileId = file.profiles[0].id
  })
}

export function setActiveProfile(id: string): Promise<void> {
  return updateSettingsFile((file) => {
    indexOfProfile(file, id)
    file.activeProfileId = id
  })
}

/**
 * Cost in USD, or null unless both token counts and both prices are known. Prices are per million tokens.
 */
export function computeCostUsd(
  tokens: Pick<Usage, "inputTokens" | "outputTokens">,
  profile: Pick<Profile, "inputPricePerMTok" | "outputPricePerMTok">,
): number | null {
  const { inputTokens, outputTokens } = tokens
  const { inputPricePerMTok, outputPricePerMTok } = profile
  if (inputTokens === null || outputTokens === null) return null
  if (inputPricePerMTok === null || outputPricePerMTok === null) return null
  return (inputTokens * inputPricePerMTok + outputTokens * outputPricePerMTok) / 1_000_000
}
