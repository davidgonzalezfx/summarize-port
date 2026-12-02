/** Reads a plain-text streaming response, reporting the accumulated text after each chunk. */
export async function readTextStream(
  response: Response,
  onText: (fullText: string) => void = () => {},
): Promise<string> {
  if (!response.body) throw new Error("The server returned an empty response.")
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let fullText = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return fullText
    fullText += value
    onText(fullText)
  }
}
