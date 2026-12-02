/** Calls `fn` with the first value of each `intervalMs` window and drops the rest. */
export function throttle<T>(fn: (value: T) => void, intervalMs: number, now: () => number = Date.now): (value: T) => void {
  let last = Number.NEGATIVE_INFINITY
  return (value) => {
    const current = now()
    if (current - last < intervalMs) return
    last = current
    fn(value)
  }
}
