import type { Job } from "./types"

/** Runs jobs in the background. The in-process implementation below is the only one today. */
export interface JobRunner {
  /** Queues the job. It runs as soon as a slot is free. */
  start(job: Job): void
  /** Removes a queued job, or aborts a running one. Store status is the caller's job. */
  cancel(id: string): void
}

/** `run` owns every store write for the job and must not throw. The signal aborts on cancel. */
export type JobWork = (job: Job, signal: AbortSignal) => Promise<void>

export function createInProcessRunner({ concurrency, run }: { concurrency: number; run: JobWork }): JobRunner {
  const queue: Job[] = []
  const controllers = new Map<string, AbortController>()
  let active = 0

  function pump(): void {
    while (active < concurrency && queue.length > 0) {
      const job = queue.shift()
      if (!job) return
      const controller = new AbortController()
      controllers.set(job.id, controller)
      active += 1
      run(job, controller.signal)
        .catch((error: unknown) => console.error(`Job ${job.id} crashed:`, error))
        .finally(() => {
          controllers.delete(job.id)
          active -= 1
          pump()
        })
    }
  }

  return {
    start(job) {
      queue.push(job)
      pump()
    },
    cancel(id) {
      const index = queue.findIndex((job) => job.id === id)
      if (index >= 0) {
        queue.splice(index, 1)
        return
      }
      controllers.get(id)?.abort()
    },
  }
}

/** JOB_CONCURRENCY: a whole number from 1 to 16. Anything else falls back to 2. */
export function parseConcurrency(raw: string | undefined): number {
  const value = Number(raw)
  return Number.isInteger(value) && value >= 1 && value <= 16 ? value : 2
}
