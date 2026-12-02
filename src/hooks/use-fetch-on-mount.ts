import { useEffect } from "react"

/**
 * Runs `load` on mount and again when `deps` change. A result that arrives after unmount
 * or after `deps` change is dropped. `load` and the handlers are only read when the effect runs.
 */
export function useFetchOnMount<T>(
  load: () => Promise<T>,
  handlers: { onSuccess: (value: T) => void; onError?: () => void },
  deps: readonly unknown[] = [],
): void {
  useEffect(() => {
    let active = true
    load().then(
      (value) => {
        if (active) handlers.onSuccess(value)
      },
      () => {
        if (active) handlers.onError?.()
      },
    )
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only `deps` re-run the effect
  }, deps)
}
