import { useCallback, useState } from "react"
import { fetchModels, type ModelListResult } from "@/components/common/api"
import { useFetchOnMount } from "@/hooks/use-fetch-on-mount"

export type ModelListState =
  | { status: "loading"; models: string[] }
  | { status: "ready"; models: string[] }
  | { status: "error"; error: string }

/** Loads model ids once on mount. `refresh` keeps the previous list visible while it reloads. */
export function useModelList(): { state: ModelListState; refresh: () => void } {
  const [state, setState] = useState<ModelListState>({ status: "loading", models: [] })

  useFetchOnMount(fetchModels, { onSuccess: (result) => setState(toState(result)) })

  const refresh = useCallback(() => {
    setState((previous) => ({ status: "loading", models: previous.status === "error" ? [] : previous.models }))
    void fetchModels().then((result) => setState(toState(result)))
  }, [])

  return { state, refresh }
}

function toState(result: ModelListResult): ModelListState {
  return result.ok ? { status: "ready", models: result.models } : { status: "error", error: result.error }
}
