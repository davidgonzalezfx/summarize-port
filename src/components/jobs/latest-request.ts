/** Tracks the newest of several overlapping requests, so an older response never replaces a newer one. */
export function createLatestRequest() {
  let latest = 0
  return {
    next(): number {
      latest += 1
      return latest
    },
    isCurrent(request: number): boolean {
      return request === latest
    },
  }
}
