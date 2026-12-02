"use client"

import { Save } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { saveSettingsRequest } from "@/components/common/api"
import { toDraft, type SettingsDraft, type UpdateDraft } from "@/components/settings/draft"
import { OutputFields } from "@/components/settings/output-fields"
import { ProfilesSection } from "@/components/settings/profiles-section"
import { PromptCard } from "@/components/settings/prompt-card"
import { SourceCacheCard } from "@/components/settings/source-cache-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { PublicSettings } from "@/lib/store/types"

export function SettingsForm({ initial }: { initial: PublicSettings }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(initial))
  const [saving, setSaving] = useState(false)

  const update: UpdateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }))

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const next = await saveSettingsRequest(draft)
      setSaved(next)
      setDraft(toDraft(next))
      toast.success("Settings saved")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ProfilesSection />

      <form onSubmit={save} className="flex flex-col gap-6">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Summary output</CardTitle>
            <CardDescription>How long summaries are and which language they are written in.</CardDescription>
          </CardHeader>
          <CardContent>
            <OutputFields draft={draft} update={update} />
          </CardContent>
        </Card>

        <SourceCacheCard draft={draft} update={update} />

        <PromptCard
          value={draft.systemPrompt}
          defaultPrompt={saved.defaultSystemPrompt}
          onChange={(systemPrompt) => update("systemPrompt", systemPrompt)}
        />

        <div className="flex max-w-2xl justify-end">
          <Button type="submit" disabled={saving}>
            <Save />
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>
    </div>
  )
}
