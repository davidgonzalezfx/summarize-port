"use client"

import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { modelOptions } from "@/components/summary/model-options"
import { useModelList } from "@/components/summary/use-model-list"

export function ModelSelect({ value, onValueChange }: { value: string; onValueChange: (model: string) => void }) {
  const { state, refresh } = useModelList()
  const loading = state.status === "loading"

  return (
    <div className="flex items-center gap-2">
      <span id="model-label" className="text-muted-foreground text-sm">
        Model
      </span>
      {state.status === "error" ? (
        <div className="flex flex-col gap-1">
          <Input
            aria-labelledby="model-label"
            className="h-8 w-56"
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
          />
          <p role="alert" className="text-destructive text-xs">
            Could not load models: {state.error}
          </p>
        </div>
      ) : (
        <Select value={value} onValueChange={onValueChange} disabled={loading}>
          <SelectTrigger aria-labelledby="model-label" className="w-56" size="sm">
            <SelectValue />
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
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        onClick={refresh}
        disabled={loading}
        aria-label="Refresh model list"
      >
        <RefreshCw className={loading ? "animate-spin" : undefined} />
      </Button>
    </div>
  )
}
