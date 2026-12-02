"use client"

import { FileText } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { RawFileList } from "@/components/raw/raw-file-list"
import { RawFileViewer } from "@/components/raw/raw-file-viewer"
import type { RawFile } from "@/components/raw/types"
import { Skeleton } from "@/components/ui/skeleton"

export function RawLibrary() {
  const [files, setFiles] = useState<RawFile[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)

  function removeFile(id: string) {
    setFiles((current) => current?.filter((file) => file.id !== id) ?? null)
    setPicked(null)
    toast.success("Raw file deleted")
  }

  useEffect(() => {
    let active = true
    fetch("/api/raw", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<RawFile[]>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (active) setFiles(data)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
    return () => {
      active = false
    }
  }, [])

  if (loadError) {
    return (
      <p role="alert" className="text-destructive text-sm">
        Could not load the raw files.
      </p>
    )
  }

  if (files === null) {
    return (
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <span role="status" className="sr-only">
          Loading raw files
        </span>
        <Skeleton className="h-[70vh] w-full" aria-hidden />
        <Skeleton className="h-[70vh] w-full" aria-hidden />
      </div>
    )
  }

  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <FileText className="text-muted-foreground size-10" aria-hidden />
        <h2 className="text-lg font-semibold">No raw files yet</h2>
        <p className="text-muted-foreground max-w-sm text-sm">
          Extracted sources appear here as .txt files after you summarize a link.
        </p>
      </div>
    )
  }

  const selected = files.find((file) => file.id === picked) ?? files[0]

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <RawFileList files={files} selectedId={selected.id} onSelect={setPicked} onDeleted={removeFile} />
      <RawFileViewer key={selected.id} file={selected} />
    </div>
  )
}
