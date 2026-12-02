export const JOBS_CHANGED_EVENT = "summarizer:jobs-changed"

/** Tells every mounted job list to reload now instead of waiting for its next poll. */
export function notifyJobsChanged(): void {
  window.dispatchEvent(new Event(JOBS_CHANGED_EVENT))
}
