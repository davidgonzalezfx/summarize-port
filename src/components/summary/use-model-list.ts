import { useCallback, useEffect, useState } from "react"
import { fetchModels, type ModelListResult } from "@/components/summary/api"

export type ModelListState =
  | { status: "loading"; models: string[] }
  | { status: "ready"; models: string[] }
  | { status: "error"; error: string }

/** Loads model ids once on mount. `refresh` keeps the previous list visible while it reloads. */
export function useModelList(): { state: ModelListState; refresh: () => void } {
  const [state, setState] = useState<ModelListState>({ status: "loading", models: [] })

  useEffect(() => {
    let active = true
    void fetchModels().then((result) => {
      if (active) setState(toState(result))
    })
    return () => {
      active = false
    }
  }, [])

  const refresh = useCallback(() => {
    setState((previous) => ({ status: "loading", models: previous.status === "error" ? [] : previous.models }))
    void fetchModels().then((result) => setState(toState(result)))
  }, [])

  return { state, refresh }
}

/** Keeps the current value selectable even when the endpoint's list does not contain it. */
export function modelOptions(value: string, models: string[]): string[] {
  if (value === "" || models.includes(value)) return models
  return [value, ...models]
}

function toState(result: ModelListResult): ModelListState {
  return result.ok ? { status: "ready", models: result.models } : { status: "error", error: result.error }
}
