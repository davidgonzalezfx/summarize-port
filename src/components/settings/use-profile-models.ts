import { useCallback, useState } from "react"

import { fetchProfileModels, type ModelListResult } from "@/components/common/api"
import { useFetchOnMount } from "@/hooks/use-fetch-on-mount"

export type ModelListState =
  | { status: "loading"; models: string[] }
  | { status: "ready"; models: string[] }
  | { status: "error"; error: string }

/** Model ids for one saved profile, loaded on mount. `refresh` keeps the previous list visible while it reloads. */
export function useProfileModels(profileId: string): { state: ModelListState; refresh: () => void } {
  const [state, setState] = useState<ModelListState>({ status: "loading", models: [] })

  useFetchOnMount(
    () => fetchProfileModels(profileId),
    { onSuccess: (result) => setState(toState(result)) },
    [profileId],
  )

  const refresh = useCallback(() => {
    setState((previous) => ({ status: "loading", models: previous.status === "error" ? [] : previous.models }))
    void fetchProfileModels(profileId).then((result) => setState(toState(result)))
  }, [profileId])

  return { state, refresh }
}

function toState(result: ModelListResult): ModelListState {
  return result.ok ? { status: "ready", models: result.models } : { status: "error", error: result.error }
}
