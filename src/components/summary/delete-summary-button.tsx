"use client"

import { useRouter } from "next/navigation"

import { ConfirmDeleteButton } from "@/components/common/confirm-delete-button"
import { deleteResource } from "@/components/common/api-delete"

/** Deletes one summary. The raw source it came from is kept. */
export function DeleteSummaryButton({ chatId, title, redirectTo }: { chatId: string; title: string; redirectTo?: string }) {
  const router = useRouter()

  async function onConfirm() {
    await deleteResource(`/api/chats/${chatId}`)
    if (redirectTo) {
      router.push(redirectTo)
    } else {
      router.refresh()
    }
  }

  return (
    <ConfirmDeleteButton
      label={`Delete summary: ${title}`}
      title="Delete this summary?"
      description="The chat and its follow-up questions are removed. The raw text it was built from is kept in Raw data."
      onConfirm={onConfirm}
    />
  )
}
