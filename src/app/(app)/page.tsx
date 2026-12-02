import { RecentChats } from "@/components/summary/recent-chats"
import { SummarizeWorkspace } from "@/components/summary/summarize-workspace"
import { listChats } from "@/lib/store/chats"

export const dynamic = "force-dynamic"

export default async function SummarizePage() {
  const chats = await listChats()
  return (
    <div className="flex flex-col gap-8">
      <SummarizeWorkspace />
      <RecentChats chats={chats} />
    </div>
  )
}
