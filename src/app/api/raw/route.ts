import { NextResponse } from "next/server"

import { jsonError } from "@/app/api/_lib/http"
import { listSources, sourceFilename } from "@/lib/store/sources"
import type { RawFileSummary } from "@/lib/store/types"

export async function GET() {
  try {
    const sources = await listSources()
    return NextResponse.json(
      sources.map((source): RawFileSummary => ({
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
    return jsonError(500, "Could not list raw files")
  }
}
