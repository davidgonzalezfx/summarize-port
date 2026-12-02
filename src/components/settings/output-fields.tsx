import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { SettingsDraft, UpdateDraft } from "@/components/settings/draft"
import { SUMMARY_WORD_TARGETS } from "@/lib/prompts"

export function OutputFields({ draft, update }: { draft: SettingsDraft; update: UpdateDraft }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2">
        <label htmlFor="summaryLength" className="text-sm font-medium">
          Summary length
        </label>
        <Select
          value={draft.summaryLength}
          onValueChange={(value) => update("summaryLength", value as SettingsDraft["summaryLength"])}
        >
          <SelectTrigger id="summaryLength" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="short">{`Short (about ${SUMMARY_WORD_TARGETS.short} words)`}</SelectItem>
            <SelectItem value="medium">{`Medium (about ${SUMMARY_WORD_TARGETS.medium} words)`}</SelectItem>
            <SelectItem value="long">{`Long (about ${SUMMARY_WORD_TARGETS.long} words)`}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <label htmlFor="language" className="text-sm font-medium">
          Output language
        </label>
        <Input
          id="language"
          value={draft.language}
          onChange={(event) => update("language", event.target.value)}
          placeholder="auto"
          aria-describedby="language-hint"
          required
        />
        <p id="language-hint" className="text-muted-foreground text-xs">
          &quot;auto&quot; matches the source. Or use a tag such as en or de.
        </p>
      </div>
    </div>
  )
}
