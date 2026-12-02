"use client"

import { ConfirmDeleteButton } from "@/components/common/confirm-delete-button"
import { deleteResource } from "@/components/common/api-delete"

export function DeleteRawButton({ id, filename, onDeleted }: { id: string; filename: string; onDeleted: () => void }) {
  async function onConfirm() {
    await deleteResource(`/api/raw/${id}`)
    onDeleted()
  }

  return (
    <ConfirmDeleteButton
      label={`Delete raw file: ${filename}`}
      title="Delete this raw file?"
      description="The extracted text is deleted. Any summaries made from it are deleted too, because follow-up questions need this text."
      onConfirm={onConfirm}
    />
  )
}
