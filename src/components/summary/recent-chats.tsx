import Link from "next/link"
import { MessageSquare } from "lucide-react"

import { JobRows } from "@/components/jobs/job-rows"
import { DeleteSummaryButton } from "@/components/summary/delete-summary-button"
import type { Chat } from "@/lib/store/chats"

type ChatSummary = Pick<Chat, "id" | "title" | "updatedAt">

export function RecentChats({ chats }: { chats: ChatSummary[] }) {
  return (
    <section aria-labelledby="recent-chats-heading" className="flex flex-col gap-3 px-4 pb-6 sm:px-6">
      <h2 id="recent-chats-heading" className="text-sm font-medium">
        Recent summaries
      </h2>
      <JobRows />
      {chats.length === 0 ? (
        <div className="text-muted-foreground flex flex-col gap-2 text-sm">
          <p>No summaries yet. Paste a link above to create your first one; the chat stays here for follow-up questions.</p>
          <p>Supported sources:</p>
          <ul className="list-disc pl-5">
            <li>Web articles and pages</li>
            <li>YouTube videos that have captions</li>
            <li>X/Twitter posts</li>
          </ul>
        </div>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {chats.map((chat) => (
            <li key={chat.id} className="flex items-center gap-1 pr-1">
              <Link
                href={`/chats/${chat.id}`}
                className="hover:bg-muted flex min-w-0 flex-1 items-center justify-between gap-3 px-3 py-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <MessageSquare className="text-muted-foreground size-4 shrink-0" aria-hidden />
                  <span className="truncate">{chat.title}</span>
                </span>
                <time dateTime={chat.updatedAt} className="text-muted-foreground shrink-0 text-xs">
                  {new Date(chat.updatedAt).toLocaleDateString()}
                </time>
              </Link>
              <DeleteSummaryButton chatId={chat.id} title={chat.title} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
