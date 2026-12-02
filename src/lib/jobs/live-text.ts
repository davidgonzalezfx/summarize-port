/** Text a running job has produced so far. Kept in memory only, never written to disk. */
export const LIVE_TEXT_CAP = 200_000

type LiveTextStore = Map<string, string>

// On globalThis so the runner and the text route share one store even when Next bundles them separately.
const STORE_KEY = "summarizerLiveText"
const holder = globalThis as unknown as { [STORE_KEY]?: LiveTextStore }
const entries: LiveTextStore = (holder[STORE_KEY] ??= new Map())

export function startLiveText(id: string): void {
  entries.set(id, "")
}

/** Appends a delta. Text past the cap is dropped, so the first part is always kept and never ends in a lone high surrogate. */
export function appendLiveText(id: string, delta: string): void {
  const current = entries.get(id)
  if (current === undefined) return
  const room = LIVE_TEXT_CAP - current.length
  if (room <= 0) return
  let kept = delta.slice(0, room)
  if (isHighSurrogate(kept.charCodeAt(kept.length - 1))) kept = kept.slice(0, -1)
  entries.set(id, current + kept)
}

/** The text after `offset` (in characters), or null when the job has no live text. */
export function readLiveText(id: string, offset: number): string | null {
  const current = entries.get(id)
  if (current === undefined) return null
  return current.slice(offset)
}

export function finishLiveText(id: string): void {
  entries.delete(id)
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}
