import { randomUUID } from "node:crypto"
import { readdir, unlink } from "node:fs/promises"
import path from "node:path"

import { getDataDir, isNotFound, isValidId, readJsonFile, writeJsonAtomic } from "../store/fs-utils"
import type { Job } from "./types"

const jobsDir = () => path.join(getDataDir(), "jobs")
const jobFile = (id: string) => path.join(jobsDir(), `${id}.json`)

// One promise chain per job id: a progress write and a completion write for the same job must not interleave.
const writeQueues = new Map<string, Promise<unknown>>()

function serializeWrites<T>(id: string, task: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(id) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(task)
  const tail = run.catch(() => undefined)
  writeQueues.set(id, tail)
  void tail.then(() => {
    if (writeQueues.get(id) === tail) writeQueues.delete(id)
  })
  return run
}

export type NewJob = Pick<Job, "sourceId" | "profileId" | "model" | "snapshot">

export async function createJob(input: NewJob, now: string = new Date().toISOString()): Promise<Job> {
  const job: Job = {
    ...input,
    id: randomUUID(),
    status: "queued",
    charsReceived: 0,
    chatId: null,
    supersededBy: null,
    error: null,
    usage: null,
    createdAt: now,
    updatedAt: now,
  }
  await writeJsonAtomic(jobFile(job.id), job)
  return job
}

/** Returns null for a missing or unreadable job. Unreadable files are logged by id only. */
export async function getJob(id: string): Promise<Job | null> {
  if (!isValidId(id)) return null
  try {
    return await readJsonFile<Job>(jobFile(id))
  } catch {
    console.error(`Skipping unreadable job ${id}`)
    return null
  }
}

/** All jobs, newest first. */
export async function listJobs(): Promise<Job[]> {
  let entries: string[]
  try {
    entries = await readdir(jobsDir())
  } catch {
    return []
  }
  const ids = entries.filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -".json".length))
  const jobs = await Promise.all(ids.filter(isValidId).map((id) => getJob(id)))
  return jobs
    .filter((job): job is Job => job !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/**
 * Applies `change` to the stored job and writes the result. Returns null when the job does not exist.
 * If `change` throws, nothing is written and the error propagates.
 */
export function updateJob(id: string, change: (job: Job) => Job): Promise<Job | null> {
  if (!isValidId(id)) return Promise.resolve(null)
  return serializeWrites(id, async () => {
    const job = await getJob(id)
    if (!job) return null
    const updated = change(job)
    await writeJsonAtomic(jobFile(id), updated)
    return updated
  })
}

/** Returns false when the job does not exist. */
export function deleteJob(id: string): Promise<boolean> {
  if (!isValidId(id)) return Promise.resolve(false)
  return serializeWrites(id, async () => {
    try {
      await unlink(jobFile(id))
      return true
    } catch (error) {
      if (isNotFound(error)) return false
      throw error
    }
  })
}
