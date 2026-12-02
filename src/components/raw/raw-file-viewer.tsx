"use client"

import { Copy, Download } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { DeleteRawButton } from "@/components/raw/delete-raw-button"
import type { RawFile } from "@/components/raw/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"

type TextState = { status: "loading" } | { status: "ready"; text: string } | { status: "error" }

export function RawFileViewer({ file, onDeleted }: { file: RawFile; onDeleted: (id: string) => void }) {
  const [textState, setTextState] = useState<TextState>({ status: "loading" })

  useEffect(() => {
    let active = true
    fetch(`/api/raw/${file.id}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
      .then((text) => {
        if (active) setTextState({ status: "ready", text })
      })
      .catch(() => {
        if (active) setTextState({ status: "error" })
      })
    return () => {
      active = false
    }
  }, [file.id])

  async function copyText() {
    if (textState.status !== "ready") return
    try {
      await navigator.clipboard.writeText(textState.text)
      toast.success("Copied to clipboard")
    } catch {
      toast.error("Could not copy")
    }
  }

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="min-w-0 truncate text-base">{file.filename}</CardTitle>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void copyText()} disabled={textState.status !== "ready"}>
            <Copy />
            Copy
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/raw/${file.id}?download=1`} download={file.filename}>
              <Download />
              Download
            </a>
          </Button>
          <DeleteRawButton id={file.id} filename={file.filename} onDeleted={() => onDeleted(file.id)} />
        </div>
      </CardHeader>
      <CardContent>
        {textState.status === "error" ? (
          <p role="alert" className="text-destructive text-sm">
            Could not load this file.
          </p>
        ) : textState.status === "loading" ? (
          <Skeleton className="h-[60vh] w-full" aria-hidden />
        ) : (
          <ScrollArea className="h-[60vh] rounded-md border">
            <pre className="whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed">{textState.text}</pre>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
