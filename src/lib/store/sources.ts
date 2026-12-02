import { randomUUID } from "node:crypto"
import { readdir, rm, stat } from "node:fs/promises"
import path from "node:path"

import type { ExtractedSource } from "../extract/types"
import { getDataDir, isValidId, readJsonFile, readTextFile, writeFileAtomic, writeJsonAtomic } from "./fs-utils"
import type { SourceMeta } from "./types"

const sourcesDir = () => path.join(getDataDir(), "sources")
const sourceDir = (id: string) => path.join(sourcesDir(), id)

export async function createSource(input: ExtractedSource): Promise<SourceMeta> {
  return writeSource(buildMeta(randomUUID(), input), input.text)
}

/** Replaces the text and metadata of an existing source. Keeps its id and folder. */
export async function refreshSource(existing: SourceMeta, input: ExtractedSource): Promise<SourceMeta> {
  return writeSource(buildMeta(existing.id, input), input.text)
}

/** Refreshes the source with this id when it still exists. Otherwise creates a new one, so a deleted source is not recreated. */
export async function saveExtractedSource(existingId: string | null, input: ExtractedSource): Promise<SourceMeta> {
  const current = existingId ? await getSource(existingId) : null
  return current ? refreshSource(current, input) : createSource(input)
}

function buildMeta(id: string, input: ExtractedSource): SourceMeta {
  return {
    id,
    kind: input.kind,
    url: input.url,
    canonicalUrl: input.canonicalUrl,
    title: input.title,
    author: input.author,
    createdAt: new Date().toISOString(),
    charCount: input.text.length,
  }
}

async function writeSource(meta: SourceMeta, text: string): Promise<SourceMeta> {
  const dir = sourceDir(meta.id)
  await writeFileAtomic(path.join(dir, "raw.txt"), text)
  // meta.json is written last: a source without it is incomplete and never listed.
  await writeJsonAtomic(path.join(dir, "meta.json"), meta)
  return meta
}

/** Returns null for a missing or unreadable source. Unreadable files are logged by id only. */
export async function getSource(id: string): Promise<SourceMeta | null> {
  if (!isValidId(id)) return null
  try {
    return await readJsonFile<SourceMeta>(path.join(sourceDir(id), "meta.json"))
  } catch {
    console.error(`Skipping unreadable source ${id}`)
    return null
  }
}

export async function getSourceText(id: string): Promise<string | null> {
  if (!isValidId(id)) return null
  return readTextFile(path.join(sourceDir(id), "raw.txt"))
}

export async function listSources(): Promise<SourceMeta[]> {
  let entries: string[]
  try {
    entries = await readdir(sourcesDir())
  } catch {
    return []
  }
  const metas = await Promise.all(entries.filter(isValidId).map((id) => getSource(id)))
  return metas
    .filter((meta): meta is SourceMeta => meta !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Removes the source folder only. Use deleteSourceWithChats to also remove the summaries built from it. */
export async function deleteSourceFiles(id: string): Promise<boolean> {
  if (!isValidId(id)) return false
  const dir = sourceDir(id)
  const existed = await stat(dir).then(
    () => true,
    () => false,
  )
  await rm(dir, { recursive: true, force: true })
  return existed
}

/** Download-friendly name, e.g. `my-article-title.txt`. Falls back to the id. */
export function sourceFilename(meta: SourceMeta): string {
  const slug = (meta.title ?? meta.canonicalUrl)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "")
  return `${slug || meta.id}.txt`
}
