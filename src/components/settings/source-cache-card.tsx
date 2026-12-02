import { useState } from "react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { SettingsDraft, UpdateDraft } from "@/components/settings/draft"

export function SourceCacheCard({ draft, update }: { draft: SettingsDraft; update: UpdateDraft }) {
  const { enabled, reuseDays, failureHours } = draft.sourceCache
  const setCache = (patch: Partial<SettingsDraft["sourceCache"]>) => update("sourceCache", { ...draft.sourceCache, ...patch })

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Source cache</CardTitle>
        <CardDescription>Reuse the text of a link you already fetched, so it is not downloaded again.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="sourceCacheEnabled" className="text-sm font-medium">
            Reuse extracted text
          </label>
          <Switch id="sourceCacheEnabled" checked={enabled} onCheckedChange={(checked) => setCache({ enabled: checked })} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <RangeField
            id="sourceCacheReuseDays"
            label="Reuse for (days)"
            hint="After this, the link is fetched again."
            value={reuseDays}
            min={1}
            max={90}
            disabled={!enabled}
            onValid={(value) => setCache({ reuseDays: value })}
          />
          <RangeField
            id="sourceCacheFailureHours"
            label="Remember failed links for (hours)"
            hint="A link that failed is not tried again until then."
            value={failureHours}
            min={1}
            max={168}
            disabled={!enabled}
            onValid={(value) => setCache({ failureHours: value })}
          />
        </div>
      </CardContent>
    </Card>
  )
}

type RangeFieldProps = {
  id: string
  label: string
  hint: string
  value: number
  min: number
  max: number
  disabled: boolean
  onValid: (value: number) => void
}

/** Keeps the typed text, so the field can be cleared. Only whole numbers in range reach the draft. */
function RangeField({ id, label, hint, value, min, max, disabled, onValid }: RangeFieldProps) {
  const [text, setText] = useState(String(value))
  const [syncedValue, setSyncedValue] = useState(value)
  // Re-sync when the saved value changes from outside this field, e.g. after a save or a reset.
  if (value !== syncedValue) {
    setSyncedValue(value)
    if (parseWhole(text, min, max) !== value) setText(String(value))
  }

  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const invalid = !disabled && parseWhole(text, min, max) === null
  const describedBy = invalid ? errorId : hintId

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={text}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          setText(event.target.value)
          const parsed = parseWhole(event.target.value, min, max)
          if (parsed !== null) onValid(parsed)
        }}
      />
      {invalid ? (
        <p id={errorId} aria-live="polite" className="text-destructive text-xs">
          Enter a whole number from {min} to {max}.
        </p>
      ) : (
        <p id={hintId} className="text-muted-foreground text-xs">
          {min} to {max}. {hint}
        </p>
      )}
    </div>
  )
}

/** The whole number in [min, max] that the text holds, or null when it is empty, not whole or out of range. */
function parseWhole(text: string, min: number, max: number): number | null {
  const trimmed = text.trim()
  if (trimmed === "") return null
  const value = Number(trimmed)
  return Number.isInteger(value) && value >= min && value <= max ? value : null
}
