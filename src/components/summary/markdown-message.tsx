import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { cn } from "@/lib/utils"

const components: Components = {
  p({ node, className, ...props }) {
    const first = node?.children[0]
    const isSourceLine = first?.type === "text" && first.value.startsWith("Source:")
    return <p className={cn(isSourceLine && "text-muted-foreground text-sm", className)} {...props} />
  },
}

export function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="prose dark:prose-invert max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
