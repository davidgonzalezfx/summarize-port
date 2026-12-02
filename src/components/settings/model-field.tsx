import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { modelOptions } from "@/components/summary/model-options"
import type { ModelListState } from "@/components/settings/use-profile-models"

export function ModelField({
  value,
  state,
  onChange,
  onRefresh,
}: {
  value: string
  state: ModelListState
  onChange: (model: string) => void
  onRefresh: () => void
}) {
  const loading = state.status === "loading"

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="model" className="text-sm font-medium">
          Model
        </label>
        <Button type="button" variant="ghost" size="sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={loading ? "motion-safe:animate-spin" : undefined} />
          Refresh
        </Button>
      </div>
      {state.status === "error" ? (
        <>
          <Input
            id="model"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Model id, e.g. gpt-4o-mini"
            aria-describedby="model-error"
          />
          <p id="model-error" role="alert" className="text-destructive text-xs">
            Could not load models: {state.error} Type the model id instead.
          </p>
        </>
      ) : (
        <Select value={value} onValueChange={onChange} disabled={loading}>
          <SelectTrigger id="model" className="w-full" aria-busy={loading}>
            <SelectValue placeholder="Select a model" />
          </SelectTrigger>
          <SelectContent>
            {modelOptions(value, state.models).map((model) => (
              <SelectItem key={model} value={model}>
                {model}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {loading && (
        <span role="status" className="text-muted-foreground text-xs">
          Loading models…
        </span>
      )}
    </div>
  )
}
