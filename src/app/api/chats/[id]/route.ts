import { NextResponse } from "next/server"

import { deleteChat } from "@/lib/store/chats"

type Params = { params: Promise<{ id: string }> }

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params
  const deleted = await deleteChat(id)
  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Summary not found" }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
