"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function UrlForm({ busy, onSubmit }: { busy: boolean; onSubmit: (url: string) => void }) {
  const [url, setUrl] = useState("")
  const canSubmit = !busy && url.trim() !== ""

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit(url.trim())
      }}
    >
      <label htmlFor="source-url" className="sr-only">
        Source URL
      </label>
      <Input
        id="source-url"
        type="url"
        inputMode="url"
        autoComplete="off"
        placeholder="https://example.com/article, YouTube or X link"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        disabled={busy}
        required
      />
      <Button type="submit" disabled={!canSubmit} className="sm:w-auto">
        Summarize
      </Button>
    </form>
  )
}
