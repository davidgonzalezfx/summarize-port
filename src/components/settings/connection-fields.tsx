import { Input } from "@/components/ui/input"
import type { ProfileDraft, UpdateProfileDraft } from "@/components/settings/draft"

export function ConnectionFields({
  draft,
  hasApiKey,
  update,
}: {
  draft: Pick<ProfileDraft, "baseUrl" | "apiKey">
  hasApiKey: boolean
  update: UpdateProfileDraft
}) {
  return (
    <>
      <div className="space-y-2">
        <label htmlFor="baseUrl" className="text-sm font-medium">
          Base URL
        </label>
        <Input
          id="baseUrl"
          type="url"
          value={draft.baseUrl}
          onChange={(event) => update("baseUrl", event.target.value)}
          placeholder="http://localhost:4000/v1"
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="apiKey" className="text-sm font-medium">
          API key
        </label>
        <Input
          id="apiKey"
          type="password"
          autoComplete="off"
          value={draft.apiKey}
          onChange={(event) => update("apiKey", event.target.value)}
          placeholder="sk-…"
          aria-describedby="apiKey-hint"
        />
        <p id="apiKey-hint" className="text-muted-foreground text-xs">
          {hasApiKey
            ? "A key is stored. It stays unchanged unless you edit or replace the masked value."
            : "No key stored. Enter one, or leave blank if your endpoint does not need one."}
        </p>
      </div>
    </>
  )
}
