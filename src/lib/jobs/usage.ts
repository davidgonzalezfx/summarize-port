import type { LanguageModelUsage } from "ai"

import { computeCostUsd } from "../store/profiles"
import type { Profile, Usage } from "../store/types"

/** Usage of one model run. A count the provider did not report stays null, and so does the cost. */
export function toUsage(
  profile: Pick<Profile, "id" | "inputPricePerMTok" | "outputPricePerMTok">,
  model: string,
  usage: LanguageModelUsage,
): Usage {
  const inputTokens = usage.inputTokens ?? null
  const outputTokens = usage.outputTokens ?? null
  return {
    profileId: profile.id,
    model,
    inputTokens,
    outputTokens,
    costUsd: computeCostUsd({ inputTokens, outputTokens }, profile),
  }
}
