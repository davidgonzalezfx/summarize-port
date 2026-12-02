import { NextResponse } from "next/server"

import { listSources, sourceFilename } from "@/lib/store/sources"

export async function GET() {
  try {
    const sources = await listSources()
    return NextResponse.json(
      sources.map((source) => ({
        id: source.id,
        title: source.title,
        kind: source.kind,
        url: source.url,
        createdAt: source.createdAt,
        charCount: source.charCount,
        filename: sourceFilename(source),
      })),
    )
  } catch {
    return NextResponse.json({ ok: false, error: "Could not list raw files" }, { status: 500 })
  }
}
