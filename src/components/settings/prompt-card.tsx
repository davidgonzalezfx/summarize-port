import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { SYSTEM_PROMPT_MAX_LENGTH } from "@/lib/prompts"

export function PromptCard({
  value,
  defaultPrompt,
  onChange,
}: {
  value: string
  defaultPrompt: string
  onChange: (systemPrompt: string) => void
}) {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Summary prompt</CardTitle>
        <CardDescription>Instructions sent to the model with every summary and chat answer.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <label htmlFor="systemPrompt" className="sr-only">
          System prompt
        </label>
        <Textarea
          id="systemPrompt"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={14}
          maxLength={SYSTEM_PROMPT_MAX_LENGTH}
          className="font-mono text-sm"
        />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-xs">
            {value.length} / {SYSTEM_PROMPT_MAX_LENGTH}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => onChange(defaultPrompt)}>
            <RotateCcw />
            Reset to default
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
