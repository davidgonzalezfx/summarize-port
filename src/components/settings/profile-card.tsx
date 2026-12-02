import { Check, Pencil } from "lucide-react"

import { ConfirmDeleteButton } from "@/components/common/confirm-delete-button"
import { USD_FORMAT } from "@/components/summary/usage-totals"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { PublicProfile } from "@/lib/store/types"

function priceSummary(profile: PublicProfile): string {
  if (profile.inputPricePerMTok === null || profile.outputPricePerMTok === null) {
    return "Prices not set. Cost shows as unknown."
  }
  return `${USD_FORMAT.format(profile.inputPricePerMTok)} in, ${USD_FORMAT.format(profile.outputPricePerMTok)} out per million tokens`
}

export function ProfileCard({
  profile,
  active,
  canDelete,
  onUse,
  onEdit,
  onDelete,
}: {
  profile: PublicProfile
  active: boolean
  canDelete: boolean
  onUse: () => void
  onEdit: () => void
  onDelete: () => Promise<void>
}) {
  return (
    <article aria-label={profile.name} className="border-border flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-medium">{profile.name}</h3>
            {active && <Badge>Active</Badge>}
          </div>
          <p className="text-muted-foreground break-all text-sm">{profile.baseUrl}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit profile: ${profile.name}`}>
            <Pencil aria-hidden />
            Edit
          </Button>
          {canDelete && (
            <ConfirmDeleteButton
              label={`Delete profile: ${profile.name}`}
              title="Delete this profile?"
              description="This removes the endpoint, key and model for this profile. Saved summaries are not affected."
              onConfirm={onDelete}
            />
          )}
        </div>
      </div>

      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Model</dt>
        <dd className="break-all">{profile.model || "Not set"}</dd>
        <dt className="text-muted-foreground">API key</dt>
        <dd>{profile.hasApiKey ? profile.apiKey : "No key"}</dd>
        <dt className="text-muted-foreground">Price</dt>
        <dd>{priceSummary(profile)}</dd>
      </dl>

      {!active && (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onUse}>
            <Check aria-hidden />
            Use this profile
          </Button>
        </div>
      )}
    </article>
  )
}
