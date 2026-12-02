/** Sends DELETE and throws a user-readable error when the server refuses. */
export async function deleteResource(url: string): Promise<void> {
  const res = await fetch(url, { method: "DELETE" })
  if (!res.ok) throw new Error("Could not delete. Try again.")
}
