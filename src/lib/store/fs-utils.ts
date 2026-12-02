import { randomBytes } from "node:crypto"
import { mkdir, readFile, rename, writeFile, unlink } from "node:fs/promises"
import path from "node:path"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Only canonical UUIDs may name files or folders, so ids cannot escape the data dir. */
export const isValidId = (id: string): boolean => UUID_PATTERN.test(id)

export function getDataDir(): string {
  return process.env.DATA_DIR ?? path.join(process.cwd(), "data")
}

export async function writeFileAtomic(file: string, content: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${randomBytes(6).toString("hex")}`
  try {
    await writeFile(tmp, content, "utf8")
    await rename(tmp, file)
  } catch (error) {
    await unlink(tmp).catch(() => undefined)
    throw error
  }
}

export async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  await writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`)
}

/** Returns null when the file does not exist. Malformed JSON throws. */
export async function readJsonFile<T>(file: string): Promise<T | null> {
  const raw = await readTextFile(file)
  return raw === null ? null : (JSON.parse(raw) as T)
}

/** Returns null when the file does not exist. */
export async function readTextFile(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8")
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

export function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"
}
