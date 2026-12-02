import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { RawFile } from "@/components/raw/types"
import { cn } from "@/lib/utils"

export function RawFileList({
  files,
  selectedId,
  onSelect,
}: {
  files: RawFile[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <ScrollArea className="h-[70vh] rounded-md border">
      <ul className="divide-y" aria-label="Raw text files">
        {files.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              onClick={() => onSelect(file.id)}
              aria-pressed={file.id === selectedId}
              className={cn(
                "hover:bg-accent flex w-full flex-col gap-1 px-3 py-2.5 text-left",
                file.id === selectedId && "bg-accent",
              )}
            >
              <span className="truncate text-sm font-medium">{file.filename}</span>
              <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="outline" className="capitalize">
                  {file.kind}
                </Badge>
                <span>{new Date(file.createdAt).toLocaleDateString()}</span>
                <span>{file.charCount.toLocaleString()} chars</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </ScrollArea>
  )
}
