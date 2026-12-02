import { Coins, Hash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatCost, formatCount, type UsageTotals } from "@/components/summary/usage-totals"

const UNKNOWN_PROFILE = "Deleted profile"

export function CostBadge({ totals, profileNames }: { totals: UsageTotals; profileNames: Record<string, string> }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Hash aria-hidden className="size-3.5" />
            {formatCount(totals.totalTokens)} tokens
          </span>
          <span className="text-muted-foreground inline-flex items-center gap-1">
            <Coins aria-hidden className="size-3.5" />
            {formatCost(totals.costUsd)}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] text-sm">
        <h2 className="mb-2 font-medium">Usage in this chat</h2>
        <div className="overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th scope="col" className="py-1 pr-2 text-left font-medium">Profile and model</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">Input</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">Output</th>
                <th scope="col" className="py-1 text-right font-medium">Price used</th>
              </tr>
            </thead>
            <tbody>
              {totals.profiles.map((profile) => (
                <tr key={profile.profileId} className="border-t align-top">
                  <td className="py-1.5 pr-2">
                    <div className="font-medium">{profileNames[profile.profileId] ?? UNKNOWN_PROFILE}</div>
                    <div className="text-muted-foreground text-xs">{profile.models.join(", ")}</div>
                  </td>
                  <td className="py-1.5 pr-2 text-right">{formatCount(profile.inputTokens)}</td>
                  <td className="py-1.5 pr-2 text-right">{formatCount(profile.outputTokens)}</td>
                  <td className="py-1.5 text-right">{formatCost(profile.costUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totals.runsWithoutUsage > 0 && (
          <p className="text-muted-foreground mt-3 text-xs">Older summaries have no usage data.</p>
        )}
      </PopoverContent>
    </Popover>
  )
}
