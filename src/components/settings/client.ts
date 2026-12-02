import { readErrorMessage } from "@/components/summary/api"
import type { SettingsDraft } from "@/components/settings/draft"
import type { PublicSettings } from "@/lib/store/types"

export async function fetchSettings(): Promise<PublicSettings> {
  const response = await fetch("/api/settings", { cache: "no-store" })
  if (!response.ok) throw new Error("Could not load settings.")
  return (await response.json()) as PublicSettings
}

export async function saveSettings(draft: SettingsDraft): Promise<PublicSettings> {
  let response: Response
  try {
    response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    })
  } catch {
    throw new Error("Could not save settings. Check that the server is running.")
  }
  if (!response.ok) throw new Error(await readErrorMessage(response, "Could not save settings"))
  return (await response.json()) as PublicSettings
}
