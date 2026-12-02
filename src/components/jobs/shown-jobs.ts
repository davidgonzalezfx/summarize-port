const shownJobIds = new Set<string>()

/** Marks a job as shown on screen, so the completion toast is not repeated for it. Returns the unmark function. */
export function showJob(id: string): () => void {
  shownJobIds.add(id)
  return () => {
    shownJobIds.delete(id)
  }
}

export function isShownJob(id: string): boolean {
  return shownJobIds.has(id)
}
