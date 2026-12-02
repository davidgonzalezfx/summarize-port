"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { parseUrls, type InvalidUrl } from "@/components/summary/parse-urls"
import type { UrlFailure } from "@/components/summary/use-batch-summarize"

export function UrlForm({
  busy,
  failures,
  onSubmit,
}: {
  busy: boolean
  failures: UrlFailure[]
  onSubmit: (urls: string[]) => void
}) {
  const [text, setText] = useState("")
  const [invalid, setInvalid] = useState<InvalidUrl[]>([])
  const parsed = parseUrls(text)
  const canSubmit = !busy && (parsed.valid.length > 0 || parsed.invalid.length > 0)
  const messages = [...invalid, ...failures]

  return (
    <div className="flex flex-col gap-2">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          if (!canSubmit) return
          setInvalid(parsed.invalid)
          setText(parsed.invalid.map((item) => item.value).join(", "))
          if (parsed.valid.length > 0) onSubmit(parsed.valid)
        }}
      >
        <label htmlFor="source-urls" className="sr-only">
          Source URLs
        </label>
        <Input
          id="source-urls"
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="https://example.com/article, https://youtu.be/abc123"
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setInvalid([])
          }}
          aria-invalid={invalid.length > 0 || undefined}
          disabled={busy}
          required
        />
        <Button type="submit" disabled={!canSubmit} className="sm:w-auto">
          Summarize
        </Button>
      </form>
      <div aria-live="polite" className="empty:hidden">
        {messages.length > 0 && (
          <ul className="text-destructive flex flex-col gap-1 text-sm">
            {messages.map((item, index) => (
              <li key={`${item.value}-${index}`}>
                {item.value}: {item.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
