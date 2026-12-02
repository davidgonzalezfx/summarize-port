import { stripLeadingTitle } from "../summary/strip-leading-title"

/**
 * The part of streamed summary text to show. Matches the saved chat: a leading "## Title" line that repeats
 * the title is removed. An incomplete first heading line is held back until its line ends, so it does not flash.
 */
export function visibleStreamText(streamed: string, title: string): string {
  const stripped = stripLeadingTitle(streamed, title)
  if (stripped === streamed && /^\s*#/.test(streamed) && !streamed.includes("\n")) return ""
  return stripped
}
