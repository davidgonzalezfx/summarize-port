import { NextResponse } from "next/server"

import { getSource, getSourceText, sourceFilename } from "@/lib/store/sources"

type Params = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Params) {
  const { id } = await params
  const [source, text] = await Promise.all([getSource(id), getSourceText(id)])
  if (!source || text === null) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 })
  }

  const download = new URL(request.url).searchParams.get("download") === "1"
  const disposition = download ? "attachment" : "inline"
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `${disposition}; filename="${sourceFilename(source)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  })
}
