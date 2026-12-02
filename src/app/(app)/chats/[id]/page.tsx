import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProfileSwitcher } from "@/components/profiles/profile-switcher"
import { ChatThread } from "@/components/summary/chat-thread"
import { CostBadge } from "@/components/summary/cost-badge"
import { DeleteSummaryButton } from "@/components/summary/delete-summary-button"
import { stripLeadingTitle } from "@/components/summary/strip-leading-title"
import { summarizeUsage } from "@/components/summary/usage-totals"
import { listProfiles } from "@/lib/store/profiles"
import { getChat } from "@/lib/store/chats"
import { getSource } from "@/lib/store/sources"

export const dynamic = "force-dynamic"

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const chat = await getChat(id)
  if (!chat) notFound()
  const [source, profiles] = await Promise.all([getSource(chat.sourceId), listProfiles()])
  const messages = chat.messages.map((message, index) =>
    index === 0 && message.role === "assistant"
      ? { ...message, content: stripLeadingTitle(message.content, chat.title) }
      : message,
  )
  const profileNames = Object.fromEntries(profiles.map((profile) => [profile.id, profile.name]))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="shrink-0">
            <Link href="/" aria-label="Back to Summarize">
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
          <h1 className="min-w-0 truncate text-lg font-semibold">{chat.title}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <CostBadge totals={summarizeUsage(chat.messages)} profileNames={profileNames} />
          <ProfileSwitcher />
          {source && (
            <a
              href={source.canonicalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline"
            >
              Source
              <ExternalLink className="size-3.5" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          <DeleteSummaryButton chatId={chat.id} title={chat.title} redirectTo="/" />
        </div>
      </header>
      <ChatThread key={chat.id} chatId={chat.id} initialMessages={messages} />
    </div>
  )
}
