import { RecentChats } from "@/components/summary/recent-chats"
import { SummarizeWorkspace } from "@/components/summary/summarize-workspace"
import { listChats } from "@/lib/store/chats"
import { getSettings } from "@/lib/store/settings"

export const dynamic = "force-dynamic"

export default async function SummarizePage() {
  const [settings, chats] = await Promise.all([getSettings(), listChats()])
  return (
    <div className="flex flex-col gap-8">
      <SummarizeWorkspace defaultModel={settings.model} />
      <RecentChats chats={chats} />
    </div>
  )
}
