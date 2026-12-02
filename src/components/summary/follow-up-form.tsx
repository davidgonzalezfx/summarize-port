"use client"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export function FollowUpForm({
  draft,
  pending,
  error,
  onDraftChange,
  onSend,
}: {
  draft: string
  pending: string | null
  error: string | null
  onDraftChange: (draft: string) => void
  onSend: () => void
}) {
  return (
    <form
      className="bg-background flex flex-col gap-2 border-t p-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSend()
      }}
    >
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <label htmlFor="follow-up" className="sr-only">
          Ask a follow-up question
        </label>
        <Textarea
          id="follow-up"
          rows={2}
          placeholder="Ask a follow-up question about this source"
          value={draft}
          disabled={pending !== null}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              onSend()
            }
          }}
        />
        <Button type="submit" disabled={pending !== null || draft.trim() === ""} className="self-end">
          Send
        </Button>
      </div>
    </form>
  )
}
