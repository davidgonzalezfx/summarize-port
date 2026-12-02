/** Removes a leading "## Title" line when it repeats the chat title, so the page header is not duplicated. */
export function stripLeadingTitle(content: string, title: string): string {
  const match = /^\s*##[ \t]+([^\r\n]+)(?:\r?\n|$)/.exec(content)
  if (!match || match[1].trim().toLowerCase() !== title.trim().toLowerCase()) return content
  return content.slice(match[0].length).replace(/^\s+/, "")
}
