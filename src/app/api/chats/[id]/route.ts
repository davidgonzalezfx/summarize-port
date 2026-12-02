import { NextResponse } from "next/server"

import { jsonError } from "@/app/api/_lib/http"
import { deleteChat } from "@/lib/store/chats"

type Params = { params: Promise<{ id: string }> }

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params
  const deleted = await deleteChat(id)
  if (!deleted) {
    return jsonError(404, "Summary not found")
  }
  return NextResponse.json({ ok: true })
}
