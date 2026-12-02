import { useState } from "react"
import { toast } from "sonner"

import { fetchPriceSuggestion, saveProfileRequest } from "@/components/common/api"
import { ConnectionFields } from "@/components/settings/connection-fields"
import { toProfileDraft, toProfilePayload, type ProfileDraft, type UpdateProfileDraft } from "@/components/settings/draft"
import { ModelField } from "@/components/settings/model-field"
import { useProfileModels } from "@/components/settings/use-profile-models"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { PublicProfile } from "@/lib/store/types"

export function ProfileForm({
  profile,
  onSaved,
  onCancel,
}: {
  profile: PublicProfile | null
  onSaved: (saved: PublicProfile) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<ProfileDraft>(() => toProfileDraft(profile))
  const [priceError, setPriceError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [priceStatus, setPriceStatus] = useState("")

  const update: UpdateProfileDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }))
    if (key === "baseUrl" || key === "model") setPriceStatus("")
  }
  const endpointChanged = profile !== null && (draft.baseUrl !== profile.baseUrl || draft.apiKey !== profile.apiKey)

  async function suggestPrices() {
    setSuggesting(true)
    const result = await fetchPriceSuggestion(draft.baseUrl, draft.model)
    setSuggesting(false)
    if (!result.ok) {
      setPriceStatus(result.error)
    } else if (!result.suggestion) {
      setPriceStatus("No known price for this model. Enter prices yourself.")
    } else {
      const { provider, model, inputPricePerMTok, outputPricePerMTok } = result.suggestion
      setDraft((current) => ({
        ...current,
        inputPrice: String(inputPricePerMTok),
        outputPrice: String(outputPricePerMTok),
      }))
      setPriceStatus(`Suggested from models.dev: ${provider}/${model}`)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload = toProfilePayload(draft)
    if (!payload) {
      setPriceError("Prices must be zero or more, or left blank.")
      return
    }
    setPriceError(null)
    setSaving(true)
    try {
      onSaved(await saveProfileRequest(payload, profile?.id))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the profile")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="space-y-2">
        <label htmlFor="profileName" className="text-sm font-medium">
          Name
        </label>
        <Input
          id="profileName"
          value={draft.name}
          onChange={(event) => update("name", event.target.value)}
          maxLength={60}
          placeholder="Work gateway"
          required
        />
      </div>

      <ConnectionFields draft={draft} hasApiKey={profile?.hasApiKey ?? false} update={update} />

      {profile ? (
        <SavedProfileModelField
          profileId={profile.id}
          value={draft.model}
          stale={endpointChanged}
          onChange={(model) => update("model", model)}
        />
      ) : (
        <div className="space-y-2">
          <label htmlFor="model" className="text-sm font-medium">
            Model
          </label>
          <Input
            id="model"
            value={draft.model}
            onChange={(event) => update("model", event.target.value)}
            placeholder="Model id, e.g. gpt-4o-mini"
          />
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Price per million tokens (USD)</legend>
        <p className="text-muted-foreground text-xs">Leave both blank if you do not know them. Cost then shows as unknown.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <PriceInput id="inputPrice" label="Input" value={draft.inputPrice} onChange={(value) => update("inputPrice", value)} />
          <PriceInput id="outputPrice" label="Output" value={draft.outputPrice} onChange={(value) => update("outputPrice", value)} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={suggestPrices} disabled={suggesting || saving}>
            {suggesting ? "Suggesting…" : "Suggest prices"}
          </Button>
          <p aria-live="polite" className="text-muted-foreground text-xs">
            {priceStatus}
          </p>
        </div>
        {priceError && (
          <p role="alert" className="text-destructive text-xs">
            {priceError}
          </p>
        )}
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save profile"}
        </Button>
      </DialogFooter>
    </form>
  )
}

function PriceInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Not set"
      />
    </div>
  )
}

/** Model list from the saved endpoint. Shown only for profiles that already exist on the server. */
function SavedProfileModelField({
  profileId,
  value,
  stale,
  onChange,
}: {
  profileId: string
  value: string
  /** True when the URL or key differs from the saved values, so the list is for the old endpoint. */
  stale: boolean
  onChange: (model: string) => void
}) {
  const models = useProfileModels(profileId)
  return (
    <>
      <ModelField value={value} state={models.state} onChange={onChange} onRefresh={models.refresh} />
      {stale && <p className="text-muted-foreground -mt-3 text-xs">Save to refresh the model list.</p>}
    </>
  )
}
